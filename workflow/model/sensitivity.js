// Sensitivity grid: lambda x mu x budget, plus FM vs EA quality and estimated-quality options excluded.
// Run: node sensitivity.js  -> writes sensitivity_v1.csv
const M = require('./model.js');
const B = JSON.parse(JSON.stringify(require('../data/' + (process.env.BUNDLE || 'workflow_input_cutoff_2026-06-01_v1.1.json'))));
const rows = [['variant', 'lambda', 'mu', 'budget', 'RB', 'CB', 'W', 'EV', 'cash', 'yearly']];
const pick = (r) => r.top[0].picks.map((p) => p.player);
const run = (label, bundle, w, budget) => {
  const r = M.runModel(bundle, { budget }, { weights: w });
  const t = r.top[0];
  rows.push([label, w.lambda, w.mu, budget, ...pick(r), t.EV.toFixed(2), t.cash.toFixed(0), t.yearly.toFixed(1)]);
};
for (const lambda of [0.025, 0.05, 0.1]) for (const mu of [0, 0.02, 0.04]) for (const budget of [150, 225, 300])
  run('grid', B, Object.assign({}, M.DEFAULT_WEIGHTS, { lambda, mu }), budget);
const ea = JSON.parse(JSON.stringify(B)); ea.options.forEach((o) => { if (o.Q_ea != null) o.Q = o.Q_ea; else o.Q = null; });
// EA check also needs EA incumbents; incumbents keep FM composite, so EA run is option-side only (disclosed)
run('EA quality (pool only)', ea, M.DEFAULT_WEIGHTS, 225);
const pool = JSON.parse(JSON.stringify(B)); pool.options = pool.options.filter((o) => o.source_type !== 'model-generated');
run('pool only (no estimated quality)', pool, M.DEFAULT_WEIGHTS, 225);
for (const sc of [{ sell: 'Vinicius' }, { injury: 'Militao' }, { unavailable: ['Jon Aramburu'] }]) {
  const r = M.runModel(B, sc); const t = r.top[0];
  rows.push(['scenario ' + JSON.stringify(sc).replace(/[{}"]/g, ''), 0.05, 0.02, 225, ...pick(r), t.EV.toFixed(2), t.cash.toFixed(0), t.yearly.toFixed(1)]);
}
require('fs').writeFileSync((process.env.OUT || 'sensitivity_v1.1.csv'), rows.map((r) => r.join(';')).join('\n') + '\n');
const grid = rows.slice(1, 28); const key = (r) => r.slice(4, 7).join(' | ');
const counts = {}; grid.forEach((r) => (counts[key(r)] = (counts[key(r)] || 0) + 1));
console.log('Grid (27 cells), how often each portfolio is best:'); Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(v, k));
rows.slice(28).forEach((r) => console.log(r[0], '->', key(r), 'EV', r[7]));
