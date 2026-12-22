// node test_shortlists.js
const assert = require('assert'); const { runModel } = require('./model.js'); const { runModelExt, holePositions } = require('./shortlists.js');
const B = require('../data/workflow_input_cutoff_2026-06-01_v1.1.json'); const SL = require('../data/shortlists_v1.json');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', n, name); };
const strip = (r) => JSON.stringify({ top: r.top, evaluated: r.evaluated, need: r.need, refs: r.refs });
t('no hole: identical to the frozen model for base, budget, sale of a winger, injury of a centre back, unavailable target', () => {
  for (const sc of [{}, { budget: 150 }, { sell: 'Vinicius' }, { injury: 'Militao' }, { unavailable: ['Jon Aramburu'] }, { sell: 'Guler' }])
    assert.strictEqual(strip(runModelExt(B, sc, {}, SL)), strip(runModel(B, sc))); });
t('hole detection: Mbappe sale -> CF, Courtois injury -> GK, Carreras + Bellingham -> LB and CM', () => {
  assert.deepStrictEqual(holePositions(SL, { sell: 'Mbappe' }), ['CF']); assert.deepStrictEqual(holePositions(SL, { injury: 'Courtois' }), ['GK']);
  assert.deepStrictEqual(holePositions(SL, { sell: 'Carreras', injury: 'Bellingham' }), ['LB', 'CM']); });
const R = runModelExt(B, { sell: 'Mbappe' }, {}, SL);
t('Mbappe sold: four positions searched, CF reference falls to the best remaining striker, CF options valued', () => {
  assert.strictEqual(R.top[0].picks.length, 4); assert(R.refs.CF < 80 && R.refs.CF > 75); assert(R.byPos.CF.length === 5); assert(R.top[0].cash <= 225 && R.top[0].yearly <= 141); });
t('shortlist options never enter the base case', () => { const r = runModelExt(B, {}, {}, SL); assert(!r.top.some((p) => p.picks.some((x) => SL.options.some((o) => o.player === x.player)))); });
console.log('all ' + n + ' shortlist tests passed');
console.log('Mbappe sold:', R.top.slice(0, 3).map((p) => p.picks.map((x) => x.player).join(' | ') + ' EV ' + p.EV.toFixed(2)).join('\n  '));
for (const sc of [{ injury: 'Courtois' }, { sell: 'Carreras' }, { sell: 'Valverde' }, { injury: 'Bellingham' }, { sell: 'Mbappe', budget: 300 }]) {
  const r = runModelExt(B, sc, {}, SL); console.log(JSON.stringify(sc), '->', r.top[0].picks.map((x) => x.position + ' ' + x.player).join(' | '), 'EV', r.top[0].EV.toFixed(2), 'cash', r.top[0].cash.toFixed(0)); }
