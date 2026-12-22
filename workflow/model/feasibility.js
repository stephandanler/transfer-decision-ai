// Deal-feasibility model, rules v1 (see market_screen_rules_v1.md).
// Plain JavaScript so the same function runs in the n8n Code node, the results page and Node.
const RULES = {
  version: 'v1.1-frozen-2026-12-16',
  sellBase: { free: 1.0, clause_binding: 0.95, clause_reported: 0.80, y1: 0.80, y2: 0.55, y3: 0.40, y4: 0.30 },
  notForSale: 0.30, openToSale: 1.15, finPressure: 1.15, noUcl: 1.10,
  joinElite: 0.55, joinOther: 0.75, keenRm: 1.20, keenStay: 0.70, rival: 0.85, maxRivals: 2,
  renewalClose: 0.70, windowShort: 0.90,
  affordFull: 0.4, affordSlope: 0.8, highWage: 15, highWageFactor: 0.90,
  reg: { EU: 1.0, EU_LIKELY: 1.0, UNVERIFIED: 0.65, NON_EU: 0.30 },
  clip: [0.02, 0.98],
};

function feasibility(p, opts = {}) {
  const r = Object.assign({}, RULES, opts.rules || {});
  const budget = opts.budget ?? 225;
  const realism = opts.realism ?? true;        // the five extra factors
  const willingness = opts.willingness ?? true; // keen_rm / keen_stay
  const n = (x) => Number(x || 0);
  const clamp = (x) => Math.min(r.clip[1], Math.max(r.clip[0], x));
  const feeMid = (n(p.fee_low) + n(p.fee_high)) / 2;

  // affordability (applies to internal options too)
  let A;
  if (feeMid <= r.affordFull * budget) A = 1;
  else if (feeMid <= budget) A = 1 - r.affordSlope * (feeMid - r.affordFull * budget) / ((1 - r.affordFull) * budget);
  else A = 0;
  if (n(p.rm_wage_high) > r.highWage) A *= r.highWageFactor;

  if (p.sell_case === 'internal') {
    const F = clamp(n(p.internal_p) * A);
    return { F, Psell: n(p.internal_p), Pjoin: 1, A, R: 1, feeMid };
  }
  let Ps = r.sellBase[p.sell_case];
  if (Ps === undefined) throw new Error('unknown sell_case ' + p.sell_case);
  if (n(p.not_for_sale)) Ps *= r.notForSale;
  if (n(p.open_to_sale)) Ps *= r.openToSale;
  if (realism && n(p.fin_pressure)) Ps *= r.finPressure;
  if (realism && n(p.no_ucl_next)) Ps *= r.noUcl;
  Ps = Math.min(Ps, 1);

  let Pj = n(p.elite_club) ? r.joinElite : r.joinOther;
  if (willingness && n(p.keen_rm)) Pj *= r.keenRm;
  if (willingness && n(p.keen_stay)) Pj *= r.keenStay;
  if (realism) Pj *= Math.pow(r.rival, Math.min(n(p.rivals), r.maxRivals));
  if (realism && n(p.renewal_close)) Pj *= r.renewalClose;
  if (realism && n(p.window_short)) Pj *= r.windowShort;
  Pj = Math.min(Pj, 1);

  const R = realism ? (r.reg[p.eu_status] ?? r.reg.UNVERIFIED) : 1;
  return { F: clamp(Ps * Pj * A * R), Psell: Ps, Pjoin: Pj, A, R, feeMid };
}

if (typeof module !== 'undefined') module.exports = { feasibility, RULES };
