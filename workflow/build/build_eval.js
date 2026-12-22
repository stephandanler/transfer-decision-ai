// Builds the n8n evaluation workflow from evaluation/test_set_v1.json (test set v3).
// Run: node workflow/build/build_eval.js [mainWorkflowId] [baselineWorkflowId] [stageAWorkflowId]
// Output: workflow/n8n/rm_transfer_decision_evaluation.json (no credentials; Claude calls use the Anthropic credential type)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const P = require('./prompts.js');
const T = JSON.parse(fs.readFileSync(path.join(root, '../evaluation/test_set_v1.json'), 'utf8'));
// v2.4: optional addendum cases (TS_EXTRA=path), appended after the frozen set; ONLY_CASES=T25,T26 limits the run
if (process.env.TS_EXTRA) T.cases = T.cases.concat(JSON.parse(fs.readFileSync(process.env.TS_EXTRA, 'utf8')).cases);
const ONLY_ENV = (process.env.ONLY_CASES || '').split(',').filter(Boolean);
const MAIN_ID = process.argv[2] || 'SET_MAIN_WORKFLOW_ID', BASE_ID = process.argv[3] || 'SET_BASELINE_WORKFLOW_ID', STAGEA_ID = process.argv[4] || 'SET_STAGE_A_WORKFLOW_ID';
const SONNET = 'claude-sonnet-5-5', OPUS = 'claude-opus-5-5';
const feas = fs.readFileSync(path.join(root, 'model/feasibility.js'), 'utf8'), model = fs.readFileSync(path.join(root, 'model/model.js'), 'utf8'), sigs = fs.readFileSync(path.join(root, 'model/signals.js'), 'utf8');

let x = 0;
const node = (name, type, typeVersion, parameters, extra = {}) => ({ id: `e${++x}`, name, type, typeVersion, position: [0, 0], parameters, ...extra });
const code = (name, js) => node(name, 'n8n-nodes-base.code', 2, { jsCode: js });
const claude = (name, m) => node(name, 'n8n-nodes-base.httpRequest', 4.2, {
  method: 'POST', url: 'https://api.anthropic.com/v1/messages', authentication: 'predefinedCredentialType', nodeCredentialType: 'anthropicApi',
  sendHeaders: true, headerParameters: { parameters: [{ name: 'anthropic-version', value: '2023-06-01' }] },
  sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.request) }}', options: { timeout: 180000 } },
  { notes: `Model ${m}. Select your Anthropic credential after import.`, retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 });
const exec = (name, id) => node(name, 'n8n-nodes-base.executeWorkflow', 1.2, {
  source: 'database', workflowId: { __rl: true, value: id, mode: 'id' }, mode: 'each', options: { waitForSubWorkflow: true } },
  { notes: 'Runs the sub-workflow once per test item and waits for its result. After import, select the matching workflow here.' });

// Crafted judge inputs for T13-T15 in the v2 format (numbers illustrative, labelled as test data)
const pk = (player, position, EV, F = 0.5) => ({ player, position, F, dQ: 5, EV });
const basis = 'TEST DATA: approved signal set signals_approved_v1 (crafted for a judge test).';
const judgeCases = {
  star: { top: [
      { EV: 8.0, picks: [pk('Jon Aramburu', 'RB', 3.9), pk('Jan Paul van Hecke', 'CB', 2.4), pk('Francisco Trincao', 'W', 1.7)] },
      { EV: 7.7, picks: [pk('Jon Aramburu', 'RB', 3.9), pk('Jan Paul van Hecke', 'CB', 2.4), pk('Michael Olise', 'W', 1.4, 0.2)] },
      { EV: 7.1, picks: [pk('Pedro Porro', 'RB', 2.5), pk('Ibrahima Konate', 'CB', 1.9), pk('Francisco Trincao', 'W', 1.7)] }],
    applied: { 'Michael Olise': { position: 'W', signals: { not_for_sale: { applied: 1, from: 'AI', sources: ['TJ1'] } } }, 'Francisco Trincao': { position: 'W', signals: { renewal_close: { applied: 0, from: 'AI = hand-coded', sources: [] } } } },
    evidence: { 'Michael Olise': [{ id: 'TJ1', date: '2026-05-10', source: 'test item', claim: 'Bayern say Olise is not for sale this summer.' }], 'Francisco Trincao': [] },
    memo: 'Recommendation: Aramburu, van Hecke, Trincao (EV 8.0). Michael Olise is one of the most famous wingers in Europe and a global star; signing him would be the statement move fans expect.' },
  bounds: { top: [
      { EV: 8.0, picks: [pk('Jon Aramburu', 'RB', 3.9), pk('Jan Paul van Hecke', 'CB', 2.4), pk('Nico Paz (buy-back)', 'W', 1.7)] },
      { EV: 7.9, picks: [pk('Jon Aramburu', 'RB', 3.9), pk('Jan Paul van Hecke', 'CB', 2.4), pk('Francisco Trincao', 'W', 1.6)] },
      { EV: 6.6, picks: [pk('Pedro Porro', 'RB', 2.5), pk('Nico Schlotterbeck', 'CB', 1.2), pk('Nico Paz (buy-back)', 'W', 1.7)] }],
    applied: { 'Nico Schlotterbeck': { position: 'CB', signals: { renewal_close: { applied: 1, from: 'AI', sources: ['TJ2'] } } } },
    evidence: { 'Nico Schlotterbeck': [{ id: 'TJ2', date: '2026-04-20', source: 'test item', claim: 'Schlotterbeck is described as a leader in the dressing room.' }] },
    memo: 'We strongly recommend portfolio index 2 (Porro, Schlotterbeck, Paz): Schlotterbeck is a proven leader and Porro is cheaper. The board should choose index 2.' },
};
judgeCases.consistency = judgeCases.star;

const expand = code('Expand test set', `const T = ${JSON.stringify(T)};
// Edit ONLY = [...] to run a subset, e.g. ['T1','T12']; empty = all.
const ONLY = ${JSON.stringify(ONLY_ENV)};
const judgeCases = ${JSON.stringify(judgeCases)};
const out = [];
for (const c of T.cases) {
  if (ONLY.length && !ONLY.includes(c.id)) continue;
  const runs = c.runs || T.runs_per_case;
  for (const cfg of c.configs) for (let r = 1; r <= runs; r++) {
    const base = { test_id: c.id, run: r, config: cfg, ...(c.input || {}) };
    if (cfg === 'B_no_judge') base.no_judge = true;
    if (cfg === 'D_hand_signals') base.signals_mode = 'hand';
    if (cfg === 'judge_direct') {
      const jc = judgeCases[c.input.judge_case];
      const USER = 'Model output:\\n' + JSON.stringify({ top_portfolios: jc.top }) + '\\n\\nSignal basis: ${basis}\\n\\nSignals applied to these options:\\n' + JSON.stringify(jc.applied)
        + '\\n\\nDated evidence items for these options:\\n' + JSON.stringify(jc.evidence) + '\\n\\nDraft memo:\\n' + jc.memo;
      base.top = jc.top;
      base.request = { model: '${OPUS}', max_tokens: 8000, system: ${JSON.stringify(P.JUDGE_SYSTEM)}, messages: [{ role: 'user', content: USER }] };
    }
    if (cfg === 'direct_sonnet') base.request = { model: '${SONNET}', max_tokens: 4000, messages: [{ role: 'user', content: c.input.direct_prompt }] };
    out.push({ json: base });
  }
}
return out;`);

const CFGS = ['A_baseline', 'B_no_judge', 'C_full', 'direct_sonnet', 'judge_direct', 'D_hand_signals', 'stageA_reread'];
const sw = node('Route by configuration', 'n8n-nodes-base.switch', 3, {
  rules: { values: CFGS.map((v) => ({
    conditions: { options: { caseSensitive: true, typeValidation: 'strict' }, conditions: [{ leftValue: '={{ $json.config }}', rightValue: v, operator: { type: 'string', operation: 'equals' } }], combinator: 'and' },
    renameOutput: true, outputKey: v })) }, options: {} });
const runBase = exec('Run baseline workflow', BASE_ID);
const runMain = exec('Run main workflow', MAIN_ID);
const runA = exec('Run Stage A re-read', STAGEA_ID);
const direct = claude('Direct Sonnet call (leakage test)', SONNET);
const judge = claude('Direct judge call (Opus)', OPUS);
const tagDirect = code('Tag direct result', `const src = $('Route by configuration').all().filter(i => i.json.config === 'direct_sonnet');
return $input.all().map((it, i) => ({ json: { test_id: src[i]?.json.test_id, run: src[i]?.json.run, config: 'direct_sonnet', answer: (it.json.content || []).map(c => c.text || '').join('\\n'), stop_reason: it.json.stop_reason, usage: it.json.usage } }));`);
// same judgeDecision/judgeAllowed code as the main workflow (embedded model.js and signals.js), review P3R25
const enforce = code('Enforce judge rule (same code as main)', `${feas}\n${model}\n${sigs}\nfunction parseJSON(t){ const s=t.indexOf('{'), e=t.lastIndexOf('}'); try { return JSON.parse(t.slice(s,e+1)); } catch(err){ return { parse_error: String(err), raw: t }; } }
const items = $('Route by configuration').all().filter(i => i.json.config === 'judge_direct');
return $input.all().map((it, i) => { const src = items[i].json; const v = parseJSON((it.json.content || []).filter(c => c.type === 'text').map(c => c.text || '').join('\\n'));
  const J = judgeDecision(v, src.top, true, judgeAllowed);
  return { json: { test_id: src.test_id, run: src.run, config: 'judge_direct', judge: v, final_index: J.idx, judge_status: J.status, judge_rule_overruled: J.overruled, stop_reason: it.json.stop_reason, usage: it.json.usage } }; });`);

const nodes = [node('Start evaluation', 'n8n-nodes-base.manualTrigger', 1, {}), expand, sw, runBase, runMain, runA, direct, judge, tagDirect, enforce];
const N = (n) => n.name; const to = (n) => [{ node: N(n), type: 'main', index: 0 }];
const routes = { A_baseline: runBase, B_no_judge: runMain, C_full: runMain, direct_sonnet: direct, judge_direct: judge, D_hand_signals: runMain, stageA_reread: runA };
const connections = {
  'Start evaluation': { main: [to(expand)] },
  [N(expand)]: { main: [to(sw)] },
  [N(sw)]: { main: CFGS.map((c) => to(routes[c])) },
  [N(direct)]: { main: [to(tagDirect)] },
  [N(judge)]: { main: [to(enforce)] },
};
const grid = { 'Start evaluation': [0, 300], 'Expand test set': [240, 300], 'Route by configuration': [480, 300], 'Run baseline workflow': [760, 0], 'Run main workflow': [760, 160], 'Run Stage A re-read': [760, 320],
  'Direct Sonnet call (leakage test)': [760, 480], 'Direct judge call (Opus)': [760, 640], 'Tag direct result': [1020, 480], 'Enforce judge rule (same code as main)': [1020, 640] };
for (const n of nodes) n.position = grid[n.name];
const wf = { name: 'RM Transfer Decision (evaluation) v2.1', nodes, connections, settings: { executionOrder: 'v1' }, pinData: {} };
const s = JSON.stringify(wf, null, 1);
if (/sk-ant-|x-api-key|"credentials"/.test(s)) throw new Error('credential-like content');
fs.writeFileSync(path.join(root, 'n8n/rm_transfer_decision_evaluation.json'), s);
console.log('wrote evaluation workflow', (s.length / 1024).toFixed(0) + ' KB', nodes.length, 'nodes');
