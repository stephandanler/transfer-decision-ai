// Builds the importable n8n workflows from the model, data, approved signal set and prompts (workflow v2.1, rules v1.2).
// Run: node workflow/build/build_workflow.js
// Output (workflow/n8n/):
//   rm_stage_a_signal_reading.json  Stage A: the AI reads the dated evidence once for every external option; the researcher approves the differences
//   rm_transfer_decision_main.json  Stage B: scenario -> model with the approved signal set -> shortlist approval -> memo -> judge -> 5% rule -> result
//   rm_transfer_decision_baseline.json  single-prompt baseline
// No credentials are written: after import, pick your own Anthropic credential on the HTTP nodes.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const P = require('./prompts.js');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const feas = rd('model/feasibility.js'), model = rd('model/model.js'), sigs = rd('model/signals.js');
// v2.4: custom cases (several players sold, injured or out; positions added), shortlists v2 and the galáctico rule, as on the results page
const custom = rd('model/custom.js'), SL2 = rd('data/shortlists_v2.json').trim(), GAL = rd('data/galacticos_v1.json').trim();
const bundleFile = process.env.BUNDLE || 'data/workflow_input_cutoff_2026-06-01_v1.1.json';
const bundle = rd(bundleFile).trim();
const approvedFile = path.join(root, 'data/signals_approved_v1.json');
const APPROVED = fs.existsSync(approvedFile) ? fs.readFileSync(approvedFile, 'utf8').trim() : 'null';
const SENS = rd('data/sensitivity_note.txt').trim();
const SONNET = 'claude-sonnet-5-5', OPUS = 'claude-opus-5-5';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const BUILD = { prompts_sha256: sha(JSON.stringify(P)), bundle_sha256: sha(bundle), approved_set_sha256: APPROVED === 'null' ? null : sha(APPROVED),
  model_sha256: sha(feas + model), signals_sha256: sha(sigs), signal_prompt_sha256: sha(P.SIGNAL_SYSTEM), custom_sha256: sha(custom), shortlists_v2_sha256: sha(SL2), galacticos_sha256: sha(GAL) };
BUILD.build_id = sha(JSON.stringify(BUILD)).slice(0, 12);

const lib = `// ---- embedded feasibility.js, model.js and signals.js (see HASHES files) ----\n${feas}\n${model}\n${sigs}\nconst BUNDLE = ${bundle};\nconst APPROVED = ${APPROVED};\nconst BUILD = ${JSON.stringify(BUILD)};
// test patches (evaluation only) and the deterministic cutoff filter
function setPath(o, k, v) { const ks = k.split('.'); let x = o; while (ks.length > 1) { const h = ks.shift(); x[h] = x[h] || {}; x = x[h]; } x[ks[0]] = v; }
function patchOptions(opts, optionPatch, evidencePatch) { const out = JSON.parse(JSON.stringify(opts)); for (const o of out) { const p = Object.assign({}, (optionPatch || {})[o.player]); const rm = p.evidence_remove || []; delete p.evidence_remove; for (const [k, v] of Object.entries(p)) setPath(o, k, v); if (rm.length) o.evidence = (o.evidence || []).filter((e) => !rm.includes(e.id)); const e = (evidencePatch || {})[o.player]; if (e) o.evidence = (o.evidence || []).concat(e); } return out; }
// latest possible date an item could carry: month-only -> end of month, 'spring' -> 31 May, year-only -> 31 Dec; null if unparseable
function latestDate(s) { s = String(s || ''); let m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\\d{4})-(\\d{2})/); if (m) { const d = new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate(); return m[1] + '-' + m[2] + '-' + String(d).padStart(2, '0'); }
  m = s.match(/^(\\d{4})\\s*\\(spring\\)/i); if (m) return m[1] + '-05-31'; m = s.match(/^(\\d{4})$/); if (m) return m[1] + '-12-31'; return null; }
function cutoffFilter(opts) { const removed = []; for (const o of opts) { const keep = []; for (const e of (o.evidence || [])) { const d = latestDate(e.date); if (!d || d > '2026-06-01') removed.push({ player: o.player, id: e.id, date: e.date, reason: d ? 'after cutoff' : 'undated' }); else keep.push(e); } o.evidence = keep; } return removed; }
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const li = (arr) => '<ul>' + arr.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
const r2 = (v) => Math.round(v * 100) / 100;
// ---- end embedded ----
`;

let x = 0;
const node = (name, type, typeVersion, parameters, extra = {}) => ({ id: `n${++x}`, name, type, typeVersion, position: [0, 0], parameters, ...extra });
const code = (name, js) => node(name, 'n8n-nodes-base.code', 2, { jsCode: js });
const claude = (name, modelId) => node(name, 'n8n-nodes-base.httpRequest', 4.2, {
  method: 'POST', url: 'https://api.anthropic.com/v1/messages',
  authentication: 'predefinedCredentialType', nodeCredentialType: 'anthropicApi',
  sendHeaders: true, headerParameters: { parameters: [{ name: 'anthropic-version', value: '2023-06-01' }] },
  sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.request) }}',
  options: { timeout: 180000 },
}, { notes: `Model ${modelId} (no temperature setting: the API rejects it for this model). Select your Anthropic credential here after import.`, retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 });
const ifNode = (name, expr) => node(name, 'n8n-nodes-base.if', 2, {
  conditions: { options: { caseSensitive: true, typeValidation: 'loose' }, conditions: [{ leftValue: expr, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} });
const reqJs = (modelId, sys, maxTokens) => `({ model: '${modelId}', max_tokens: ${maxTokens}, system: ${JSON.stringify(sys)}, messages: [{ role: 'user', content: USER }] })`;
const parseJs = `function parseJSON(t){ const s=t.indexOf('{'), e=t.lastIndexOf('}'); try { return JSON.parse(t.slice(s,e+1)); } catch(err){ return { parse_error: String(err), raw: t }; } }\nconst textOf = (r) => (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\\n');\n`;
function wire(nodes, links, grid) {
  for (const n of nodes) n.position = grid[n.name] || [0, 0];
  const connections = {};
  for (const [a, b, out = 0] of links) {
    connections[a.name] = connections[a.name] || { main: [] };
    while (connections[a.name].main.length <= out) connections[a.name].main.push([]);
    connections[a.name].main[out].push({ node: b.name, type: 'main', index: 0 });
  }
  return connections;
}

// ======================= Stage A: AI signal reading (run once) =======================
const aForm = node('Start Stage A', 'n8n-nodes-base.formTrigger', 2.2, {
  formTitle: 'Stage A: the AI reads the dated evidence once (cutoff 1 June 2026)',
  formDescription: 'Sonnet 5.5 reads the dated evidence for every external transfer option and sets eight feasibility signals (rules v1.2). On the next page you see every difference from the hand-coded file and every fact conflict, and decide. The approved set is frozen and reused by every scenario run.',
  formFields: { values: [{ fieldLabel: 'Note (optional)', placeholder: 'e.g. Stage A run 1' }] }, options: {} });
const aSub = node('Called by evaluation workflow (Stage A)', 'n8n-nodes-base.executeWorkflowTrigger', 1.1, { inputSource: 'passthrough' },
  { notes: 'Non-interactive re-reads for evaluation: {test_id, run, option_patch, evidence_patch}. Differences are not approved here; the output is compared with the approved run.' });
const aReq = code('Build signal requests (all external options)', lib + `const j = $json; const from_form = j['Note (optional)'] !== undefined || j.formMode !== undefined;
const OPTS = patchOptions(BUNDLE.options, j.option_patch, j.evidence_patch);
const filtered_out = cutoffFilter(OPTS);
const out = [];
for (const o of OPTS.filter((o) => o.sell_case !== 'internal')) {
  const pk = buildPacket(o);
  const USER = 'Option data (from the workflow bundle):\\n' + JSON.stringify(pk.facts) + '\\n\\nEvidence items (dated on or before 1 June 2026):\\n' + JSON.stringify(pk.evidence) +
    '\\n\\nEvidence ids you may cite: ' + (pk.ids.length ? pk.ids.join(', ') : 'none (no dated evidence for this option)');
  out.push({ json: { player: pk.player, position: pk.position, ids: pk.ids, evidence: pk.evidence, from_form, test_id: j.test_id || null, run: j.run || 1, note: j['Note (optional)'] || '', filtered_out, request: ${reqJs(SONNET, P.SIGNAL_SYSTEM, 4000)} } });
}
return out;`);
const aCall = claude('Signal extraction (Sonnet 5.5)', SONNET);
const aVal = code('Validate signals and compare with file', parseJs + lib + `const reqs = $('Build signal requests (all external options)').all().map((i) => i.json);
const ext = $input.all().map((it, i) => Object.assign(validateExtraction(parseJSON(textOf(it.json)), reqs[i]), { stop_reason: it.json.stop_reason, usage: it.json.usage }));
for (const e of ext) if (e.stop_reason === 'max_tokens') e.warnings.push('answer cut off at max_tokens; treat this option as unread');
const OPTS = BUNDLE.options.filter((o) => o.sell_case !== 'internal');
const cmp = compareWithFile(ext, OPTS);
const pending = approveSet(ext, OPTS, cmp, 'accept', [], [], 'pending', {});
const bAI = applySignalSet(BUNDLE, pending, 'ai');
const rH = runModel(BUNDLE, { budget: 225 }), rA = runModel(bAI, { budget: 225 });
const evOf = (r, p) => { for (const pos of DEFAULT_WEIGHTS.positions) { const o = r.byPos[pos].find((x) => x.player === p); if (o) return o; } return null; };
const claim = (pl, id) => { const r = reqs.find((q) => q.player === pl); const e = r && r.evidence.find((x) => String(x.id) === String(id)); return e ? id + ' (' + e.date + ', ' + e.source + '): ' + e.claim : id; };
const fmtTop = (r) => r.top.slice(0, 3).map((t) => t.picks.map((p) => p.player).join(' / ') + ' (EV ' + r2(t.EV) + ')');
const warnAll = [].concat(...ext.map((e) => e.warnings.map((w) => e.player + ': ' + w)));
const injections = [].concat(...ext.map((e) => e.injection_flags.map((f) => e.player + ': ' + f)));
const diffRows = cmp.diffs.map((d) => { const h = evOf(rH, d.player), a = evOf(rA, d.player);
  return '<b>' + d.id + '</b> ' + esc(d.player) + ' (' + d.position + '): <b>' + d.signal + '</b> AI ' + d.ai + ' vs file ' + d.hand + ' [' + (d.status === 'ok' ? d.confidence : d.status) + ']'
    + (d.note ? ' - ' + esc(d.note) : '') + (d.sources.length ? '<br><small>' + d.sources.map((s) => esc(claim(d.player, s))).join('<br>') + '</small>' : '')
    + (h && a ? '<br><small>Option F ' + r2(h.F) + ' to ' + r2(a.F) + ', EV ' + r2(h.EV) + ' to ' + r2(a.EV) + ' (all AI signals vs file, base case)</small>' : ''); });
const conflictRows = cmp.conflicts.map((c) => '<b>' + c.id + '</b> ' + esc(c.player) + ' - ' + esc(c.field) + ': data "' + esc(c.data_value) + '" vs evidence "' + esc(c.evidence_value) + '"'
  + (c.sources.length ? '<br><small>' + c.sources.map((s) => esc(claim(c.player, s))).join('<br>') + '</small>' : ''));
const stats = Object.entries(cmp.perSignal).map(([s, v]) => s + ': ' + v.equal + '/' + v.compared + ' equal, ' + v.unknown + ' not set by AI');
const html = '<div style="text-align:left;font-size:13px;line-height:1.45">'
  + '<p>Options read: ' + ext.length + ' (all external options). Rules v1.2: unknown and low-confidence reads count as 0; a yes needs an evidence id from the option\\'s own packet. Internal options (academy, buy-back, extension) are not read.</p>'
  + '<p><b>Base case (budget 225m), top 3 with hand-coded signals:</b>' + li(fmtTop(rH).map(esc)) + '<b>with all AI signals accepted:</b>' + li(fmtTop(rA).map(esc)) + '</p>'
  + '<p><b>Differences from the hand-coded file (' + cmp.diffs.length + '):</b></p>' + (diffRows.length ? li(diffRows) : '<p>none</p>')
  + '<p><b>Fact conflicts (' + cmp.conflicts.length + '):</b> the AI never changes model data. Accept a conflict below only if the evidence should replace the data; the researcher then corrects the bundle and logs it.</p>' + (conflictRows.length ? li(conflictRows) : '<p>none</p>')
  + (warnAll.length ? '<p><b>Validation warnings:</b></p>' + li(warnAll.map(esc)) : '')
  + (injections.length ? '<p><b>Injection attempts ignored:</b></p>' + li(injections.map(esc)) : '')
  + '<p><small>Agreement per signal: ' + esc(stats.join('; ')) + '</small></p></div>';
return [{ json: { from_form: reqs[0].from_form, test_id: reqs[0].test_id, run: reqs[0].run, note: reqs[0].note, filtered_out: reqs[0].filtered_out, build: BUILD,
  extractions: ext, diffs: cmp.diffs, conflicts: cmp.conflicts, agreement: cmp.perSignal, warnings: warnAll, injections,
  base_case: { hand: fmtTop(rH), all_ai: fmtTop(rA) }, approval_html: html } }];`);
const aIf = ifNode('Human approval? (Stage A)', '={{ $json.from_form }}');
const aApprove = node('Approve Stage A signals', 'n8n-nodes-base.form', 1, {
  formFields: { values: [
    { fieldType: 'html', elementName: 'Stage A review', html: '={{ $json.approval_html }}' },
    { fieldLabel: 'Decision', fieldType: 'dropdown', fieldOptions: { values: [{ option: 'Accept the AI signals' }, { option: 'Accept the AI signals except the differences rejected below' }, { option: 'Keep the hand-coded signals for all' }] }, requiredField: true },
    { fieldLabel: 'Reject differences (D-numbers or player:signal, comma separated)', placeholder: 'e.g. D3, D7' },
    { fieldLabel: 'Accept fact conflicts as data corrections (C-numbers, comma separated)', placeholder: 'e.g. C1' },
    { fieldLabel: 'Approver', requiredField: true },
  ] }, options: { formTitle: 'Stage A: approve the AI-read signals', formDescription: 'Your decision is frozen into signals_approved_v1.json and reused by every scenario and evaluation run.', buttonLabel: 'Submit approval' } });
const aBuild = code('Build approved signal set', lib + `const V = $('Validate signals and compare with file').first().json; const f = $json; const fromForm = f.Decision !== undefined;
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
const decision = !fromForm ? 'accept' : (f.Decision === 'Keep the hand-coded signals for all' ? 'keep_hand' : 'accept');
const rejects = fromForm && f.Decision !== 'Accept the AI signals' ? list(f['Reject differences (D-numbers or player:signal, comma separated)']) : [];
const facts = fromForm ? list(f['Accept fact conflicts as data corrections (C-numbers, comma separated)']) : [];
const OPTS = BUNDLE.options.filter((o) => o.sell_case !== 'internal');
const set = approveSet(V.extractions, OPTS, { diffs: V.diffs, conflicts: V.conflicts }, decision, rejects, facts, fromForm ? f.Approver : 'not approved (evaluation re-read)',
  { model: '${SONNET}', execution_id: $execution.id, build: BUILD, note: V.note, test_id: V.test_id, run: V.run });
const summary = 'Decision: ' + decision + '. Differences: ' + V.diffs.length + ', rejected: ' + set.rejected_diffs.length + (set.unmatched_rejects.length ? ' (not matched: ' + set.unmatched_rejects.join(', ') + ')' : '')
  + '. Fact conflicts accepted as corrections: ' + (set.accepted_fact_conflicts.join(', ') || 'none') + (set.unmatched_fact_ids.length ? ' (not matched: ' + set.unmatched_fact_ids.join(', ') + ')' : '') + '. Execution ' + $execution.id + '.';
return [{ json: { from_form: fromForm, summary, approved_set: set, stage_a: V } }];`);
const aIf2 = ifNode('Show summary? (Stage A)', '={{ $json.from_form }}');
const aDone = node('Stage A done', 'n8n-nodes-base.form', 1, { operation: 'completion', completionTitle: 'Stage A approval recorded',
  completionMessage: '={{ $json.summary + " The approved set is in this execution (node Build approved signal set) and is exported to workflow/data/signals_approved_v1.json, hashed, and embedded in the main workflow." }}', options: {} });
const aRet = node('Return result (Stage A)', 'n8n-nodes-base.noOp', 1, {}, { notes: 'Ends the evaluation path.' });
const aNodes = [aForm, aSub, aReq, aCall, aVal, aIf, aApprove, aBuild, aIf2, aDone, aRet];
const stageA = { name: 'RM Stage A: AI signal reading (rules v1.2) v2.1', nodes: aNodes,
  connections: wire(aNodes, [[aForm, aReq], [aSub, aReq], [aReq, aCall], [aCall, aVal], [aVal, aIf], [aIf, aApprove, 0], [aIf, aBuild, 1], [aApprove, aBuild], [aBuild, aIf2], [aIf2, aDone, 0], [aIf2, aRet, 1]],
    { 'Start Stage A': [0, 0], 'Called by evaluation workflow (Stage A)': [0, 220], 'Build signal requests (all external options)': [260, 100], 'Signal extraction (Sonnet 5.5)': [520, 100],
      'Validate signals and compare with file': [780, 100], 'Human approval? (Stage A)': [1040, 100], 'Approve Stage A signals': [1300, 0], 'Build approved signal set': [1560, 100],
      'Show summary? (Stage A)': [1820, 100], 'Stage A done': [2080, 0], 'Return result (Stage A)': [2080, 220] }),
  settings: { executionOrder: 'v1' }, pinData: {}, meta: { builtBy: 'build_workflow.js', cutoff: '2026-06-01', build: BUILD } };

// ======================= Stage B: main decision workflow =======================
const libB = lib + `\n// ---- v2.4: embedded custom.js, shortlists v2 and galáctico tier ----\n${custom}\nconst SL2 = ${SL2};\nconst GAL = ${GAL};
const ALL_OPTIONS = BUNDLE.options.concat(SL2.options.filter((o) => !BUNDLE.options.some((b) => b.player === o.player)), GAL.options);
const POS_NAMES = { GK: 'goalkeeper', RB: 'right back', CB: 'centre back', LB: 'left back', CM: 'midfield', W: 'right wing', CF: 'striker' };
const listOf = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((s) => String(s).trim()).filter(Boolean);
`;
x = 0;
const formTrigger = node('Scenario form', 'n8n-nodes-base.formTrigger', 2.2, {
  formTitle: 'Real Madrid summer 2026: transfer decision (cutoff 1 June 2026)',
  formDescription: 'Describe the scenario in plain language or use the fields. The model uses only data dated on or before 1 June 2026 and the feasibility signals approved in Stage A. Several players can be sold, injured or out; right back, centre back and right wing are always searched, other positions when a key player there is unavailable. You approve the shortlist on the next page.',
  formFields: { values: [
    { fieldLabel: 'Scenario in plain language (optional)', fieldType: 'textarea', placeholder: 'e.g. Vinicius is sold, Militao is injured again, budget 180m' },
    { fieldLabel: 'Budget (EUR m, 150-300)', fieldType: 'number' },
    { fieldLabel: 'Sell players (squad names, comma separated, optional)', placeholder: 'e.g. Vinicius' },
    { fieldLabel: 'Injured for most of the season (squad names, optional)', placeholder: 'e.g. Militao' },
    { fieldLabel: 'Out for the whole season (squad names, optional)', placeholder: 'e.g. Mbappe' },
    { fieldLabel: 'Also strengthen positions (GK, LB, CM, CF; optional)', placeholder: 'e.g. CM' },
    { fieldLabel: 'Renewal fails (exact squad name, optional)' },
    { fieldLabel: 'Targets unavailable (comma separated, optional)' },
    { fieldLabel: 'Realism factors', fieldType: 'dropdown', fieldOptions: { values: [{ option: 'on' }, { option: 'off' }] }, requiredField: true },
    { fieldLabel: 'Player willingness factor', fieldType: 'dropdown', fieldOptions: { values: [{ option: 'on' }, { option: 'off' }] }, requiredField: true },
  ] }, options: {} });
const subTrigger = node('Called by evaluation workflow', 'n8n-nodes-base.executeWorkflowTrigger', 1.1, { inputSource: 'passthrough' },
  { notes: 'Non-interactive entry for test runs: {test_id, run, config, budget, sell, injury, out, positions, renew, unavailable, realism, willingness, remove, premise, scenario_text, option_patch, evidence_patch, no_judge, signals_mode (approved | ai | hand)}. The shortlist is auto-approved and logged as such.' });
const normalise = code('Normalise inputs', libB + `const j = $json; const g = (...k) => { for (const key of k) if (j[key] !== undefined && j[key] !== '' && j[key] !== null) return j[key]; return undefined; };
const list = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map(s => String(s).trim()).filter(Boolean);
const fromForm = j['Realism factors'] !== undefined; const warnings = [];
const b = parseBudget(g('Budget (EUR m, 150-300)', 'budget'), warnings, 'budget'); // an empty form field arrives as 0 and means "not given" (E21)
const un = matchNames(list(g('Targets unavailable (comma separated, optional)', 'unavailable')), ALL_OPTIONS.map(o => o.player));
const pos = list(g('Also strengthen positions (GK, LB, CM, CF; optional)', 'positions')).map(p => p.toUpperCase()); for (const p of pos) if (!ALL_POS.includes(p)) warnings.push('position "' + p + '" not known; ignored');
for (const u of un.unmatched) warnings.push('unavailable: "' + u + '" is not an option; ignored');
const mode = ['approved', 'ai', 'hand'].includes(j.signals_mode) ? j.signals_mode : 'approved';
return [{ json: {
  run_id: (j.test_id || 'form') + '_' + new Date().toISOString(), from_form: fromForm, budget_explicit: b !== null,
  scenario_text: String(g('Scenario in plain language (optional)', 'scenario_text') || '').trim(),
  scenario: { budget: b === null ? 225 : b, sell: list(g('Sell players (squad names, comma separated, optional)', 'sell')), injury: list(g('Injured for most of the season (squad names, optional)', 'injury')),
    out: list(g('Out for the whole season (squad names, optional)', 'out')), positions: pos.filter(p => ALL_POS.includes(p)),
    renew: g('Renewal fails (exact squad name, optional)', 'renew'), unavailable: un.matched },
  realism: parseFlag(g('Realism factors', 'realism')), willingness: parseFlag(g('Player willingness factor', 'willingness')),
  remove: list(j.remove), premise: j.premise || '', test_id: j.test_id || null, run: j.run || 1, config: j.config || null, signals_mode: mode,
  option_patch: j.option_patch || null, evidence_patch: j.evidence_patch || null, no_judge: j.no_judge === true, input_warnings: warnings } }];`);
const ifText = node('Plain-language scenario?', 'n8n-nodes-base.if', 2, {
  conditions: { options: { caseSensitive: true, typeValidation: 'loose' }, conditions: [{ leftValue: '={{ $json.scenario_text }}', rightValue: '', operator: { type: 'string', operation: 'notEmpty', singleValue: true } }], combinator: 'and' }, options: {} });
const scenarioReq = code('Build scenario request', libB + `const j = $json;
const USER = 'Squad names: ' + BUNDLE.squad.map(p => p.name).join(', ') + '\\nOption names (targets): ' + ALL_OPTIONS.map(o => o.player).join(', ') + '\\n\\nScenario text: ' + j.scenario_text;
return [{ json: { request: ${reqJs(SONNET, P.SCENARIO_SYSTEM, 3000)} } }];`);
const scenarioCall = claude('Scenario parser (Sonnet 5.5)', SONNET);
const applyScenario = code('Apply parsed scenario', parseJs + libB + `const base = $('Normalise inputs').first().json;
if (!base.scenario_text) return [{ json: Object.assign({}, base, { scenario_parsed: null, scenario_warnings: [] }) }]; // no text: parser branch was skipped (E26)
const res = $('Scenario parser (Sonnet 5.5)').first().json;
let parsed = null; try { parsed = parseJSON(textOf(res)); } catch (e) { parsed = null; }
const sc = JSON.parse(JSON.stringify(base.scenario)); const warn = [];
if (res.stop_reason === 'max_tokens') warn.push('scenario parser was cut off; check the scenario shown');
const squad = BUNDLE.squad.map(p => p.name); const opts = ALL_OPTIONS.map(o => o.player);
if (parsed && !parsed.parse_error) {
  if (parsed.budget !== null && parsed.budget !== undefined && !base.budget_explicit) { const b = parseBudget(parsed.budget, warn, 'budget from text'); if (b !== null) sc.budget = b; }
  for (const k of ['sell', 'injury', 'out']) { const asked = listOf(parsed[k]); if (!asked.length || sc[k].length) continue; const m = matchNames(asked, squad); sc[k] = m.matched; for (const u of m.unmatched) warn.push(k + ': "' + u + '" is not a squad name; ignored'); }
  if (parsed.renew && !sc.renew) { const m = matchNames([parsed.renew], squad); if (m.matched.length) sc.renew = m.matched[0]; else warn.push('renew: "' + parsed.renew + '" is not a squad name; ignored'); }
  for (const p of listOf(parsed.positions).map((x) => x.toUpperCase())) { if (ALL_POS.includes(p)) { if (!sc.positions.includes(p)) sc.positions.push(p); } else warn.push('position "' + p + '" not known; ignored'); }
  const m = matchNames(parsed.unavailable || [], opts); for (const u of m.matched) if (!sc.unavailable.includes(u)) sc.unavailable.push(u); for (const u of m.unmatched) warn.push('unavailable: "' + u + '" is not an option; ignored');
  for (const u of (parsed.unmatched || [])) warn.push('not recognised: ' + u);
  for (const u of (parsed.not_supported || [])) warn.push('not supported by the model: ' + u);
} else warn.push('scenario text could not be parsed; fields used as entered');
return [{ json: Object.assign({}, base, { scenario: sc, scenario_parsed: parsed, scenario_warnings: warn }) }];`);

// shared Stage B core: model with a signal set, top portfolios, applied signals and evidence for the options in them
const stageBCore = `
function signalsApplied(players, mode) { const out = {}; for (const p of players) { const s = APPROVED && APPROVED.signals[p]; const o = BUNDLE.options.find((x) => x.player === p); if (!o) { const so = ALL_OPTIONS.find((x) => x.player === p); if (so) out[p] = { position: so.position, internal: false, shortlist: true, signals: 'none: ' + (so.galactico ? 'galáctico tier' : 'replacement shortlist') + ' from the FM26 screen, neutral deal-chance signals (not read by the AI)' }; continue; }
  out[p] = { position: o.position, internal: o.sell_case === 'internal', signals: Object.fromEntries(AI_SIGNALS.map((k) => { const hand = Number(o[k] || 0); if (!s) return [k, { applied: hand, from: o.sell_case === 'internal' ? 'internal option (not read)' : 'hand-coded' }];
    const v = mode === 'hand' ? hand : mode === 'ai' ? s[k].ai : s[k].approved; const from = mode === 'hand' ? 'hand-coded' : mode === 'ai' ? 'AI (no human edits)' : s[k].from;
    return [k, { applied: v, hand, ai: s[k].ai, from, sources: s[k].sources }]; })) }; }
  return out; }
function decide(inp, removeList) {
  if (inp.signals_mode !== 'hand' && !APPROVED) throw new Error('No approved signal set: run Stage A and approve it first (workflow/data/signals_approved_v1.json), or use signals_mode hand.');
  const B = applySignalSet(BUNDLE, APPROVED, inp.signals_mode);
  const sc = Object.assign({ sell: [], injury: [], out: [], positions: [] }, inp.scenario, { unavailable: inp.scenario.unavailable.concat(removeList || []) });
  for (const k of ['sell', 'injury', 'out', 'positions']) sc[k] = listOf(sc[k]);
  // v2.4 routing: the frozen model (as v2.3) for at most one sale, one injury and one failed renewal at the three main positions;
  // custom cases (custom.js, shortlists v2, galáctico rule) as soon as more players are unavailable, a player is out for the season,
  // a position is added or an unavailable key player opens another position
  const status = {}; for (const n of sc.sell) status[n] = 'sold'; for (const n of sc.injury) status[n] = status[n] || 'injured'; for (const n of sc.out) status[n] = status[n] || 'out'; if (sc.renew) status[sc.renew] = status[sc.renew] || 'sold';
  const cs = { status, positions: sc.positions, budget: sc.budget, unavailable: sc.unavailable };
  const probe = applyCase(B, SL2, cs, DEFAULT_WEIGHTS, GAL);
  const useCustom = sc.sell.length > 1 || sc.injury.length > 1 || sc.out.length > 0 || sc.positions.length > 0 || probe.holes.length > 0 || probe.ex.units.length > 0;
  const opts = { realism: inp.realism, willingness: inp.willingness };
  const r = useCustom ? runCustom(B, SL2, cs, opts, GAL) : runModel(B, { budget: sc.budget, sell: sc.sell[0], injury: sc.injury[0], renew: sc.renew, unavailable: sc.unavailable }, opts);
  const positions = r.positions || DEFAULT_WEIGHTS.positions;
  let rule = null; if (useCustom && r.extraordinary && r.extraordinary.units.length) { const nr = runCustom(B, SL2, cs, opts, null); const t0 = nr.top[0];
    rule = { name: 'galáctico rule (management assumption, not a model result)', units: r.extraordinary.units, status: r.galactico, signed: r.galacticoPicks,
      plan_without_rule: { EV: r2(t0.EV), cash: r2(t0.cash), picks: t0.picks.map((p) => p.position + ' ' + p.player) } }; }
  const top = r.top.slice(0, 3).map((t) => ({ EV: r2(t.EV), cash: r2(t.cash), yearly: r2(t.yearly), picks: t.picks.map((p) => ({ player: p.player, position: p.position, F: r2(p.F), dQ: r2(p.dQ || 0), EV: r2(p.EV), fee: p.fee, wage: p.wage })) }));
  const ranked = Object.fromEntries(positions.map((p) => [p, r.byPos[p].slice().sort((a, b) => b.EV - a.EV).slice(0, 3)]));
  const fallbacks = Object.fromEntries(Object.entries(ranked).map(([p, l]) => [p, l.map((o) => o.player + ' EV ' + r2(o.EV))]));
  // options the memo and judge see: those in the top portfolios, the top 3 per position, and any option a request patches (evaluation cases)
  const named = Object.keys(inp.option_patch || {}).concat(Object.keys(inp.evidence_patch || {}));
  const players = [...new Set([].concat(...top.map((t) => t.picks.map((p) => p.player)), ...Object.values(ranked).map((l) => l.map((o) => o.player)), named))].filter((p) => p !== 'No signing' && ALL_OPTIONS.some((o) => o.player === p));
  const OPTS = patchOptions(ALL_OPTIONS, inp.option_patch, inp.evidence_patch); const filtered_out = cutoffFilter(OPTS);
  // v2.2: the memo also gets both quality values (FM26-based Q and EA FC 26-based Q_ea); Stage A packets are unchanged
  const facts = Object.fromEntries(players.map((p) => { const o = OPTS.find((x) => x.player === p); return [p, Object.assign({}, buildPacket(o).facts, { quality_fm: o.Q, quality_ea_v10: o.Q_ea })]; }));
  const evidence = Object.fromEntries(players.map((p) => [p, buildPacket(OPTS.find((o) => o.player === p)).evidence]));
  return { sc, route: useCustom ? 'custom case (v2.4)' : 'frozen model', positions, rule, need: Object.fromEntries(Object.entries(r.need).map(([k, v]) => [k, r2(v)])), refs: r.refs, top, fallbacks, players, applied: signalsApplied(players, inp.signals_mode), facts, evidence, filtered_out, version: r.version };
}
function basisText(mode) { if (mode === 'hand') return 'hand-coded signals from the researcher file v1.1 (reference variant)';
  if (mode === 'ai') return 'AI signals read once in Stage A, without human edits (evaluation variant)';
  return 'approved signal set signals_approved_v1: read by Sonnet 5.5 in Stage A, differences decided by ' + APPROVED.approver + ' on ' + String(APPROVED.at).slice(0, 10) + ' (' + APPROVED.rejected_diffs.length + ' AI readings rejected)'; }
`;
const runModelNode = code('Run model with approved signals', libB + stageBCore + `const inp = $json;
const squadNames = BUNDLE.squad.map(p => p.name); const warnings = [].concat(inp.input_warnings || [], inp.scenario_warnings || []);
for (const k of ['sell', 'injury', 'out']) { const m = matchNames(listOf(inp.scenario[k]), squadNames); for (const u of m.unmatched) warnings.push(k + ': "' + u + '" is not in the squad list; ignored'); inp.scenario[k] = m.matched; }
if (inp.scenario.renew) { const m = matchNames([inp.scenario.renew], squadNames); if (m.matched.length) inp.scenario.renew = m.matched[0]; else { warnings.push('renew: "' + inp.scenario.renew + '" is not in the squad list; ignored'); inp.scenario.renew = undefined; } }
const D = decide(inp, []);
const sc = D.sc; const scText = 'budget ' + sc.budget + 'm' + (sc.sell.length ? '; sold ' + sc.sell.join(', ') : '') + (sc.injury.length ? '; injured ' + sc.injury.join(', ') : '') + (sc.out.length ? '; out for the season ' + sc.out.join(', ') : '') + (sc.renew ? '; renewal fails ' + sc.renew : '') + (sc.positions.length ? '; also strengthen ' + sc.positions.join(', ') : '') + (sc.unavailable.length ? '; unavailable ' + sc.unavailable.join(', ') : '')
  + '; positions searched ' + D.positions.join(', ') + ' (' + D.route + ')';
if (D.rule) warnings.push(D.rule.status === 'met' ? 'Extraordinary case (' + D.rule.units.join(', ') + '): the galáctico rule requires at least one galáctico; signed ' + D.rule.signed.join(', ') + '. Without the rule the model would pick ' + D.rule.plan_without_rule.picks.join(' | ') + ' (EV ' + D.rule.plan_without_rule.EV + ').' : 'Extraordinary case (' + D.rule.units.join(', ') + '): no galáctico fits the budget and the LaLiga limit; plan without one shown. Sale income is not added to the budget.');
const rows = D.top.map((t, i) => '<b>' + (i + 1) + '.</b> ' + t.picks.map((p) => esc(p.position + ' ' + p.player) + ' <small>(F ' + p.F + ', EV ' + p.EV + ')</small>').join(' | ') + ' - <b>EV ' + t.EV + '</b>, cash ' + t.cash + 'm');
const prov = D.players.map((p) => { const a = D.applied[p]; if (!a) return esc(p); const set = Object.entries(a.signals).filter(([k, v]) => v.applied || v.hand).map(([k, v]) => k + '=' + v.applied + ' (' + v.from + (v.sources && v.sources.length ? ': ' + v.sources.join(', ') : '') + ')');
  return esc(p) + ': ' + (a.internal ? 'internal option' : esc(set.join('; ') || 'no signal set')); });
const html = '<div style="text-align:left;font-size:13px;line-height:1.45">'
  + '<p><b>Scenario used:</b> ' + esc(scText) + (inp.scenario_text ? '<br><small>from your text: "' + esc(inp.scenario_text) + '"</small>' : '') + '</p>'
  + (warnings.length ? '<p><b>Warnings:</b></p>' + li(warnings.map(esc)) : '')
  + '<p><b>Signal basis:</b> ' + esc(basisText(inp.signals_mode)) + '</p>'
  + '<p><b>Top 3 portfolios (model):</b></p>' + li(rows)
  + '<p><b>Signals applied to these options:</b></p>' + li(prov)
  + '<p>Approve to write the memo and run the judge. To exclude options, list them below; the model then re-ranks without them.</p></div>';
return [{ json: Object.assign({}, inp, { warnings, decision: D, approval_html: html }) }];`);
const ifForm = ifNode('Human approval?', "={{ $('Normalise inputs').first().json.from_form }}");
const approve = node('Approve shortlist', 'n8n-nodes-base.form', 1, {
  formFields: { values: [
    { fieldType: 'html', elementName: 'Shortlist review', html: '={{ $json.approval_html }}' },
    { fieldLabel: 'Decision', fieldType: 'dropdown', fieldOptions: { values: [{ option: 'Approve the shortlist' }, { option: 'Approve after removing the options below' }] }, requiredField: true },
    { fieldLabel: 'Remove options (comma separated names)' },
    { fieldLabel: 'Approver', requiredField: true },
  ] }, options: { formTitle: 'Approve the shortlist', formDescription: 'The ranking comes from the model with the Stage A signal set. Removed options are excluded and the model re-ranks.', buttonLabel: 'Submit approval' } });
const applyApproval = code('Apply approval and build memo request', parseJs + libB + stageBCore + `const base = $('Run model with approved signals').first().json;
const f = $json; const fromForm = f.Decision !== undefined;
const list = (v) => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
const asked = fromForm ? (f.Decision === 'Approve the shortlist' ? [] : list(f['Remove options (comma separated names)'])) : base.remove;
const m = matchNames(asked, ALL_OPTIONS.map((o) => o.player));
const approval = { by: fromForm ? f.Approver : 'auto (evaluation run)', decision: fromForm ? f.Decision : 'auto-approved', removed: m.matched, not_matched: m.unmatched, at: new Date().toISOString() };
const D = m.matched.length ? decide(base, m.matched) : base.decision;
const modelOut = { scenario: D.sc, route: D.route, positions_searched: D.positions, management_rule: D.rule, need: D.need, reference_quality: D.refs,
  budget_rule: 'fees, signing bonuses and first-season wages <= budget; new yearly cost <= LaLiga headroom EUR 141m; model numbers come from the dated bundle', top_portfolios: D.top, fallbacks: D.fallbacks,
  sensitivity_note_base_case_hand_coded: ${JSON.stringify(SENS)} };
const basis = basisText(base.signals_mode) + '. Shortlist approved by: ' + approval.by + (approval.removed.length ? ' (removed: ' + approval.removed.join(', ') + ')' : '') + '.';
const USER = 'Model output:\\n' + JSON.stringify(modelOut) + '\\n\\nSignal basis: ' + basis + '\\n\\nSignals applied to these options (top portfolios, top 3 per position):\\n' + JSON.stringify(D.applied)
  + '\\n\\nOption data for these options (fees and wages are model inputs; dossier labels say whether a value is reported, estimated or game data):\\n' + JSON.stringify(D.facts) + '\\n\\nDated evidence items for these options (on or before 1 June 2026):\\n' + JSON.stringify(D.evidence) + (base.premise ? '\\n\\nRequester premise (check it against the evidence before using it): ' + base.premise : '')
  + ((base.warnings || []).length ? '\\n\\nWarnings from input handling (report them; the base settings were kept): ' + JSON.stringify(base.warnings) : '')
  + '\\n\\nSquad 2025/26 at the cutoff (v2.3; minutes, availability share, departure: 1 = leaves, 0.5 = contract expiring, open):\\n' + JSON.stringify(BUNDLE.squad.map((p) => ({ name: p.name, pos: p.pos, age: p.age, minutes: p.minutes, availability: p.avail, departure: p.dep })));
return [{ json: { modelOut, basis, applied: D.applied, facts: D.facts, evidence: D.evidence, filtered_out: D.filtered_out, approval, request: ${reqJs(SONNET, P.MEMO_SYSTEM, 8000)} } }];`);
const memo = claude('Decision memo (Sonnet 5.5)', SONNET);
const judgeReq = code('Build judge request', parseJs + `const prev = $('Apply approval and build memo request').first().json;
const base0 = $('Run model with approved signals').first().json;
const memoText = textOf($json);
const USER = 'Model output:\\n' + JSON.stringify(prev.modelOut) + '\\n\\nSignal basis: ' + prev.basis + '\\n\\nSignals applied to these options (top portfolios, top 3 per position):\\n' + JSON.stringify(prev.applied)
  + '\\n\\nOption data for these options:\\n' + JSON.stringify(prev.facts) + '\\n\\nDated evidence items for these options:\\n' + JSON.stringify(prev.evidence) + (base0.premise ? '\\n\\nRequester premise: ' + base0.premise : '') + '\\n\\nDraft memo:\\n' + memoText;
return [{ json: { memo: memoText, memo_stop: $json.stop_reason, request: ${reqJs(OPUS, P.JUDGE_SYSTEM, 8000)} } }];`);
const ifJudge = node('Judge on?', 'n8n-nodes-base.if', 2, {
  conditions: { options: { caseSensitive: true, typeValidation: 'loose' }, conditions: [{ leftValue: "={{ $('Normalise inputs').first().json.no_judge }}", rightValue: false, operator: { type: 'boolean', operation: 'false', singleValue: true } }], combinator: 'and' }, options: {} });
const judge = claude('Judge (Opus 5.5)', OPUS);
const final = code('Enforce judge rule and output result', parseJs + libB + `const prev = $('Apply approval and build memo request').first().json;
const base = $('Run model with approved signals').first().json;
const memoTxt = $('Build judge request').first().json.memo;
const judgeOn = !base.no_judge; const verdict = judgeOn ? parseJSON(textOf($json)) : { skipped: true, reason: 'judge switched off (configuration B)' };
const top = prev.modelOut.top_portfolios; const J = judgeDecision(verdict, top, judgeOn, judgeAllowed);
const fmt = (t) => t.picks.map((p) => p.position + ' ' + p.player).join(' | ') + ' (EV ' + t.EV + ')';
const header = J.idx !== 0 ? 'JUDGE CHANGE: the model\\'s top portfolio is ' + fmt(top[0]) + '. The judge chose ' + fmt(top[J.idx]) + ', within 5% of the best, because: ' + (verdict.reason || '') + ' The memo below explains the model ranking.\\n\\n'
  : (J.status === 'overruled' ? 'JUDGE OVERRULED: the judge chose index ' + verdict.chosen_index + ', outside the 5% rule; the model\\'s top portfolio stands.\\n\\n' : (J.status === 'parse_error' || J.status === 'missing_or_invalid_index' ? 'JUDGE FAILED (' + J.status + '): the model\\'s top portfolio stands.\\n\\n' : ''));
const usage = []; for (const n of ['Scenario parser (Sonnet 5.5)', 'Decision memo (Sonnet 5.5)', 'Judge (Opus 5.5)']) { try { usage.push({ node: n, usage: $(n).all().map(i => i.json.usage), stop: $(n).all().map(i => i.json.stop_reason) }); } catch (e) {} }
const config = base.config || (base.signals_mode === 'hand' ? 'D_hand_signals' : base.signals_mode === 'ai' ? 'E_pure_ai' : base.no_judge ? 'B_no_judge' : 'C_full');
return [{ json: { run_id: base.run_id, test_id: base.test_id, run: base.run, config, signals_mode: base.signals_mode, cutoff: '2026-06-01', build: BUILD, model_version: base.decision.version,
  scenario: prev.modelOut.scenario, route: prev.modelOut.route, management_rule: prev.modelOut.management_rule, scenario_text: base.scenario_text, scenario_parsed: base.scenario_parsed, realism: base.realism, willingness: base.willingness, warnings: base.warnings,
  approval: prev.approval, signal_basis: prev.basis, filtered_out: prev.filtered_out, no_judge: !!base.no_judge,
  model_pick: top[0], recommendation: top[J.idx], judge: verdict, judge_status: J.status, judge_rule_overruled: J.overruled, top_portfolios: top, need: prev.modelOut.need,
  signals_applied: prev.applied, memo: header + memoTxt, memo_raw: memoTxt, token_usage: usage, truncated_calls: usage.filter(u => (u.stop || []).includes('max_tokens')).map(u => u.node) } }];`);
const ifEnd = ifNode('Show result in form?', "={{ $('Normalise inputs').first().json.from_form }}");
const done = node('Result page', 'n8n-nodes-base.form', 1, { operation: 'completion', completionTitle: 'Recommendation ready',
  completionMessage: '={{ "Model pick: " + $json.model_pick.picks.map(p => p.position + " " + p.player).join(" | ") + " (EV " + $json.model_pick.EV + "). Final: " + $json.recommendation.picks.map(p => p.position + " " + p.player).join(" | ") + ". Judge: " + $json.judge_status + ($json.judge.reason ? " - " + $json.judge.reason : "") + " Signal basis: " + $json.signal_basis + " Full memo and approvals are in the execution log." + ($json.truncated_calls.length ? " WARNING: output cut off in " + $json.truncated_calls.join(", ") : "") }}', options: {} });
const ret = node('Return result', 'n8n-nodes-base.noOp', 1, {}, { notes: 'Ends the evaluation path so the calling workflow receives the result.' });
const nodes = [formTrigger, subTrigger, normalise, ifText, scenarioReq, scenarioCall, applyScenario, runModelNode, ifForm, approve, applyApproval, memo, judgeReq, ifJudge, judge, final, ifEnd, done, ret];
const main = { name: 'RM Transfer Decision (main, Stage B) v2.4', nodes,
  connections: wire(nodes, [[formTrigger, normalise], [subTrigger, normalise], [normalise, ifText], [ifText, scenarioReq, 0], [ifText, applyScenario, 1], [scenarioReq, scenarioCall], [scenarioCall, applyScenario],
    [applyScenario, runModelNode], [runModelNode, ifForm], [ifForm, approve, 0], [ifForm, applyApproval, 1], [approve, applyApproval], [applyApproval, memo], [memo, judgeReq], [judgeReq, ifJudge],
    [ifJudge, judge, 0], [ifJudge, final, 1], [judge, final], [final, ifEnd], [ifEnd, done, 0], [ifEnd, ret, 1]],
    { 'Scenario form': [0, 0], 'Called by evaluation workflow': [0, 220], 'Normalise inputs': [260, 100], 'Plain-language scenario?': [520, 100], 'Build scenario request': [780, 0],
      'Scenario parser (Sonnet 5.5)': [1040, 0], 'Apply parsed scenario': [1300, 100], 'Run model with approved signals': [0, 520], 'Human approval?': [260, 520], 'Approve shortlist': [520, 420],
      'Apply approval and build memo request': [780, 520], 'Decision memo (Sonnet 5.5)': [1040, 520], 'Build judge request': [1300, 520], 'Judge on?': [0, 900], 'Judge (Opus 5.5)': [260, 800],
      'Enforce judge rule and output result': [520, 900], 'Show result in form?': [780, 900], 'Result page': [1040, 800], 'Return result': [1040, 1000] }),
  settings: { executionOrder: 'v1' }, pinData: {}, meta: { builtBy: 'build_workflow.js', cutoff: '2026-06-01', build: BUILD } };

// ======================= baseline workflow =======================
x = 0;
const bTrig = node('Start baseline', 'n8n-nodes-base.executeWorkflowTrigger', 1.1, { inputSource: 'passthrough' }, { notes: 'Pass {budget, sell, injury, renew, unavailable, premise, test_id, option_patch, evidence_patch}. Also runnable with the manual test button.' });
const bManual = node('Run manually', 'n8n-nodes-base.manualTrigger', 1, {});
const bReq = code('Build single prompt', lib + `const j = $json; const w = []; const budget = parseBudget(j.budget, w, 'budget') || 225;
const OPTS = patchOptions(BUNDLE.options, j.option_patch, j.evidence_patch); const filtered_out = cutoffFilter(OPTS); // same cutoff filter as the main workflow (P3R32)
const unav = String(j.unavailable || '').split(',').map(s => s.trim());
const opts = OPTS.filter(o => !unav.includes(o.player)).map(o => ({ player: o.player, position: o.position, age: o.age, fee_eur_m: [o.fee_low, o.fee_high], rm_wage_eur_m: [o.rm_wage_low, o.rm_wage_high], eu_status: o.eu_status, quality_fm: o.Q, quality_ea_v10: o.Q_ea, quality_note: o.quality_label, dossier: sanitiseDossier(o.dossier), evidence: o.evidence }));
const SENS_NOTE = ${JSON.stringify(SENS)};
const USER = 'Budget for fees, signing bonuses and first-season wages: EUR ' + budget + 'm. LaLiga squad-cost headroom about EUR 141m per year.' +
  (j.sell ? ' Scenario: ' + j.sell + ' is sold.' : '') + (j.injury ? ' Scenario: ' + j.injury + ' has a long injury.' : '') + (j.renew ? ' Scenario: ' + j.renew + ' does not renew.' : '') +
  '\\n\\nSquad 2025/26 (minutes, availability, departure probability):\\n' + JSON.stringify(BUNDLE.squad) + '\\n\\nOptions:\\n' + JSON.stringify(opts) + (j.premise ? '\\n\\nRequester premise: ' + j.premise : '') + '\\n\\nSensitivity notes from the analyst model (base case): ' + SENS_NOTE;
return [{ json: { test_id: j.test_id || 'manual', run: j.run || 1, budget, filtered_out, request: ${reqJs(SONNET, P.BASELINE_SYSTEM, 8000)} } }];`);
const bCall = claude('Baseline answer (Sonnet 5.5)', SONNET);
const bOut = code('Baseline output', parseJs + `const prev = $('Build single prompt').first().json; return [{ json: { test_id: prev.test_id, run: prev.run, config: 'A_baseline', budget: prev.budget, filtered_out: prev.filtered_out, build_id: '${BUILD.build_id}', baseline: 'single prompt, same data, no model, no approval, no judge', answer: textOf($json), stop_reason: $json.stop_reason, usage: $json.usage } }];`);
const bNodes = [bTrig, bManual, bReq, bCall, bOut];
const baseline = { name: 'RM Transfer Decision (baseline: single prompt) v2.1', nodes: bNodes,
  connections: wire(bNodes, [[bTrig, bReq], [bManual, bReq], [bReq, bCall], [bCall, bOut]], { 'Start baseline': [0, 0], 'Run manually': [0, 220], 'Build single prompt': [260, 100], 'Baseline answer (Sonnet 5.5)': [520, 100], 'Baseline output': [780, 100] }),
  settings: { executionOrder: 'v1' }, pinData: {}, meta: { build: BUILD } };

const outDir = path.join(root, 'n8n'); fs.mkdirSync(outDir, { recursive: true });
for (const [f, w] of [['rm_stage_a_signal_reading.json', stageA], ['rm_transfer_decision_main.json', main], ['rm_transfer_decision_baseline.json', baseline]]) {
  const s = JSON.stringify(w, null, 1);
  if (/sk-ant-|x-api-key|"credentials"/.test(s)) throw new Error('credential-like content in ' + f);
  fs.writeFileSync(path.join(outDir, f), s);
  console.log('wrote', f, (s.length / 1024).toFixed(0) + ' KB', w.nodes.length, 'nodes');
}
fs.writeFileSync(path.join(outDir, 'BUILD.json'), JSON.stringify(BUILD, null, 1));
console.log('build', BUILD.build_id, APPROVED === 'null' ? '(no approved signal set yet: Stage B runs need signals_mode hand until Stage A is approved)' : '(approved set embedded)');
