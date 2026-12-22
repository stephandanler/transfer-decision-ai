// Tests for model.js. Run: node test_model.js
// Tests 1-9 are v1.0 regression tests on the v1.0 bundle (workflow_input_cutoff_2026-06-01.json); later tests use the v1.1 bundle the workflow embeds (review P3R29).
const assert = require('assert');
const M = require('./model.js');
const B = require('../data/workflow_input_cutoff_2026-06-01.json');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', n, name); };

const need = M.needScores(B.squad);
t('need scores match need_score.py (RB 0.37, CB 0.30, W 0.29)', () => {
  assert.strictEqual(+need.RB.toFixed(2), 0.37); assert.strictEqual(+need.CB.toFixed(2), 0.30); assert.strictEqual(+need.W.toFixed(2), 0.29);
});
t('selling Vinicius raises winger need', () => { assert(M.needScores(B.squad, { sell: 'Vinicius' }).W > need.W + 0.1); });
const refs = Object.fromEntries(['RB', 'CB', 'W'].map((p) => [p, M.referenceQuality(B.incumbents, p)]));
t('reference quality = k-th best staying incumbent (RB Trent 58.5, CB Asencio 63.4, W Guler 70.8)', () => {
  assert.strictEqual(+refs.RB.toFixed(1), 58.5); assert.strictEqual(+refs.CB.toFixed(1), 63.4); assert.strictEqual(+refs.W.toFixed(1), 70.8);
});
t('option value arithmetic by hand (Aramburu)', () => {
  const o = B.options.find((x) => x.player === 'Jon Aramburu');
  const v = M.optionValue(o, need.RB, refs.RB);
  // fee 60, wage mid 4, L 5 -> C = 12 + 4 = 16; BV = 60*(1-3/5) = 24; resale at 26 = 60*0.7 = 42
  assert.strictEqual(v.yearlyCost, 16); assert.strictEqual(v.bookValue, 24); assert.strictEqual(v.resale, 42);
  const dQ = 74.5 - refs.RB, val = need.RB * dQ + 0.02 * (42 - 24) - 0.05 * 16;
  assert(Math.abs(v.value - val) < 1e-9); assert(Math.abs(v.EV - v.F * val) < 1e-9);
});
const run = M.runModel(B);
t('every portfolio respects budget and LaLiga headroom', () => {
  run.top.forEach((p) => { assert(p.cash <= 225 + 1e-9); assert(p.yearly <= 141 + 1e-9); });
});
t('portfolios sorted by expected value', () => { for (let i = 1; i < run.top.length; i++) assert(run.top[i - 1].EV >= run.top[i].EV); });
t('judge rule: 2nd allowed only within 5%', () => {
  const top = [{ EV: 10 }, { EV: 9.6 }, { EV: 9.4 }];
  assert(M.judgeAllowed(top, 1)); assert(!M.judgeAllowed(top, 2)); assert(!M.judgeAllowed(top, 3));
});
t('unavailable target is excluded', () => {
  const best = run.top[0].picks.map((p) => p.player);
  const r2 = M.runModel(B, { unavailable: best.filter((x) => x !== 'No signing') });
  r2.top[0].picks.forEach((p) => assert(!best.includes(p.player) || p.player === 'No signing'));
});
t('lower budget never raises the best EV', () => { assert(M.runModel(B, { budget: 150 }).top[0].EV <= run.top[0].EV + 1e-9); });
console.log('Need:', Object.fromEntries(Object.entries(run.need).map(([k, v]) => [k, +v.toFixed(2)])));
console.log('Portfolios evaluated:', run.evaluated);
run.top.forEach((p, i) => console.log(i + 1, p.picks.map((x) => `${x.position} ${x.player} (F ${x.F.toFixed(2)}, dQ ${x.dQ == null ? '-' : x.dQ.toFixed(1)}, EV ${x.EV.toFixed(2)})`).join(' | '), '| EV', p.EV.toFixed(2), '| cash', p.cash.toFixed(0), '| yearly', p.yearly.toFixed(1)));

// v1.1 / v1.1.1: hand-computed fixtures (P2R26) and bug-fix cases (P2R05, P2R24)
const B11 = require('../data/workflow_input_cutoff_2026-06-01_v1.1.json');
const opt = (n) => B11.options.find((o) => o.player === n);
t('fixture: Kiwior Q = 0.7*71.9 + 30*0.985 - 0.06 = 79.8 (by hand)', () => { assert.strictEqual(opt('Jakub Kiwior').Q, 79.8); });
t('fixture: academy RB Q = 0.7*61.7 + 30*1.0 + 2.41 = 75.6 (by hand)', () => { assert.strictEqual(opt('Jesus Fortea / David Jimenez').Q, 75.6); });
t('fixture: RB reference = Alexander-Arnold 0.7*68.3 + 30*0.708 - 0.41 = 68.6 (by hand)', () => {
  assert.strictEqual(+M.referenceQuality(B11.incumbents, 'RB', {}, M.DEFAULT_WEIGHTS, B11.options).toFixed(1), 68.6); });
t('P2R05: selling the only staying RB uses replacement level, not 0', () => {
  const ref = M.referenceQuality(B11.incumbents, 'RB', { sell: 'Alexander-Arnold' }, M.DEFAULT_WEIGHTS, B11.options);
  const minQ = Math.min(...B11.options.filter((o) => o.position === 'RB').map((o) => o.Q));
  assert.strictEqual(ref, minQ); assert(ref > 60);
  assert(M.runModel(B11, { sell: 'Alexander-Arnold' }).top[0].EV < 15, 'EV stays in a plausible range');
});
t('P2R24: Rudiger extension disappears when his renewal fails, and is valued over one year', () => {
  const r = M.runModel(B11, { renew: 'Rudiger' });
  assert(!r.byPos.CB.some((o) => o.player.startsWith('Antonio Rudiger')));
  const v = M.optionValue(opt('Antonio Rudiger (1-year extension)'), 0.3, 76.9);
  assert.strictEqual(v.yearlyCost, v.wage); // fee 0, one-year horizon
});
t('v1.1 portfolios respect budget (fees + bonus + first-season wage) and headroom', () => { M.runModel(B11).top.forEach((p) => { assert(p.cash <= 225 + 1e-9); assert(p.yearly <= 141 + 1e-9); }); });
console.log('\nall', n, 'tests passed');
