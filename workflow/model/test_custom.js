// node test_custom.js
const assert = require('assert'); const { runModel } = require('./model.js'); const { runModelExt } = require('./shortlists.js'); const { runCustom, applyCase } = require('./custom.js');
const B = require('../data/workflow_input_cutoff_2026-06-01_v1.1.json'); const SL1 = require('../data/shortlists_v1.json'); const SL2 = require('../data/shortlists_v2.json');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', n, name); };
const tops = (r) => JSON.stringify(r.top.map((p) => ({ picks: p.picks.map((x) => x.player).sort(), EV: +p.EV.toFixed(9), cash: +p.cash.toFixed(9), yearly: +p.yearly.toFixed(9) })));
const ord = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const same = (a, b) => JSON.stringify({ need: ord(a.need), refs: ord(a.refs), top: tops(a) }) === JSON.stringify({ need: ord(b.need), refs: ord(b.refs), top: tops(b) });
t('one sale, one injury or nothing: identical top 5, need and reference quality to runModelExt with shortlists v1', () => {
  const cases = [[{}, {}], [{ budget: 150 }, { budget: 150 }], [{ sell: 'Vinicius' }, { status: { Vinicius: 'sold' } }], [{ injury: 'Militao' }, { status: { Militao: 'injured' } }],
    [{ sell: 'Mbappe' }, { status: { Mbappe: 'sold' } }], [{ injury: 'Courtois' }, { status: { Courtois: 'injured' } }], [{ sell: 'Valverde' }, { status: { Valverde: 'sold' } }],
    [{ sell: 'Rudiger' }, { status: { Rudiger: 'sold' } }], [{ unavailable: ['Jon Aramburu'] }, { unavailable: ['Jon Aramburu'] }], [{ sell: 'Carreras', budget: 300 }, { status: { Carreras: 'sold' }, budget: 300 }]];
  for (const [sc, cs] of cases) assert(same(runModelExt(B, sc, {}, SL1), runCustom(B, SL1, cs)), JSON.stringify(sc)); });
t('base case through the custom path with v1 equals the frozen model', () => assert(same(runModel(B, {}), runCustom(B, SL1, {}))));
t('several players at once: sold and injured stack, positions open, budget and LaLiga limits hold', () => {
  const r = runCustom(B, SL2, { status: { Mbappe: 'sold', Courtois: 'out', Militao: 'injured' } });
  assert.deepStrictEqual(r.positions, ['GK', 'RB', 'CB', 'W', 'CF']); for (const p of r.top) assert(p.cash <= 225 && p.yearly <= 141); assert(r.top[0].picks.length === 5); });
t('out for the season sets availability to 0; sold sets departure 1 and removes the incumbent and his renewal', () => {
  const { B: b } = applyCase(B, SL2, { status: { Courtois: 'out', Rudiger: 'sold' } });
  assert.strictEqual(b.squad.find((p) => p.name === 'Courtois').avail, 0); assert.strictEqual(b.squad.find((p) => p.name === 'Rudiger').dep, 1);
  assert(b.incumbents.find((p) => p.name === 'Rudiger').leaving); assert(!b.options.some((o) => o.renewal_of === 'Rudiger')); });
t('a position added by hand is searched; branch and bound gives the same top 5 as full enumeration', () => {
  const r = runCustom(B, SL2, { positions: ['CM'] }); assert(r.positions.includes('CM'));
  // brute force check on a 4-position case
  const P = r.positions; const res = []; const rec = (i, pk, c, y, e) => { if (c > 225 || y > 141) return; if (i === P.length) { res.push({ picks: pk.slice(), EV: e, cash: c, yearly: y }); return; } for (const x of r.byPos[P[i]]) { pk.push(x); rec(i + 1, pk, c + x.cash, y + x.yearlyCost, e + x.EV); pk.pop(); } };
  rec(0, [], 0, 0, 0); res.sort((a, b) => b.EV - a.EV); assert.deepStrictEqual(r.top.map((p) => +p.EV.toFixed(9)), res.slice(0, 5).map((p) => +p.EV.toFixed(9))); });
t('every position offers at least 10 options in the v2 pool', () => { const cnt = {}; for (const o of B.options.concat(SL2.options)) cnt[o.position] = (cnt[o.position] || 0) + 1;
  for (const p of ['GK', 'RB', 'CB', 'LB', 'CM', 'W', 'CF']) assert(cnt[p] >= 10, p + ' ' + cnt[p]); });
console.log('all ' + n + ' custom-case tests passed');
const show = (cs) => { const t0 = Date.now(); const r = runCustom(B, SL2, cs); console.log(JSON.stringify(cs), '->', r.top[0].picks.filter((x) => x.player !== 'No signing').map((x) => x.position + ' ' + x.player).join(' | ') || 'none', 'EV', r.top[0].EV.toFixed(2), 'cash', r.top[0].cash.toFixed(0), (Date.now() - t0) + 'ms'); };
show({}); show({ status: { Mbappe: 'sold' } }); show({ status: { Mbappe: 'sold', Courtois: 'out', Militao: 'injured' } }); show({ positions: ['GK', 'LB', 'CM', 'CF'] }); show({ positions: ['GK', 'LB', 'CM', 'CF'], budget: 300 }); show({ status: { Valverde: 'sold', Bellingham: 'injured' } });
// ---- galáctico rule (D26)
const GAL = require('../data/galacticos_v1.json'); const { extraordinary } = require('./custom.js');
let m = 0; const t2 = (name, f) => { f(); m++; console.log('ok G' + m, name); };
t2('base case and ordinary cases are unchanged with the galáctico data loaded', () => {
  for (const cs of [{}, { status: { Vinicius: 'sold' } }, { status: { Courtois: 'injured' } }, { status: { Militao: 'injured' } }, { status: { Mbappe: 'sold', Courtois: 'out', Militao: 'injured' } }, { positions: ['CM'] }])
    assert(same(runCustom(B, SL2, cs), runCustom(B, SL2, cs, {}, GAL)), JSON.stringify(cs)); });
t2('trigger: two key players of one unit unavailable', () => {
  assert.deepStrictEqual(extraordinary(B, { status: { Vinicius: 'sold', Mbappe: 'out', Rodrygo: 'out' } }, GAL).units, ['ATT']);
  assert.deepStrictEqual(extraordinary(B, { status: { Vinicius: 'sold' } }, GAL).units, []);
  assert.deepStrictEqual(extraordinary(B, { status: { Militao: 'injured', 'Alexander-Arnold': 'out' } }, GAL).units, ['DEF']); });
t2('Vinicius sold, Mbappe and Rodrygo out: the plan signs at least one galáctico forward within budget and headroom', () => {
  const r = runCustom(B, SL2, { status: { Vinicius: 'sold', Mbappe: 'out', Rodrygo: 'out' } }, {}, GAL);
  assert.strictEqual(r.galactico, 'met'); assert(r.galacticoPicks.length >= 1); assert(r.top[0].cash <= 225 && r.top[0].yearly <= 141); });
t2('no galáctico fits: rule reported as unmet and the best plan without one is shown', () => {
  const r = runCustom(B, SL2, { status: { Vinicius: 'sold', Rodrygo: 'out' }, budget: 150 }, {}, GAL);
  assert.strictEqual(r.galactico, 'unmet'); assert(r.top.length > 0); });
console.log('all ' + m + ' galáctico tests passed');
for (const cs of [{ status: { Vinicius: 'sold', Mbappe: 'out', Rodrygo: 'out' } }, { status: { Vinicius: 'sold', Mbappe: 'out', Rodrygo: 'out' }, budget: 300 }, { status: { Vinicius: 'sold', Rodrygo: 'out' } }, { status: { Vinicius: 'sold', Rodrygo: 'out' }, budget: 300 }, { status: { Militao: 'injured', 'Alexander-Arnold': 'out' } }, { status: { Courtois: 'out', Lunin: 'sold' } }, { status: { Bellingham: 'out', Valverde: 'sold' } }]) {
  const r = runCustom(B, SL2, cs, {}, GAL); console.log('GAL', JSON.stringify(cs), '->', r.galactico, '|', r.top[0].picks.filter((x) => x.player !== 'No signing').map((x) => x.position + ' ' + x.player).join(' | '), 'cash', r.top[0].cash.toFixed(0), 'EV', r.top[0].EV.toFixed(2)); }
