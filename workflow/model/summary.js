// Single source for every robustness claim (P2R06, P2R07): computes the grid, break-evens and variant comparison
// and writes workflow/data/sensitivity_note.txt (fed to memo and judge) and claims_v1.1.json (used by the results page).
// Run: node summary.js
const M = require('./model.js');
const fs = require('fs');
const load = (f) => JSON.parse(fs.readFileSync('../data/' + f, 'utf8'));
const B = load('workflow_input_cutoff_2026-06-01_v1.1.json');
const short = (n) => n.replace(' (buy-back)', '').replace('Jesus Fortea / David Jimenez', 'academy RB (Fortea/Jimenez)');
const best = (bundle, sc = {}, w = M.DEFAULT_WEIGHTS) => M.runModel(bundle, sc, { weights: w }).top[0];
const key = (t) => t.picks.map((p) => p.player).join(' | ');

// 1. pre-registered grid
const grid = {};
for (const lambda of [0.025, 0.05, 0.1]) for (const mu of [0, 0.02, 0.04]) for (const budget of [150, 225, 300]) {
  const k = key(best(B, { budget }, { ...M.DEFAULT_WEIGHTS, lambda, mu })); grid[k] = (grid[k] || 0) + 1;
}
const cells = (pred) => Object.entries(grid).filter(([k]) => pred(k.split(' | '))).reduce((a, [, v]) => a + v, 0);
const g = { RB_Aramburu: cells((p) => p[0] === 'Jon Aramburu'), W_Paz: cells((p) => p[2] === 'Nico Paz (buy-back)'),
  CB_none: cells((p) => p[1] === 'No signing'), CB_Kiwior: cells((p) => p[1] === 'Jakub Kiwior'), CB_vanHecke: cells((p) => p[1] === 'Jan Paul van Hecke') };

// 2. break-evens, scanned outwards from the default in fine steps
const base = best(B); const baseKey = key(base);
function scan(param, from, to, step) {
  const out = []; let prev = baseKey;
  for (let v = from; step > 0 ? v <= to + 1e-9 : v >= to - 1e-9; v += step) {
    const sc = param === 'budget' ? { budget: v } : {};
    const w = param === 'budget' ? M.DEFAULT_WEIGHTS : { ...M.DEFAULT_WEIGHTS, [param]: +v.toFixed(4) };
    const k = key(best(B, sc, w)); if (k !== prev) { out.push({ param, at: +v.toFixed(3), portfolio: k }); prev = k; }
  }
  return out;
}
const be = [...scan('lambda', 0.05, 0, -0.001), ...scan('lambda', 0.05, 0.5, 0.001), ...scan('mu', 0.02, 0, -0.001), ...scan('mu', 0.02, 1, 0.001), ...scan('budget', 225, 0, -1), ...scan('budget', 225, 300, 1)];

// 3. top-5 spread at the base case
const top = M.runModel(B).top;
const spread = ((1 - top[4].EV / top[0].EV) * 100).toFixed(1);

// 4. variants (from compare_v10_v11.csv, written by compare_v10_v11.js)
const cmp = fs.readFileSync('compare_v10_v11.csv', 'utf8').trim().split('\n').slice(1).map((l) => l.split(';')).filter((r) => r[1] === '1');
const nVar = cmp.length;
const varRB = cmp.filter((r) => r[2] === 'Jon Aramburu').length, varW = cmp.filter((r) => r[4] === 'Nico Paz (buy-back)').length;
const cbSet = [...new Set(cmp.map((r) => r[3]))];

const fmtBE = (b) => `${b.param === 'lambda' ? 'cost weight' : b.param === 'mu' ? 'resale weight' : 'budget EUR m'} ${b.param === 'budget' ? 'below ' + (b.at + 1) : (b.at < (b.param === 'lambda' ? 0.05 : 0.02) ? 'below ' : 'above ') + b.at}: ${b.portfolio.split(' | ').map(short).join(' / ')}`;
const claims = {
  base: { portfolio: baseKey, EV: +base.EV.toFixed(2), cash: Math.round(base.cash), yearly: +base.yearly.toFixed(1), top5_within_pct: +spread,
    top: top.slice(0, 5).map((t) => ({ portfolio: key(t), EV: +t.EV.toFixed(2) })) },
  grid: g, grid_cells: 27, breakevens: be.map(fmtBE), variants: { n: nVar, RB_Aramburu: varRB, W_Paz: varW, CB_picks: cbSet },
};
const note = [
  `Model ${M.MODEL_VERSION}. Base case: ${baseKey} (EV ${claims.base.EV}). The top five portfolios lie within ${spread}% of each other and differ only at centre back: ${top.slice(0, 5).map((t) => short(t.picks[1].player) + ' ' + t.EV.toFixed(2)).join(', ')}. Treat the centre-back choice as open, not as a model recommendation.`,
  `Pre-registered grid (cost weight 0.025/0.05/0.1 x resale weight 0/0.02/0.04 x budget 150/225/300): Aramburu at RB in ${g.RB_Aramburu}/27 cells, Paz at W in ${g.W_Paz}/27; CB: Kiwior ${g.CB_Kiwior}, van Hecke ${g.CB_vanHecke}, no signing ${g.CB_none}.`,
  `Model variants (${nVar}: v1.0, v1.1, age curve x0.5 and x1.5, age off, EA FC 26 ratings, academy availability at the cohort mean, age scaled by composite spread, Guler as midfielder or as winger): Aramburu first at RB in ${varRB}/${nVar}, Paz first at W in ${varW}/${nVar}; CB picks seen: ${cbSet.map(short).join(', ')}.`,
  `Break-evens (where the best portfolio changes, scanning from the default): ${be.map(fmtBE).join('; ')}.`,
  `Caveat: Transfermarkt records few injuries for youth players, which flatters the academy right back.`,
].join(' ');
fs.writeFileSync('../data/sensitivity_note.txt', note + '\n');
fs.writeFileSync('claims_v1.1.json', JSON.stringify(claims, null, 1));
console.log(note);
