'use strict';
// Standardtexterna som översattes till svenska 2026-12-04 ("översätt allt till svenska").
//
// widget-defaults.snapshot.json är historien — vad katalogen skapade före fabriken — och skrivs inte
// om. De här texterna ändrades MED FLIT för nya widgetar; sparade layouter behåller sin text. Provet
// som jämför fabriken mot ögonblicksbilden översätter därför ögonblicksbildens textfält genom den här
// listan innan jämförelsen, så att allt annat i posten fortfarande jämförs exakt.
//
// Ordningen spelar roll: längre fraser före kortare (FAN LEVEL UP före FAN LEVEL).
const SVENSKA = [
  ['Top Gifter Podium', 'Givarpallen'], ['Top Streak Flip', 'Toppcombo · vändkort'], ['Top Streak', 'Toppcombo'],
  ['TOP STREAK', 'TOPPCOMBO'], ['VYRA Top Gift', 'VYRA Toppgåva'], ['Top Gifter', 'Toppgivare'], ['TOP GIFTER', 'TOPPGIVARE'],
  ['Top Coins', 'Flest mynt'], ['TOP COINS', 'FLEST MYNT'], ['Top Points', 'Flest poäng'], ['TOP POINTS', 'FLEST POÄNG'],
  ['Top Likes', 'Flest hjärtan'], ['TOP LIKES', 'FLEST HJÄRTAN'], ['TOP LIKE', 'FLEST HJÄRTAN'],
  ['Battle MVP', 'Matchens MVP'], ['Fan Level Up', 'Ny fannivå'], ['Fan Level 50', 'Fannivå 50'],
  ['FAN LEVEL UP', 'NY FANNIVÅ'], ['Gifter Level Up', 'Ny gåvonivå'], ['GIFTER LEVEL', 'GÅVONIVÅ'], ['LEVEL UP', 'NY NIVÅ'], ['FAN LEVEL', 'FANNIVÅ'],
  ['Guardian Emblem', 'Guardian-emblem'], ['Last-X Alerts', 'Senaste händelsen'],
  ['Gift Jar', 'Gåvoburk'], ['Royal Lion', 'Kungligt lejon'], ['Gift Campaign', 'Gåvokampanj'], ['GIFT CAMPAIGN', 'GÅVOKAMPANJ'],
  ['Gift Fireworks', 'Gåvofyrverkeri'], ['Heart Fireworks', 'Hjärtfyrverkeri'], ['Gift Bubbles', 'Gåvobubblor'],
  ['Like Fountain', 'Hjärtfontän'], ['New Follower Alert', 'Ny följare'],
  ['Heart Me Goal', 'Heart Me-mål'], ['HEART ME GOAL', 'HEART ME-MÅL'],
  ['Follower Goal', 'Följarmål'], ['FOLLOWER GOAL', 'FÖLJARMÅL'], ['Like Goal', 'Hjärtmål'], ['LIKE GOAL', 'HJÄRTMÅL'],
  ['Goal Pro', 'Mål Pro'], ['Quiz Show', 'Frågesport'], ['Social-alert', 'Sociala konton'],
  ['Viewer Showcase', 'Tittarfokus'], ['Halo Reveal', 'Ljusgloria'], ['Name Takeover', 'Stort namn'], ['Spotlight Slide', 'Strålkastare'],
  ['Koi Pearl Lagoon', 'Koilagunen'], ['KOI STRIKE', 'KOI-ATTACK'], ['PUSH THE EVENT', 'HJÄLP OSS I MÅL'], ['FANCLUB', 'FANKLUBB'],
];
// Fälten som bär text som syns. Andra fält jämförs orörda.
const TEXTFALT = ['title', 'templateTitle', 'fanHeadline', 'fanLevelLabel', 'gifterHeadline', 'gifterLabel', 'goalTitle',
  'campaignSubtitle', 'fanl50Team', 'gloveName', 'mvpLabel'];

function oversatt(text) {
  let s = String(text);
  for (const [gammal, ny] of SVENSKA) s = s.split(gammal).join(ny);
  return s;
}

function oversattPost(w) {
  const ut = Object.assign({}, w);
  for (const k of TEXTFALT) if (typeof ut[k] === 'string') ut[k] = oversatt(ut[k]);
  return ut;
}

module.exports = { SVENSKA, TEXTFALT, oversatt, oversattPost };
