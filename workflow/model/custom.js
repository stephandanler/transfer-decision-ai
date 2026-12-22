// Custom cases v1 (D23, 19 Dec 2026). Wraps the frozen model (model.js v1.1.1) without changing it.
// A custom case marks any number of squad players as sold, injured (availability x injuryFactor, as the frozen model's
// single injury) or out for the season (availability 0), and may add any position to the search.
// It works by transforming the inputs, then running the same value function and the same portfolio search as the
// frozen model, generalised to N positions. The search is exact (branch and bound: a branch is cut only when even the
// best remaining picks cannot reach the current top-N), so for one sale or one injury the result equals runModelExt().
// RB, CB and W are always searched; GK, LB, CM and CF join when the case makes a player there unavailable or the user
// adds the position. The base case on the page and the evaluation never use this file.
const _cm = (typeof runModel === 'function') ? { needScores, referenceQuality, optionValue, DEFAULT_WEIGHTS } : require('./model.js');
const CUSTOM_VERSION = 'custom-cases-v1.1-2026-12-19'; // v1.1: galáctico rule for extraordinary cases (D26)
const BASE_POS = ['RB', 'CB', 'W'];
const ALL_POS = ['GK', 'RB', 'CB', 'LB', 'CM', 'W', 'CF'];

// Extraordinary case (galactico_rules_v1.md): a unit loses at least two of its key players (sold, injured or out long-term).
function extraordinary(bundle, cs = {}, gal = null) {
  if (!gal) return { units: [], positions: [], byUnit: {} };
  const st = cs.status || {}; const posOf = Object.fromEntries(bundle.squad.map((p) => [p.name, p.pos]));
  const units = []; const byUnit = {}; const positions = new Set();
  for (const [u, names] of Object.entries(gal.key_players)) { const down = names.filter((n) => st[n] && st[n] !== 'available');
    if (down.length >= 2) { units.push(u); byUnit[u] = [...new Set(down.map((n) => posOf[n]))]; byUnit[u].forEach((p) => positions.add(p)); } }
  return { units, positions: [...positions], byUnit };
}
const isGal = (gal, pos, player) => !!gal && (gal.galacticos[pos] || []).some((n) => player === n || player.startsWith(n + ' '));

function applyCase(bundle, sl, cs = {}, w = _cm.DEFAULT_WEIGHTS, gal = null) {
  const st = cs.status || {}; const f = w.quality.injuryFactor;
  const tr = (p, key) => { const s = st[p.name]; if (!s || s === 'available') return p; const q = Object.assign({}, p);
    if (s === 'sold') { if (key === 'squad') q.dep = 1; else q.leaving = true; }
    else if (s === 'injured') q.avail = Number(q.avail) * f;
    else if (s === 'out') q.avail = 0;
    return q; };
  const sold = new Set(Object.keys(st).filter((n) => st[n] === 'sold'));
  const down = Object.keys(st).filter((n) => st[n] && st[n] !== 'available');
  const posOf = {}; for (const p of (sl ? sl.incumbents : [])) posOf[p.name] = p.pos; // same hole rule as shortlists v1: only listed incumbents open a position
  const holes = [...new Set(down.map((n) => posOf[n]).filter((p) => p && !BASE_POS.includes(p)))];
  const ex = extraordinary(bundle, cs, gal);
  const P = ALL_POS.filter((p) => BASE_POS.includes(p) || holes.includes(p) || ex.positions.includes(p) || (cs.positions || []).includes(p));
  const galOpt = gal ? gal.options.filter((o) => ex.positions.includes(o.position)) : [];
  const slInc = sl ? sl.incumbents : []; const slOpt = sl ? sl.options : [];
  const B = {
    squad: bundle.squad.map((p) => tr(p, 'squad')),
    incumbents: bundle.incumbents.concat(slInc.filter((i) => !bundle.incumbents.some((b) => b.name === i.name))).map((p) => tr(p, 'inc')),
    options: bundle.options.concat(slOpt.filter((o) => P.includes(o.position) && !bundle.options.some((b) => b.player === o.player)), galOpt)
      .filter((o) => !(o.renewal_of && sold.has(o.renewal_of))),
  };
  return { B, P, holes, sold: [...sold], ex };
}

function runCustom(bundle, sl, cs = {}, opts = {}, gal = null) {
  const w0 = opts.weights || _cm.DEFAULT_WEIGHTS;
  const { B, P, holes, ex } = applyCase(bundle, sl, cs, w0, gal);
  const w = Object.assign({}, w0, { positions: P });
  const need = _cm.needScores(B.squad, {}, w);
  const refs = Object.fromEntries(P.map((p) => [p, _cm.referenceQuality(B.incumbents, p, {}, w, B.options)]));
  const budget = cs.budget ?? opts.budget ?? w.budget; const exU = new Set(cs.unavailable || []); const topN = opts.topN || 5;
  const o = Object.assign({}, opts, { weights: w, budget });
  const byPos = {};
  for (const pos of P) {
    const list = B.options.filter((x) => x.position === pos && !exU.has(x.player)).map((x) => _cm.optionValue(x, need[pos], refs[pos], o)).filter((v) => v.EV != null);
    list.push({ player: 'No signing', position: pos, fee: 0, wage: 0, yearlyCost: 0, cash: 0, dQ: 0, F: 1, value: 0, EV: 0 });
    byPos[pos] = list;
  }
  // exact top-N search with a bound: best still reachable = EV so far + best EV of each remaining position
  const order = P.map((p) => byPos[p].slice().sort((a, b) => b.EV - a.EV));
  const rest = order.map((l) => l[0].EV); const tail = rest.map((_, i) => rest.slice(i).reduce((a, b) => a + b, 0)).concat(0);
  // management rule: in each extraordinary unit at least one galáctico among the picks at that unit's opened positions
  const need1 = Object.values(ex.byUnit);
  const okGal = (picks) => need1.every((ps) => picks.some((x) => ps.includes(x.position) && isGal(gal, x.position, x.player)));
  const search = (constrained) => { const top = []; let visited = 0;
    const kth = () => (top.length < topN ? -Infinity : top[top.length - 1].EV);
    const rec = (i, picks, cash, yearly, ev) => {
      if (cash > budget || yearly > w.laligaHeadroom) return;
      if (ev + tail[i] < kth()) return;
      if (i === P.length) { if (constrained && !okGal(picks)) return; visited++; top.push({ picks: picks.slice(), EV: ev, cash, yearly }); top.sort((a, b) => b.EV - a.EV); if (top.length > topN) top.pop(); return; }
      for (const x of order[i]) { picks.push(x); rec(i + 1, picks, cash + x.cash, yearly + x.yearlyCost, ev + x.EV); picks.pop(); }
    };
    rec(0, [], 0, 0, 0); return { top, visited }; };
  let res = search(need1.length > 0); let galactico = need1.length ? (res.top.length ? 'met' : 'unmet') : null;
  if (!res.top.length) res = search(false);
  const top = res.top, visited = res.visited;
  return { version: 'model-v1.1.1 + ' + CUSTOM_VERSION, scenario: cs, need, refs, top, evaluated: visited, exact: true, byPos, holes, positions: P, extraordinary: ex, galactico,
    galacticoPicks: top.length ? top[0].picks.filter((x) => isGal(gal, x.position, x.player)).map((x) => x.player) : [] };
}

if (typeof module !== 'undefined') module.exports = { CUSTOM_VERSION, ALL_POS, applyCase, runCustom, extraordinary, isGal };
