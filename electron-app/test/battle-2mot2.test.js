'use strict';
// 2 MOT 2 (uppmätt i en riktig match 2026-12-29, påhittade id:n och namn). TikTok skickar två sidor i `armies` även
// med fyra värdar, och nyckeln byts mellan meddelanden: lagkompisens id har stått på MOTSTÅNDARNAS poäng. Bara
// `teamArmies` säger vilka som är i vilket lag. Alla fyra värdar ska få samma match rätt.
const test = require('node:test'), assert = require('node:assert/strict');
const { lasPoang } = require('../matchpuls.js');
const N = require('../tiktok-fields.js');
const { skapaBattle } = require('../battle-fonster');
const VI = '101', KOMPIS = '102', MOT1 = '201', MOT2 = '202';
const giv = (nickname, score) => ({ nickname, score: String(score), userIdStr: nickname });
const VARA = [giv('Anna', 90), giv('Bo', 30)], DERAS = [giv('Fiende', 700)];
// nycklar: vilka id som står på vår respektive deras sida i `armies`. Utan nycklar är `armies` tom.
const match = (nycklar, over = {}) => ({ battleId: 'm1', triggerReason: 2,
  armies: nycklar ? { [nycklar[0]]: { hostscore: '156', userArmies: { userArmies: VARA } }, [nycklar[1]]: { hostscore: '792', userArmies: { userArmies: DERAS } } } : {},
  teamArmies: [
    { teamId: '1', teamTotalScore: '156', teamUser: [{ userIdStr: VI }, { userIdStr: KOMPIS }], userArmies: { userArmies: VARA } },
    { teamId: '2', teamTotalScore: '792', teamUser: [{ userIdStr: MOT1 }, { userIdStr: MOT2 }], userArmies: { userArmies: DERAS } }
  ], ...over });
const FORMER = [['rätt nycklar', [VI, MOT1]], ['lagkompisens id på deras poäng', [VI, KOMPIS]], ['motståndarens id på vår poäng', [MOT2, MOT1]], ['tom armies', null]];
const PLATSER = [[VI, 156, 792, 'Anna'], [KOMPIS, 156, 792, 'Anna'], [MOT1, 792, 156, 'Fiende'], [MOT2, 792, 156, 'Fiende']];
for (const [namn, nycklar] of FORMER) test('2 mot 2, ' + namn + ': alla fyra värdar får rätt poäng och rätt lags givare', () => {
  for (const [id, us, them, mvp] of PLATSER) {
    const p = lasPoang(match(nycklar), id);
    assert.deepEqual([p && p.us, p && p.them], [us, them], 'matchpoängen för ' + id);
    assert.equal(N.armeMvp(match(nycklar), id).name, mvp, 'MVP för ' + id);
    const r = N.mvpFields(match(nycklar), id).match;
    assert.deepEqual([r.us, r.them, r.topp[0].namn], [us, them, mvp], 'resultatet för ' + id);
  }
});
test('listan som {key, value} läses likadant, och en utomstående får ingen poäng', () => {
  const d = match([VI, KOMPIS]); d.teamArmies = d.teamArmies.map((value, i) => ({ key: String(i), value }));
  assert.deepEqual([lasPoang(d, KOMPIS).us, lasPoang(d, KOMPIS).them], [156, 792]);
  assert.equal(lasPoang(match([VI, MOT1]), '999'), null);
});
test('saknas lagets poäng skickas ingen gissning', () => {
  const d = match([VI, KOMPIS]); delete d.teamArmies[0].teamTotalScore;
  assert.equal(lasPoang(d, KOMPIS).us, null);
});
test('1 mot 1 läses som förut, även när teamArmies är ifylld', () => {
  const d = { battleId: 'm2', triggerReason: 1, armies: { [VI]: { hostscore: '10' }, [MOT1]: { hostscore: '20' } },
    teamArmies: [{ teamTotalScore: '0', teamUser: [{ userIdStr: VI }] }, { teamTotalScore: '0', teamUser: [{ userIdStr: MOT1 }] }] };
  assert.deepEqual([lasPoang(d, VI).us, lasPoang(d, VI).them], [10, 20]);
});
test('Battle på skärm 2: rätt sida och rätt stödlista från lagkompisens plats', () => {
  const b = skapaBattle({ nu: () => 1e12, las: () => null, spara: () => {}, anslut: async () => ({ stang() {} }) });
  b.taEmot('LINK_MIC_ARMIES', match([VI, KOMPIS], { triggerReason: 1 }), KOMPIS);
  const s = b.status();
  assert.deepEqual([s.us, s.them, s.vi[0].namn, s.de[0].namn], [156, 792, 'Anna', 'Fiende']);
});
