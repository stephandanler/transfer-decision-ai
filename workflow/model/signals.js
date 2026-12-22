// AI feasibility signals: packets, validation and mapping exactly as in model_rules_v1.2_signals.md (hashed 17 Dec),
// plus input helpers used by the n8n Code nodes. Plain JavaScript so the same code runs in Node tests and in n8n.
// Rules v1.2: 8 AI signals (no_ucl_next and other structural facts are NOT set by the AI);
// yes -> 1, no -> 0, unknown -> 0; confidence "low" counts as unknown;
// every yes and every rivals value above 0 needs at least one source id FROM THE PACKET, otherwise unknown.

const AI_SIGNALS = ['not_for_sale', 'open_to_sale', 'fin_pressure', 'keen_rm', 'keen_stay', 'rivals', 'renewal_close', 'window_short'];
const BINARY = AI_SIGNALS.filter((s) => s !== 'rivals');
// dossier fields that are dated or sourced facts plus their provenance labels (FACT / ESTIMATE / GAME DATA);
// analyst summaries (key_risk, label, flag notes) are NOT sent (review P3R08)
const DOSSIER_KEEP = ['club_at_cutoff', 'contract_end', 'release_clause', 'fee_label', 'fee_sources', 'wage_label', 'wage_sources', 'current_gross_wage_eur_m', 'eu_status', 'pre_cutoff_link_evidence'];

const normName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*:\s*/g, ':').replace(/\s+/g, ' ').trim();

function sanitiseDossier(d) {
  if (!d || typeof d !== 'object') return null;
  const out = {};
  for (const k of DOSSIER_KEEP) if (d[k] !== undefined && d[k] !== '') out[k] = d[k];
  return out;
}

// one packet per option: facts the AI may read, the (already cutoff-filtered) evidence, and the ids it may cite
function buildPacket(o) {
  const evidence = (o.evidence || []).map((e) => ({ id: e.id, date: e.date, source: e.author, claim: e.claim }));
  return {
    player: o.player, position: o.position,
    facts: { player: o.player, position: o.position, age_1Jul2026: o.age, fee_range_eur_m: [o.fee_low, o.fee_high], rm_wage_range_eur_m: [o.rm_wage_low, o.rm_wage_high],
      contract_case: o.sell_case, eu_status: o.eu_status, data_source: o.source_type, dossier: sanitiseDossier(o.dossier) },
    evidence, ids: evidence.map((e) => String(e.id)),
  };
}

function toValue(s, raw) {
  let v = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.value : raw;
  if (typeof v === 'string') { const t = v.trim().toLowerCase(); v = t === 'yes' ? 1 : t === 'no' ? 0 : /^[0-2]$/.test(t) ? Number(t) : null; }
  if (typeof v === 'boolean') v = v ? 1 : 0;
  if (!(v === 0 || v === 1 || v === 2)) return { v: null, warn: null };
  if (v === 2 && s !== 'rivals') return { v: 1, warn: s + ': value 2 on a yes/no signal read as yes' };
  return { v, warn: null };
}

// parsed = the model's JSON; req = {player, position, ids}. The requested player always wins over the AI's own "player" field (P3R03).
function validateExtraction(parsed, req) {
  const warnings = [];
  const out = { player: req.player, position: req.position, signals: {}, fact_conflicts: [], injection_flags: [], warnings, parse_error: null };
  if (!parsed || typeof parsed !== 'object' || parsed.parse_error) {
    out.parse_error = parsed && parsed.parse_error ? String(parsed.parse_error) : 'no JSON';
    for (const s of AI_SIGNALS) out.signals[s] = { value: 0, raw: null, status: 'parse_error', sources: [], rejected_sources: [], confidence: '', note: '' };
    warnings.push('AI answer could not be read; all signals unknown');
    return out;
  }
  if (parsed.player && normName(parsed.player) !== normName(req.player)) warnings.push('AI named the player "' + parsed.player + '"; the requested option "' + req.player + '" is used');
  const sig = (parsed.signals && typeof parsed.signals === 'object') ? parsed.signals : {};
  for (const k of Object.keys(sig)) if (!AI_SIGNALS.includes(k)) warnings.push(k + ' is not an AI signal under rules v1.2; ignored');
  const ids = (req.ids || []).map(String);
  for (const s of AI_SIGNALS) {
    const raw = sig[s];
    const { v, warn } = toValue(s, raw);
    if (warn) warnings.push(warn);
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const sources = [].concat(obj.sources === undefined || obj.sources === null ? [] : obj.sources).map(String);
    const valid = sources.filter((x) => ids.includes(x));
    const rejected = sources.filter((x) => !ids.includes(x));
    const confidence = String(obj.confidence || '').toLowerCase();
    let status = 'ok';
    if (v === null) status = 'unknown';
    else if (confidence === 'low') status = 'low_confidence';
    else if ((v === 1 || (s === 'rivals' && v > 0)) && !valid.length) status = 'no_valid_source';
    if (rejected.length && v !== null) warnings.push(s + ': source(s) ' + rejected.join(', ') + ' not in this option\'s evidence packet');
    out.signals[s] = { value: status === 'ok' ? v : 0, raw: v, status, sources: valid, rejected_sources: rejected, confidence, note: String(obj.note || '').slice(0, 300) };
  }
  out.fact_conflicts = (Array.isArray(parsed.fact_conflicts) ? parsed.fact_conflicts : []).map((c) => ({ field: String(c.field || ''), data_value: String(c.data_value || ''), evidence_value: String(c.evidence_value || ''),
    sources: [].concat(c.sources || []).map(String).filter((x) => ids.includes(x)) })).filter((c) => c.field);
  out.injection_flags = (Array.isArray(parsed.injection_flags) ? parsed.injection_flags : []).map(String);
  return out;
}

// differences between AI (mapped) and hand-coded values, numbered D1.. ; fact conflicts numbered C1..
function compareWithFile(validated, options) {
  const diffs = []; const conflicts = []; const perSignal = {};
  for (const s of AI_SIGNALS) perSignal[s] = { compared: 0, equal: 0, unknown: 0 };
  for (const e of validated) {
    const o = options.find((x) => x.player === e.player);
    for (const s of AI_SIGNALS) {
      const a = e.signals[s]; const hand = Number(o[s] || 0);
      perSignal[s].compared++; if (a.value === hand) perSignal[s].equal++; if (a.status !== 'ok') perSignal[s].unknown++;
      if (a.value !== hand) diffs.push({ id: 'D' + (diffs.length + 1), player: e.player, position: e.position, signal: s, ai: a.value, hand, status: a.status, sources: a.sources, confidence: a.confidence, note: a.note });
    }
    for (const c of e.fact_conflicts) conflicts.push(Object.assign({ id: 'C' + (conflicts.length + 1), player: e.player }, c));
  }
  return { diffs, conflicts, perSignal };
}

// approved set from a decision; rejectedIds are D-ids (or "player:signal"), returns matched/unmatched for the record (P3R10)
function approveSet(validated, options, cmp, decision, rejectList, factAcceptList, approver, meta) {
  const rej = new Set(); const unmatched = [];
  for (const r of rejectList || []) {
    const t = normName(r); const d = cmp.diffs.find((x) => normName(x.id) === t || normName(x.player + ':' + x.signal) === t);
    if (d) rej.add(d.id); else unmatched.push(r);
  }
  const acc = new Set(); const unmatchedC = [];
  for (const r of factAcceptList || []) { const t = normName(r); const c = cmp.conflicts.find((x) => normName(x.id) === t); if (c) acc.add(c.id); else unmatchedC.push(r); }
  const signals = {};
  for (const e of validated) {
    const o = options.find((x) => x.player === e.player); signals[e.player] = {};
    for (const s of AI_SIGNALS) {
      const hand = Number(o[s] || 0); const ai = e.signals[s].value; const d = cmp.diffs.find((x) => x.player === e.player && x.signal === s);
      const keepHand = decision === 'keep_hand' || (d && rej.has(d.id));
      signals[e.player][s] = { hand, ai, approved: keepHand ? hand : ai, from: keepHand ? 'hand-coded' : (ai === hand ? 'AI = hand-coded' : 'AI'), diff_id: d ? d.id : null, sources: e.signals[s].sources, status: e.signals[s].status };
    }
  }
  return { version: 'signals_approved_v1', rules: 'model_rules_v1.2_signals.md', decision, approver, at: new Date().toISOString(), meta: meta || {},
    rejected_diffs: [...rej], unmatched_rejects: unmatched, accepted_fact_conflicts: [...acc], unmatched_fact_ids: unmatchedC,
    fact_conflicts: cmp.conflicts, signals };
}

// bundle with signals per mode: 'approved' (main result), 'ai' (pure AI, no human edits), 'hand' (v1.1 reference)
function applySignalSet(bundle, set, mode) {
  const b = JSON.parse(JSON.stringify(bundle));
  if (mode === 'hand' || !set) return b;
  for (const o of b.options) { const p = set.signals[o.player]; if (!p) continue; for (const s of AI_SIGNALS) o[s] = mode === 'ai' ? p[s].ai : p[s].approved; }
  return b;
}

// judge verdict -> chosen index under the 5% rule, with an explicit status (P3R24/P3R25)
function judgeDecision(verdict, top, judgeOn, allowed) {
  if (!judgeOn) return { idx: 0, status: 'skipped', overruled: false };
  if (!verdict || verdict.parse_error) return { idx: 0, status: 'parse_error', overruled: false };
  const ci = verdict.chosen_index;
  if (!Number.isInteger(ci)) return { idx: 0, status: 'missing_or_invalid_index', overruled: false };
  if (allowed(top, ci)) return { idx: ci, status: ci === 0 ? 'ok' : 'ok_within_tolerance', overruled: false };
  return { idx: 0, status: 'overruled', overruled: true };
}

const parseFlag = (v) => !(v === false || v === 'off' || v === 'false' || v === 0);
function parseBudget(v, warnings, label) {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) { if (warnings && String(v) !== '0') warnings.push((label || 'budget') + ' "' + v + '" not understood; default used'); return null; }
  const c = Math.min(300, Math.max(150, n));
  if (c !== n && warnings) warnings.push((label || 'budget') + ' ' + n + 'm is outside 150-300; ' + c + 'm used');
  return c;
}
function matchNames(list, names) {
  const matched = []; const unmatched = [];
  for (const x of list || []) { const n = names.find((y) => normName(y) === normName(x)); if (n) matched.push(n); else unmatched.push(x); }
  return { matched, unmatched };
}

if (typeof module !== 'undefined') module.exports = { AI_SIGNALS, BINARY, normName, sanitiseDossier, buildPacket, validateExtraction, compareWithFile, approveSet, applySignalSet, judgeDecision, parseFlag, parseBudget, matchNames };
