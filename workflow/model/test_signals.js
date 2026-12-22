// Tests for signals.js (rules v1.2) and the review findings P3R02, P3R03, P3R07, P3R09, P3R10, P3R24-P3R28.
// Run: node test_signals.js
const assert = require('assert');
const S = require('./signals.js');
const M = require('./model.js');
const bundle = require('../data/workflow_input_cutoff_2026-06-01_v1.1.json');
let n = 0; const t = (name, fn) => { fn(); console.log('ok', ++n, name); };
const req = { player: 'Ibrahima Konate', position: 'CB', ids: ['Q41', 'Q42'] };
const sig = (v, sources, confidence = 'high') => ({ value: v, sources, confidence, note: 'n' });

t('yes with a packet id is applied', () => { const v = S.validateExtraction({ signals: { renewal_close: sig(1, ['Q41']) } }, req); assert.strictEqual(v.signals.renewal_close.value, 1); assert.strictEqual(v.signals.renewal_close.status, 'ok'); });
t('yes citing "dossier", an invented id or another player\'s id counts as unknown (P3R02)', () => {
  for (const src of [['dossier'], ['Q99'], ['Q34'], ['TEST-T12']]) { const v = S.validateExtraction({ signals: { keen_stay: sig(1, src) } }, req); assert.strictEqual(v.signals.keen_stay.value, 0); assert.strictEqual(v.signals.keen_stay.status, 'no_valid_source'); assert(v.warnings.length); }
});
t('low confidence counts as unknown (rules v1.2, P3R09)', () => { const v = S.validateExtraction({ signals: { open_to_sale: sig(1, ['Q41'], 'low') } }, req); assert.strictEqual(v.signals.open_to_sale.value, 0); assert.strictEqual(v.signals.open_to_sale.status, 'low_confidence'); });
t('unknown maps to 0 (rules v1.2)', () => { const v = S.validateExtraction({ signals: { keen_rm: sig('unknown', []) } }, req); assert.strictEqual(v.signals.keen_rm.value, 0); assert.strictEqual(v.signals.keen_rm.status, 'unknown'); });
t('a no (0) needs no source', () => { const v = S.validateExtraction({ signals: { not_for_sale: sig(0, []) } }, req); assert.strictEqual(v.signals.not_for_sale.status, 'ok'); });
t('the AI cannot rename the option; accents do not crash (P3R03)', () => {
  const v = S.validateExtraction({ player: 'Jan Paul van Hecke', signals: { renewal_close: sig(1, ['Q41']) } }, req); assert.strictEqual(v.player, 'Ibrahima Konate'); assert(v.warnings.some((w) => w.includes('van Hecke')));
  const a = S.validateExtraction({ player: 'Ibrahima Konaté', signals: {} }, req); assert.strictEqual(a.player, 'Ibrahima Konate'); assert(!a.warnings.some((w) => w.includes('AI named')));
});
t('no_ucl_next set by the AI is ignored (structural under rules v1.2, P3R04)', () => { const v = S.validateExtraction({ signals: { no_ucl_next: sig(1, ['Q41']) } }, req); assert(!('no_ucl_next' in v.signals)); assert(v.warnings.some((w) => w.includes('no_ucl_next'))); });
t('string sources, bare values and yes/no strings are normalised (P3R07)', () => {
  const v = S.validateExtraction({ signals: { renewal_close: { value: 'yes', sources: 'Q41', confidence: 'medium' }, keen_rm: 1 } }, req);
  assert.strictEqual(v.signals.renewal_close.value, 1); assert.strictEqual(v.signals.keen_rm.status, 'no_valid_source');
});
t('value 2 on a yes/no signal reads as yes with a warning; rivals keeps 2 (P3R28)', () => {
  const v = S.validateExtraction({ signals: { keen_stay: sig(2, ['Q42']), rivals: sig(2, ['Q41']) } }, req); assert.strictEqual(v.signals.keen_stay.value, 1); assert.strictEqual(v.signals.rivals.value, 2); assert(v.warnings.some((w) => w.includes('value 2')));
});
t('rivals above 0 needs a packet id', () => { const v = S.validateExtraction({ signals: { rivals: sig(2, []) } }, req); assert.strictEqual(v.signals.rivals.value, 0); });
t('unreadable answer gives all unknown with a parse error, never a crash', () => { const v = S.validateExtraction({ parse_error: 'x' }, req); assert(v.parse_error); assert(S.AI_SIGNALS.every((s) => v.signals[s].value === 0)); });
t('fact conflicts keep only packet sources', () => { const v = S.validateExtraction({ signals: {}, fact_conflicts: [{ field: 'club', data_value: 'A', evidence_value: 'B', sources: ['Q41', 'Q99'] }] }, req); assert.deepStrictEqual(v.fact_conflicts[0].sources, ['Q41']); });
t('packet drops analyst summaries from the dossier (P3R08)', () => {
  const o = bundle.options.find((x) => x.player === 'Diogo Dalot'); const p = S.buildPacket(o);
  assert(!('key_risk' in p.facts.dossier)); assert(!('label' in p.facts.dossier)); assert.deepStrictEqual(p.ids, (o.evidence || []).map((e) => e.id));
});
const opts = JSON.parse(JSON.stringify(bundle.options.filter((o) => o.sell_case !== 'internal')));
const val = opts.map((o) => S.validateExtraction({ signals: o.player === 'Ibrahima Konate' ? { renewal_close: sig(1, ['Q41']), keen_stay: sig(1, ['Q42']) } : {} }, Object.assign(S.buildPacket(o), {})));
const cmp = S.compareWithFile(val, opts);
t('differences are numbered and include file flags the AI did not confirm', () => { assert(cmp.diffs.every((d, i) => d.id === 'D' + (i + 1))); assert(cmp.diffs.some((d) => d.player === 'Ibrahima Konate' && d.signal === 'renewal_close' && d.ai === 1)); });
t('reject by D-id or by player:signal with odd spacing, case and accents; typos listed as unmatched (P3R10)', () => {
  const d = cmp.diffs.find((x) => x.player === 'Ibrahima Konate' && x.signal === 'renewal_close');
  const set = S.approveSet(val, opts, cmp, 'accept', ['ibrahima konaté : renewal_close', 'Konate:renewl_close'], [], 'test');
  assert(set.rejected_diffs.includes(d.id)); assert.deepStrictEqual(set.unmatched_rejects, ['Konate:renewl_close']);
  assert.strictEqual(set.signals['Ibrahima Konate'].renewal_close.approved, 0); assert.strictEqual(set.signals['Ibrahima Konate'].keen_stay.approved, 1);
  const byId = S.approveSet(val, opts, cmp, 'accept', [d.id.toLowerCase()], [], 'test'); assert(byId.rejected_diffs.includes(d.id));
});
t('approved, pure-AI and hand-coded bundles differ only where they should, and change EV', () => {
  const set = S.approveSet(val, opts, cmp, 'accept', [], [], 'test');
  const ai = S.applySignalSet(bundle, set, 'ai'); const hand = S.applySignalSet(bundle, set, 'hand');
  const k = (b) => b.options.find((o) => o.player === 'Ibrahima Konate');
  assert.strictEqual(k(ai).renewal_close, 1); assert.strictEqual(Number(k(hand).renewal_close), Number(bundle.options.find((o) => o.player === 'Ibrahima Konate').renewal_close || 0));
  const ev = (b) => M.runModel(b, { budget: 225 }).byPos.CB.find((o) => o.player === 'Ibrahima Konate').EV;
  assert(ev(ai) < ev(hand));
});
const top = [{ EV: 4.7 }, { EV: 4.6 }, { EV: 4.0 }];
const allowed = (tp, i) => M.judgeAllowed(tp, i);
t('judge: in-tolerance index kept, out-of-tolerance overruled', () => { assert.strictEqual(S.judgeDecision({ chosen_index: 1 }, top, true, allowed).idx, 1); const r = S.judgeDecision({ chosen_index: 2 }, top, true, allowed); assert.strictEqual(r.idx, 0); assert.strictEqual(r.status, 'overruled'); });
t('judge: parse error, missing, boolean, string or fractional index give 0 with an explicit status (P3R24)', () => {
  assert.strictEqual(S.judgeDecision({ parse_error: 'x' }, top, true, allowed).status, 'parse_error');
  for (const ci of [undefined, true, '1', 1.5, -1]) { const r = S.judgeDecision({ chosen_index: ci }, top, true, allowed); assert.strictEqual(r.idx, 0); assert.notStrictEqual(r.status, 'ok_within_tolerance'); }
  assert.strictEqual(S.judgeDecision({}, top, false, allowed).status, 'skipped');
});
t('judge rule with zero or negative best EV uses the model.js rule (P3R25)', () => { const tp = [{ EV: -1 }, { EV: -1.02 }]; assert.strictEqual(S.judgeDecision({ chosen_index: 1 }, tp, true, allowed).status, 'overruled'); });
t('flags: false, "off", "false" mean off (P3R26)', () => { assert.strictEqual(S.parseFlag(false), false); assert.strictEqual(S.parseFlag('off'), false); assert.strictEqual(S.parseFlag(undefined), true); assert.strictEqual(S.parseFlag('on'), true); });
t('budget: "180m" parses, clamping warns, empty or 0 means not given (P3R27, E21)', () => {
  const w = []; assert.strictEqual(S.parseBudget('180m', w), 180); assert.strictEqual(S.parseBudget(400, w), 300); assert(w.some((x) => x.includes('outside')));
  assert.strictEqual(S.parseBudget(0, w), null); assert.strictEqual(S.parseBudget('', w), null); const w2 = []; assert.strictEqual(S.parseBudget('lots', w2), null); assert(w2.length);
});
t('option names match with accents and case; unknown names reported', () => { const r = S.matchNames(['jakub kiwior', 'Gvardiol!'], bundle.options.map((o) => o.player)); assert.deepStrictEqual(r.matched, ['Jakub Kiwior']); assert.deepStrictEqual(r.unmatched, ['Gvardiol!']); });
console.log('all', n, 'signal tests passed');
