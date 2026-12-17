'use strict';
// PRELOAD för test/ny-sandning-nytt-rum.test.js: byter ut tiktok-live-connector mot en fejk där
// sändaren startar en ny sändning utan att den gamla anslutningen får veta det — varken STREAM_END
// eller DISCONNECTED. FEJK_LAGE väljer vad TikTok svarar på fetchRoomId:
//   nytt    ett nyare rum          gammalt  ett äldre rum (cachat svar)
//   samma   rummet vi sitter i     fel      TikTok svarar inte
//   pratar  ett nyare rum, men publiken är aktiv i det vi sitter i
const Module = require('module');
const { EventEmitter } = require('events');

const LAGE = process.env.FEJK_LAGE;
const RUM = '7719955105063111446', NYTT = '7720340266151250710', ALDRE = '7719000000000000000';
const namn = ['CHAT', 'GIFT', 'LIKE', 'FOLLOW', 'SHARE', 'MEMBER', 'SUB_NOTIFY', 'ROOM_USER', 'STREAM_END',
  'CONTROL_MESSAGE', 'LINK_MIC_BATTLE', 'LINK_MIC_BATTLE_TASK', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_PUNISH_FINISH',
  'BARRAGE', 'EMOTE', 'ENVELOPE'];
const WebcastEvent = Object.fromEntries(namn.map(n => [n, 'f-' + n]));
const ControlEvent = { DISCONNECTED: 'f-disconnected', ERROR: 'error' };

let anslutningar = 0;
class TikTokLiveConnection extends EventEmitter {
  connect() {
    const nr = ++anslutningar;
    const rum = nr === 1 ? RUM : NYTT;
    console.log(`[fejk] anslutning ${nr} rum ${rum}`);
    if (nr === 1 && LAGE === 'pratar') setInterval(() => this.emit(WebcastEvent.FOLLOW, { userId: String(Math.random()) }), 40);
    // Tittarräknaren tickar även i det övergivna rummet.
    if (nr === 1) setInterval(() => this.emit(WebcastEvent.ROOM_USER, { viewerCount: 1 }), 40);
    if (nr === 2) setTimeout(() => this.emit(WebcastEvent.FOLLOW, { userId: '42', uniqueId: 'nytittare', nickname: 'Ny' }), 100);
    return Promise.resolve({ roomId: rum });
  }
  fetchRoomId() {
    console.log('[fejk] fraga');
    if (LAGE === 'fel') return Promise.reject(new Error('rate limit'));
    return Promise.resolve(LAGE === 'samma' ? RUM : LAGE === 'gammalt' ? ALDRE : NYTT);
  }
  // Den gamla stängs SENT, när den nya redan är uppe, och ropar då både slut och frånkopplad.
  disconnect() {
    setTimeout(() => { this.emit(WebcastEvent.STREAM_END); this.emit(ControlEvent.DISCONNECTED); this.emit('error', new Error('sen')); }, 1700);
  }
}

const origLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'tiktok-live-connector') return { TikTokLiveConnection, WebcastEvent, ControlEvent };
  return origLoad.call(this, request, ...rest);
};
setTimeout(() => process.exit(0), 5000);
