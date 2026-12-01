'use strict';
// Free Text-to-Speech, backed by the same neural voice service that powers Microsoft Edge's
// built-in "Read Aloud" feature (via the msedge-tts package). No account, no API key, no billing —
// this is what makes TTS Chat's cloud voices (guaranteed male/female options regardless of what's
// installed on a viewer's own OS) possible without David having to set up a paid provider.
//
// This is an UNOFFICIAL integration: msedge-tts talks to Microsoft's internal Read Aloud backend,
// not a published public API, using the same technique widely used by open-source projects like
// edge-tts. It could stop working without notice if Microsoft changes something server-side — if
// that ever happens, listVoices()/synthesize() below will start throwing 502s and TTS Chat's cloud
// voices will need a real paid provider (Google/Azure/Amazon) swapped in behind this same module
// interface instead.
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const Piper = require('./piper');
const { Readable } = require('stream');

const MAX_TEXT_LENGTH = 300;
const VOICE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let voiceCache = null; // { at, voices }

function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', c => chunks.push(c));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

// UI sliders use the native SpeechSynthesisUtterance convention (rate 0.5–2, 1=normal; pitch 0–2,
// 1=normal) so browser-native and cloud voices share the same settings fields — these convert that
// into the relative-percentage SSML format msedge-tts's ProsodyOptions expects.
function speedToSsmlRate(speed) {
  const pct = Math.round((Math.max(0.25, Math.min(4, Number(speed) || 1)) - 1) * 100);
  return (pct >= 0 ? '+' : '') + pct + '%';
}
function pitchToSsmlPitch(pitch) {
  const pct = Math.round((Math.max(0, Math.min(2, Number(pitch) ?? 1)) - 1) * 50);
  return (pct >= 0 ? '+' : '') + pct + '%';
}

// FLERSPRÅKIGA RÖSTER. 2026-10-27 listades Ava, Emma, Andrew … under alla språk och texten lindades
// i <lang xml:lang="…">. Men Edge-tjänsten AVVISAR <lang> (prövat 2026-12-01), så varje sådan rad
// föll till Piper-reserven — Ava läste aldrig svenska. Utan taggen gissar rösten språket själv, och
// det håller inte för chatt: av åtta rader i formen "gamerboy99 säger hej" lästes fyra som engelska
// (Whisper-kontroll), även rader på fem ord. Det finns ingen gratis väg att tvinga språket.
// Därför: en flerspråkig röst listas bara under sitt eget språk, och har någon ändå en sparad för
// ett annat språk läser språkets egen röst av samma kön (Ava → Sofie, Andrew → Mattias).
const isMultilingual = name => /Multilingual/i.test(String(name || ''));
const SPRAKKOD = /^[a-z]{2,3}-[A-Z]{2}$/;
const VOICE_LOCALE = /^[a-z]{2,3}-[A-Z]{2}/;

function mapVoice(v) {
  return {
    name: v.ShortName,
    languageCodes: [v.Locale],
    gender: String(v.Gender || '').toUpperCase(),
    friendlyName: v.FriendlyName || v.ShortName,
    multilingual: isMultilingual(v.ShortName)
  };
}
function filterByLanguage(voices, languageCode) {
  if (!languageCode) return voices;
  return voices.filter(v => v.languageCodes.some(l => l.toLowerCase() === languageCode.toLowerCase()));
}

// Texten hamnar rakt i SSML-mallen (msedge-tts escapar inte), så en chattrad med & eller < gjorde
// tidigare hela anropet ogiltigt.
const xmlEscape = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

async function allVoices() {
  if (voiceCache && Date.now() - voiceCache.at < VOICE_CACHE_TTL_MS) return voiceCache.voices;
  const client = new MsEdgeTTS();
  let raw;
  try { raw = await client.getVoices(); }
  catch (error) { throw Object.assign(new Error('Kunde inte hämta röstlistan just nu'), { status: 502, detail: error.message }); }
  const voices = raw.map(mapVoice);
  voiceCache = { at: Date.now(), voices };
  return voices;
}

// VYRA:s egna gratisröster (server/piper.js) står efter språkets molnröster. Svarar inte
// Microsoft alls är de hela listan — hellre färre röster än ingen.
async function listVoices(languageCode = '') {
  const egnaPiper = Piper.listVoices(languageCode);
  let alla;
  try { alla = await allVoices(); }
  catch (error) { if (egnaPiper.length) return egnaPiper; throw error; }
  return filterByLanguage(alla, languageCode).concat(egnaPiper);
}

// Röst som faktiskt läser: en flerspråkig röst på ett annat språk än sitt eget byts mot språkets
// egen röst av samma kön (se FLERSPRÅKIGA RÖSTER ovan). Går röstlistan inte att hämta läses med
// den valda rösten, utan tagg.
async function rostForSprak(voice, languageCode) {
  if (!isMultilingual(voice) || !SPRAKKOD.test(languageCode || '')) return voice;
  if ((VOICE_LOCALE.exec(voice) || [''])[0] === languageCode) return voice;
  let alla;
  try { alla = await allVoices(); } catch { return voice; }
  const kon = (alla.find(v => v.name === voice) || {}).gender;
  const egna = filterByLanguage(alla, languageCode).filter(v => !v.multilingual);
  return (egna.find(v => v.gender === kon) || egna[0] || { name: voice }).name;
}

async function defaultVoiceFor(languageCode) {
  const matches = filterByLanguage(await allVoices(), languageCode);
  if (matches.length) return matches[0].name;
  const any = await allVoices();
  return any[0]?.name || 'en-US-AriaNeural';
}

async function synthesize({ text, languageCode, voiceName, speed = 1, pitch = 1 } = {}) {
  const safeText = String(text || '').trim().slice(0, MAX_TEXT_LENGTH);
  if (!safeText) throw Object.assign(new Error('Ingen text att läsa upp'), { status: 400 });
  // Bara ett uttryckligen begärt språk byter röst; utan språk läser den valda rösten som den är.
  const voice = voiceName ? await rostForSprak(voiceName, languageCode) : await defaultVoiceFor(languageCode || 'sv-SE');
  const client = new MsEdgeTTS();
  try {
    await client.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = client.toStream(xmlEscape(safeText), { rate: speedToSsmlRate(speed), pitch: pitchToSsmlPitch(pitch) });
    const buffer = await streamToBuffer(audioStream);
    if (!buffer.length) throw new Error('Tomt ljudsvar');
    return buffer.toString('base64');
  } catch (error) {
    throw Object.assign(new Error('TTS-tjänsten kunde inte nås just nu'), { status: 502, detail: error.message });
  } finally {
    client.close();
  }
}

// Det API-rutten använder: ljudet OCH dess typ. Molnrösterna ger mp3, Piper ger wav.
//
// RESERVEN. Faller en molnröst (Microsoft svarar inte) läser VYRA:s egen röst på samma språk upp
// i stället, så att en sändning inte blir tyst. Finns ingen egen röst på servern kastas felet som
// förut, och klienten läser med datorns röst (tts-chat.js spelaUpp).
async function synthesizeMedTyp(opts = {}) {
  const safeText = String(opts.text || '').trim().slice(0, MAX_TEXT_LENGTH);
  if (!safeText) throw Object.assign(new Error('Ingen text att läsa upp'), { status: 400 });
  if (Piper.arPiper(opts.voiceName)) return Piper.synthesize({ ...opts, text: safeText });
  try {
    return { audioContent: await synthesize(opts), mimeType: 'audio/mpeg' };
  } catch (error) {
    const sprak = SPRAKKOD.test(opts.languageCode || '') ? opts.languageCode : (VOICE_LOCALE.exec(opts.voiceName || '') || ['sv-SE'])[0];
    const reserv = Piper.reservFor(sprak);
    if (!reserv) throw error;
    try { return await Piper.synthesize({ text: safeText, voiceName: Piper.PREFIX + reserv.id, speed: opts.speed }); }
    catch { throw error; }
  }
}

module.exports = { listVoices, synthesize, synthesizeMedTyp, MAX_TEXT_LENGTH };
