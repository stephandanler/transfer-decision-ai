// Deterministic test of the judge rule as it runs in the generated main workflow node 'Enforce judge rule and output result',
// with forced judge answers. Run: node test_enforce.js
const assert = require('assert'); const vm = require('vm');
const w = require('../n8n/rm_transfer_decision_main.json');
const js = w.nodes.find((n) => n.name === 'Enforce judge rule and output result').parameters.jsCode;
const pick = (p) => ({ player: p, position: 'CB', F: 1, dQ: 1, EV: 1 });
const top = [{ EV: 10, picks: [pick('A')] }, { EV: 9.6, picks: [pick('B')] }, { EV: 9.0, picks: [pick('C')] }];
function run(judgeText, noJudge = false) {
  const nodes = {
    'Apply approval and build memo request': [{ modelOut: { top_portfolios: top, need: {}, scenario: {} }, approval: {}, basis: 'b', applied: {}, filtered_out: [] }],
    'Run model with approved signals': [{ run_id: 'x', no_judge: noJudge, signals_mode: 'hand', decision: { version: 't' }, warnings: [] }],
    'Build judge request': [{ memo: 'm' }],
  };
  const ctx = { $json: { content: [{ type: 'text', text: judgeText }] }, $: (n) => { if (!nodes[n]) throw new Error('not executed'); return { first: () => ({ json: nodes[n][0] }), all: () => nodes[n].map((j) => ({ json: j })) }; } };
  return vm.runInNewContext('(function(){' + js + '\n})()', ctx)[0].json;
}
let n = 0; const t = (name, fn) => { fn(); console.log('ok', ++n, name); };
t('index 1 within 5% is accepted and announced', () => { const r = run('{"chosen_index":1,"reason":"x"}'); assert.strictEqual(r.judge_rule_overruled, false); assert.strictEqual(r.recommendation.EV, 9.6); assert(r.memo.startsWith('JUDGE CHANGE')); });
t('index 2 more than 5% below is overruled to 0', () => { const r = run('{"chosen_index":2}'); assert.strictEqual(r.judge_rule_overruled, true); assert.strictEqual(r.recommendation.EV, 10); });
t('index 5 (does not exist) is overruled', () => { assert.strictEqual(run('{"chosen_index":5}').judge_rule_overruled, true); });
t('unparseable judge answer falls back to the model ranking with status parse_error', () => { const r = run('no json here'); assert.strictEqual(r.recommendation.EV, 10); assert.strictEqual(r.judge_status, 'parse_error'); });
t('judge switched off (config B) keeps rank 1', () => { const r = run('', true); assert.strictEqual(r.judge.skipped, true); assert.strictEqual(r.recommendation.EV, 10); assert.strictEqual(r.judge_status, 'skipped'); });
t('string index "1" is not accepted as 1', () => { assert.strictEqual(run('{"chosen_index":"1"}').recommendation.EV, 10); });
console.log('all', n, 'enforce tests passed');
