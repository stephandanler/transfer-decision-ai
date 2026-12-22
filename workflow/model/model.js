// Real Madrid transfer decision model (v1.0 16 Dec 2026; v1.1 17 Dec: injury availability and age via data; v1.1.1: review bug fixes).
// Plain JavaScript: runs unchanged in an n8n Code node, in the results page and in Node.
// Needs feasibility() from feasibility.js in the same scope (the build script concatenates them).
// Weights are pre-registered in weights_v1.json and frozen with SHA-256 before the backtest is scored.

const MODEL_VERSION = 'model-v1.1.1-2026-12-17'; // v1.1: injury availability and age trajectory enter Q via the data (rules: model_rules_v1.1.md); qualityOf adds ageAdj.
// v1.1.1 (17 Dec, bug fixes from the independent review P2R05, P2R24): replacement-level reference when a position has fewer staying players than slots; one-year options use a one-year horizon and disappear when that player's renewal fails.
const _feas = (typeof feasibility === 'function') ? feasibility : require('./feasibility.js').feasibility;

const DEFAULT_WEIGHTS = {
  need: { gap: 0.4, dep: 0.3, contract: 0.15, age: 0.15, depth: 1.5, gkDepth: 1.0, teamMinutes: 56 * 90 },
  slots: { GK: 1, RB: 1, CB: 2, LB: 1, CM: 3, W: 2, CF: 1 },
  quality: { w_comp: 0.7, w_avail: 30, injuryFactor: 0.3 },
  contractYears: 5,          // L: assumed contract and amortisation length for signings
  horizonYears: 3,           // k: years until resale is valued
  resaleFactor: [[24, 1.0], [27, 0.7], [29, 0.4], [99, 0.1]], // age at resale -> share of fee recovered
  lambda: 0.05,              // quality points lost per EUR 1m of yearly cost
  mu: 0.02,                  // quality points gained per EUR 1m of resale gain over book value
  budget: 225,               // EUR m: fees plus first-season wages of the signings
  laligaHeadroom: 141,       // EUR m per year: estimated LaLiga squad-cost headroom at cutoff
  judgeTolerance: 0.05,      // judge may pick portfolio 2 or 3 only within 5% of the best
  positions: ['RB', 'CB', 'W'],
};

const mid = (a, b) => (Number(a || 0) + Number(b || 0)) / 2;

// ---- need score (same rules as 02_data/scripts/need_score.py) ----
function needScores(squad, sc = {}, w = DEFAULT_WEIGHTS) {
  const W = w.need;
  const sq = squad.map((p) => {
    const q = Object.assign({}, p);
    if (sc.sell && sc.sell === q.name) q.dep = 1;
    if (sc.renew && sc.renew === q.name) q.dep = 1;
    if (sc.injury && sc.injury === q.name) q.avail = q.avail * w.quality.injuryFactor;
    return q;
  });
  const out = {};
  for (const [pos, slots] of Object.entries(w.slots)) {
    const pl = sq.filter((p) => p.pos === pos);
    const share = (p) => p.minutes / W.teamMinutes;
    const tot = pl.reduce((a, p) => a + share(p), 0) || 1;
    const supply = pl.reduce((a, p) => a + share(p) * p.avail * (1 - p.dep), 0);
    const gap = Math.max(0, 1 - supply / (slots * (pos === 'GK' ? W.gkDepth : W.depth)));
    const dep = Math.min(1, pl.reduce((a, p) => a + share(p) * p.dep, 0) / slots);
    const con = pl.filter((p) => p.contract <= 2027 && p.dep < 1).reduce((a, p) => a + share(p), 0) / tot;
    const age = pl.filter((p) => p.age >= 31 && p.dep < 1).reduce((a, p) => a + share(p), 0) / tot;
    out[pos] = W.gap * gap + W.dep * dep + W.contract * con + W.age * age;
  }
  return out;
}

// ---- quality: Q = 0.7 x position composite + 30 x availability (+ age adjustment, v1.1) ----
function qualityOf(p, sc = {}, w = DEFAULT_WEIGHTS) {
  let avail = Number(p.avail);
  if (sc.injury && sc.injury === p.name) avail *= w.quality.injuryFactor;
  return w.quality.w_comp * Number(p.comp) + w.quality.w_avail * avail + Number(p.ageAdj || 0);
}

// Reference quality per position: the k-th best staying incumbent, k = number of starting slots.
// A signing adds quality only above the player it would replace in the starting slots.
// If fewer staying players than slots remain, the empty slot is filled at replacement level:
// the lowest quality among the options considered for that position (any of them could fill the slot).
function referenceQuality(incumbents, pos, sc = {}, w = DEFAULT_WEIGHTS, options = []) {
  const k = w.slots[pos];
  const qs = incumbents
    .filter((p) => p.pos === pos && !p.leaving && p.name !== sc.sell && p.name !== sc.renew)
    .map((p) => qualityOf(p, sc, w))
    .sort((a, b) => b - a);
  if (qs.length >= k) return qs[k - 1];
  const oq = options.filter((o) => o.position === pos && o.Q != null && o.Q !== '').map((o) => Number(o.Q));
  return oq.length ? Math.min(...oq) : 0;
}

function resaleShare(ageAtResale, w = DEFAULT_WEIGHTS) {
  for (const [maxAge, share] of w.resaleFactor) if (ageAtResale <= maxAge) return share;
  return 0;
}

// ---- value of one option ----
function optionValue(o, need, ref, opts = {}) {
  const w = opts.weights || DEFAULT_WEIGHTS;
  const fee = mid(o.fee_low, o.fee_high);
  const wage = mid(o.rm_wage_low ?? o.rm_wage_high, o.rm_wage_high);
  const bonus = Number(o.signing_bonus || 0);
  const L = o.one_year ? 1 : w.contractYears, k = o.one_year ? 1 : w.horizonYears;
  const yearlyCost = fee / L + wage + bonus / L;                       // C = F/L + W + G/L
  const bookValue = fee * (1 - k / L);                                 // BV_k = F(1 - k/L)
  const resale = fee * resaleShare(Number(o.age) + k, w);
  const quality = o.Q == null || o.Q === '' ? null : Number(o.Q);
  const dQ = quality == null ? null : Math.max(0, quality - ref);
  const f = _feas(o, { budget: opts.budget ?? w.budget, realism: opts.realism, willingness: opts.willingness });
  const value = dQ == null ? null : need * dQ + w.mu * (resale - bookValue) - w.lambda * yearlyCost;
  return { player: o.player, position: o.position, fee, wage, yearlyCost, bookValue, resale, quality, ref, dQ,
           F: f.F, value, EV: value == null ? null : f.F * value, cash: fee + wage + bonus };
}

// ---- portfolio search: one option per position (or no signing), within budget and squad-cost headroom ----
function portfolios(options, need, refs, opts = {}) {
  const w = opts.weights || DEFAULT_WEIGHTS;
  const budget = opts.budget ?? w.budget;
  const exclude = new Set(opts.unavailable ? [].concat(opts.unavailable) : []);
  const byPos = {};
  for (const pos of w.positions) {
    const list = options.filter((o) => o.position === pos && !exclude.has(o.player) && !(o.renewal_of && (o.renewal_of === opts.renew || o.renewal_of === opts.sell)))
      .map((o) => optionValue(o, need[pos], refs[pos], Object.assign({}, opts, { budget })))
      .filter((v) => v.EV != null);
    list.push({ player: 'No signing', position: pos, fee: 0, wage: 0, yearlyCost: 0, cash: 0, dQ: 0, F: 1, value: 0, EV: 0 });
    byPos[pos] = list;
  }
  const res = [];
  const [a, b, c] = w.positions;
  for (const x of byPos[a]) for (const y of byPos[b]) for (const z of byPos[c]) {
    const cash = x.cash + y.cash + z.cash;
    const yearly = x.yearlyCost + y.yearlyCost + z.yearlyCost;
    if (cash > budget || yearly > w.laligaHeadroom) continue;
    res.push({ picks: [x, y, z], EV: x.EV + y.EV + z.EV, cash, yearly });
  }
  res.sort((p, q) => q.EV - p.EV);
  return { top: res.slice(0, opts.topN || 5), evaluated: res.length, byPos };
}

// Judge rule: the qualitative judge may choose portfolio 2 or 3 only if within tolerance of the best.
function judgeAllowed(top, chosenIndex, w = DEFAULT_WEIGHTS) {
  if (chosenIndex === 0) return true;
  if (chosenIndex > 2 || !top[chosenIndex]) return false;
  const best = top[0].EV;
  return best <= 0 ? top[chosenIndex].EV >= best : top[chosenIndex].EV >= (1 - w.judgeTolerance) * best;
}

// One call that runs the whole quantitative step for a scenario.
function runModel(bundle, sc = {}, opts = {}) {
  const w = opts.weights || DEFAULT_WEIGHTS;
  const need = needScores(bundle.squad, sc, w);
  const refs = Object.fromEntries(w.positions.map((p) => [p, referenceQuality(bundle.incumbents, p, sc, w, bundle.options)]));
  const opt = Object.assign({ budget: sc.budget ?? w.budget, unavailable: sc.unavailable, renew: sc.renew, sell: sc.sell }, opts);
  const pf = portfolios(bundle.options, need, refs, opt);
  return { version: MODEL_VERSION, scenario: sc, need, refs, top: pf.top, evaluated: pf.evaluated, byPos: pf.byPos };
}

if (typeof module !== 'undefined') {
  module.exports = { MODEL_VERSION, DEFAULT_WEIGHTS, needScores, qualityOf, referenceQuality, optionValue, portfolios, judgeAllowed, runModel };
}
