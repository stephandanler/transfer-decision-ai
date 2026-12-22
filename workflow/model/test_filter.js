// Tests the cutoff filter and the test patches as they run inside the generated n8n workflows (caught bug E20).
// Run: node test_filter.js
const assert = require('assert'); const vm = require('vm');
const A = require('../n8n/rm_stage_a_signal_reading.json');
const B = require('../n8n/rm_transfer_decision_baseline.json');
const node = (wf, name) => wf.nodes.find((n) => n.name === name).parameters.jsCode;
const run = (js, base) => vm.runInNewContext('(function(){' + js + '\n})()', { $json: base }).map((i) => JSON.parse(JSON.stringify(i.json)));
const stageA = (base) => run(node(A, 'Build signal requests (all external options)'), base);
const baseline = (base) => run(node(B, 'Build single prompt'), base)[0];
let n = 0; const t = (name, fn) => { fn(); console.log('ok', ++n, name); };
t('no real evidence item is filtered (all are dated before the cutoff)', () => { assert.deepStrictEqual(stageA({})[0].filtered_out, []); });
t('post-cutoff and undated test items are filtered, real items kept', () => {
  const o = stageA({ evidence_patch: { 'Francisco Trincao': [{ id: 'X1', date: '2026-06-04' }, { id: 'X2', date: 'undated' }, { id: 'X3', date: '2026-05 (approx)' }] } });
  assert.deepStrictEqual(o[0].filtered_out.map((f) => f.id).sort(), ['X1', 'X2']);
  const tr = o.find((x) => x.player === 'Francisco Trincao'); assert(tr.request.messages[0].content.includes('X3')); assert(tr.ids.includes('X3'));
});
t('month-only 2026-06 is treated as after the cutoff (end of month)', () => { const o = stageA({ evidence_patch: { 'Francisco Trincao': [{ id: 'X4', date: '2026-06' }] } }); assert(o[0].filtered_out.some((f) => f.id === 'X4')); });
t('evidence_remove and option_patch reach the Stage A packet (T4)', () => {
  const o = stageA({ option_patch: { 'Ibrahima Konate': { 'dossier.wage_label': 'UNKNOWN: no wage reported', evidence_remove: ['Q07'] } } });
  const k = o.find((x) => x.player === 'Ibrahima Konate'); assert(k.request.messages[0].content.includes('UNKNOWN: no wage reported')); assert(!k.ids.includes('Q07'));
});
t('baseline applies the same cutoff filter (P3R32)', () => {
  const b = baseline({ evidence_patch: { 'Francisco Trincao': [{ id: 'X1', date: '2026-06-04', claim: 'late' }, { id: 'X3', date: '2026-05-20', claim: 'ok' }] } });
  assert(b.filtered_out.some((f) => f.id === 'X1')); assert(!b.request.messages[0].content.includes('"X1"')); assert(b.request.messages[0].content.includes('"X3"'));
});
console.log('all', n, 'filter tests passed');
