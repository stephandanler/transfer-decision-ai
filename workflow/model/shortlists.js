// Replacement shortlists v1 (D09, rules: shortlists/shortlist_rules_v1.md). Wraps the frozen model (model.js v1.1.1)
// without changing it: when a scenario sells or injures an incumbent listed in the shortlist file (GK, LB, CM, CF),
// that position joins RB, CB and W in the portfolio search. With no such hole the result is exactly runModel().
// Needs model.js and feasibility.js in scope (the page and the build concatenate them) or via require in Node.
const _m = (typeof runModel === 'function') ? { runModel, needScores, referenceQuality, optionValue, DEFAULT_WEIGHTS } : require('./model.js');
const SHORTLIST_VERSION = 'shortlists-v1-2026-12-18';

function holePositions(sl, sc = {}) {
  const out = [];
  for (const n of [sc.sell, sc.injury]) { const i = n && sl.incumbents.find((p) => p.name === n); if (i && !out.includes(i.pos)) out.push(i.pos); }
  return out;
}

function runModelExt(bundle, sc = {}, opts = {}, sl = null) {
  const holes = sl ? holePositions(sl, sc) : [];
  if (!holes.length) return Object.assign(_m.runModel(bundle, sc, opts), { holes: [] });
  const w0 = opts.weights || _m.DEFAULT_WEIGHTS;
  const w = Object.assign({}, w0, { positions: w0.positions.concat(holes) });
  const B = { squad: bundle.squad, incumbents: bundle.incumbents.concat(sl.incumbents), options: bundle.options.concat(sl.options.filter((o) => holes.includes(o.position))) };
  const need = _m.needScores(B.squad, sc, w);
  const refs = Object.fromEntries(w.positions.map((p) => [p, _m.referenceQuality(B.incumbents, p, sc, w, B.options)]));
  const o = Object.assign({ budget: sc.budget ?? w.budget, unavailable: sc.unavailable, renew: sc.renew, sell: sc.sell }, opts, { weights: w });
  const budget = o.budget; const ex = new Set(o.unavailable ? [].concat(o.unavailable) : []);
  const byPos = {};
  for (const pos of w.positions) {
    const list = B.options.filter((x) => x.position === pos && !ex.has(x.player) && !(x.renewal_of && (x.renewal_of === o.renew || x.renewal_of === o.sell)))
      .map((x) => _m.optionValue(x, need[pos], refs[pos], Object.assign({}, o, { budget }))).filter((v) => v.EV != null);
    list.push({ player: 'No signing', position: pos, fee: 0, wage: 0, yearlyCost: 0, cash: 0, dQ: 0, F: 1, value: 0, EV: 0 });
    byPos[pos] = list;
  }
  // same search as portfolios() in model.js, generalised to N positions
  const res = []; const P = w.positions;
  const rec = (i, picks, cash, yearly, ev) => {
    if (cash > budget || yearly > w.laligaHeadroom) return;
    if (i === P.length) { res.push({ picks: picks.slice(), EV: ev, cash, yearly }); return; }
    for (const x of byPos[P[i]]) { picks.push(x); rec(i + 1, picks, cash + x.cash, yearly + x.yearlyCost, ev + x.EV); picks.pop(); }
  };
  rec(0, [], 0, 0, 0);
  res.sort((p, q) => q.EV - p.EV);
  return { version: 'model-v1.1.1 + ' + SHORTLIST_VERSION, scenario: sc, need, refs, top: res.slice(0, o.topN || 5), evaluated: res.length, byPos, holes };
}

if (typeof module !== 'undefined') module.exports = { SHORTLIST_VERSION, holePositions, runModelExt };
