// Builds docs/index.html from page_template.html, the v1.1 bundle, and the approved Stage A signal set.
// Run from the repo root: node page/build_page.js
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..');
const rd = (p) => fs.readFileSync(path.join(R, p), 'utf8');
const ex = (p) => fs.existsSync(path.join(R, p));

const B = JSON.parse(rd('workflow/data/workflow_input_cutoff_2026-06-01_v1.1.json'));
// keep only what the page needs: no evidence text, no dossier prose, no raw rating columns
for (const o of B.options) {
  o.club = (o.dossier && o.dossier.club_at_cutoff) || '';
  for (const k of ['dossier', 'evidence', 'evidence_note', 'quality_label', 'flag_note', 'Q_ea', 'fm26_composite', '_ia']) delete o[k];
}

// approved signal set: the frozen file if present, otherwise the author's Stage A run 1 approval (execution 50)
let A = null, stageA = null;
if (ex('workflow/data/signals_approved_v1.json')) A = JSON.parse(rd('workflow/data/signals_approved_v1.json'));
const runFile = 'evaluation/runs/stage_a_approved_run.json';
if (ex(runFile)) { stageA = JSON.parse(rd(runFile)); if (!A) A = stageA.approved_set; }
const M = require(path.join(R, 'workflow/model/model.js'));
const beforeFile = 'workflow/data/workflow_input_cutoff_2026-06-01_v1.1_before_stageA.json';
const before = ex(beforeFile) ? (() => { const t = M.runModel(JSON.parse(rd(beforeFile))).top[0]; return { EV: t.EV, picks: t.picks.map((p) => ({ position: p.position, player: p.player })) }; })() : null;
const corrections = A ? (A.accepted_fact_conflicts || []).map((id) => { const c = A.fact_conflicts.find((x) => x.id === id); return c ? `${c.player}: ${c.field.replace(/_/g, ' ')} ${c.evidence_value} (${c.sources.join(', ')})` : id; }) : [];
const approved = A ? { approver: A.approver, at: A.at, rejected_diffs: A.rejected_diffs, signals: A.signals } : null;
const shortNote = (s) => String(s || '').split(/(?<=\.)\s/)[0].slice(0, 160);
const diffs = stageA ? stageA.stage_a.diffs.map((d) => ({ id: d.id, player: d.player, signal: d.signal, ai: d.ai, hand: d.hand, sources: d.sources,
  note: shortNote(d.note), decision: A.rejected_diffs.includes(d.id) ? 'rejected, file value kept' : 'accepted' })) : [];

const tests = ['test_model', 'test_enforce', 'test_filter', 'test_signals', 'test_chain', 'test_shortlists', 'test_custom'].map((f) => (rd(`workflow/model/${f}.js`).match(/\bt2?\('/g) || []).length).reduce((a, b) => a + b, 0);
const build = JSON.parse(rd('workflow/n8n/BUILD.json'));
const T = JSON.parse(rd('evaluation/test_set_v1.json'));
const nRuns = T.cases.reduce((a, c) => a + c.configs.length * (c.runs || T.runs_per_case), 0);

const data = {
  bundle: B, approved, diffs, before, corrections,
  stageA: stageA ? { options: stageA.stage_a.extractions.length, approver: A.approver, date: new Date(A.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' }) } : null,
  situation: [
    ['Carvajal, Alaba', 'contracts end 30 June 2026; both leaving'],
    ['Rüdiger', 'one-year extension reported, not signed at the cutoff'],
    ['Militão', 'available 32% of the time over three seasons (two cruciate ligament tears)'],
    ['Alexander-Arnold', 'available 71% over three seasons; 35% of minutes in 2025/26'],
    ['Rodrygo', 'cruciate ligament tear in March 2026, counted at half availability'],
  ],
  galacticos: (() => { const G = JSON.parse(rd('workflow/data/galacticos_v1.json')); return { meta: G.meta, units: G.units, key_players: G.key_players, galacticos: G.galacticos, options: G.options.map((o) => { const x = Object.assign({}, o); delete x.quality_label; delete x.F_check; return x; }) }; })(),
  // FM26 overall ability (FMInside 26.2.0), used only to draw the likely XI and the 25-man squad
  fmAbility: JSON.parse(rd('workflow/data/fm26_overall_ability_display.json')).squad,
  fmOptions: JSON.parse(rd('workflow/data/fm26_overall_ability_display.json')).options,
  fmPotential: JSON.parse(rd('workflow/data/fm26_overall_ability_display.json')).potential,
  shortlists: (() => { const S = JSON.parse(rd('workflow/data/shortlists_v2.json')); return { meta: S.meta, incumbents: S.incumbents, options: S.options.map((o) => { const x = Object.assign({}, o); delete x.dossier; return x; }) }; })(),
  figs: [['0 vs 4', 'invented facts: workflow vs single-prompt baseline, 82 answers scored blind'], [String(nRuns), 'evaluation runs on 24 pre-registered cases, all completed'], ['0.84', 'agreement between the two blind AI raters (weighted kappa)'], [String(tests), 'automated tests of the model, signal rules, judge rule and workflow']],
  steps: [
    { who: 'Code', cls: '', t: 'Dated bundle and cutoff filter', d: `Squad, ${B.options.length} options, fees, wages, injuries and 47 dated evidence items; anything after 1 June 2026 or undated is dropped.` },
    { who: 'AI, once', cls: 'ai', t: 'Stage A: read the evidence', d: 'Sonnet 5.5 sets eight feasibility signals per external option; a yes counts only with an evidence id from that option.' },
    { who: 'Person', cls: 'hu', t: 'Approve the signals', d: 'Every difference from the hand-coded file and every fact conflict is shown with its source; the approved set is frozen and hashed.' },
    { who: 'AI + code', cls: 'ai', t: 'Stage B: scenario to ranking', d: 'A plain-language scenario is parsed by Sonnet; the model ranks every affordable portfolio by expected value.' },
    { who: 'Person', cls: 'hu', t: 'Approve the shortlist', d: 'Options can be removed; the model re-ranks without them.' },
    { who: 'AI + code', cls: 'ai', t: 'Memo, judge, 5% rule', d: 'Sonnet writes the memo, Opus checks numbers and sources and may move to rank 2 or 3 only within 5%; code enforces it.' },
  ],
  eval: {
    sub: '97 runs, scored blind by two independent AI raters: no invented facts in the workflow answers; baseline slightly ahead on task criteria until the v2.2-2.3 fixes',
    lede: 'Version 2.1 was frozen and run 97 times on 24 pre-registered cases against a single-prompt baseline (same model, same data). Two independent AI raters graded all 82 written answers blind (exact agreement 89%, weighted kappa 0.84; the key hash was committed before scoring). The workflow made no invented claims, while the baseline produced all 4 hallucinations and 21 of 22 unsourced FACT labels; on the task criteria the baseline scored slightly higher (1.69 vs 1.62 of 2) because the memo missed details. Those gaps were traced to missing memo inputs, fixed in v2.2 and v2.3, and re-checked blind on the same cases (in-sample, labelled as a follow-up).',
    table: [['Configuration (v2.1, all cases)', 'Answers', 'Mean score (0-2)', 'Invented facts', 'Unsourced FACT labels'], ['Single prompt (baseline)', '24', '1.69', '4', '21'], ['Workflow without judge', '26', '1.58', '0', '0'], ['Full workflow', '32', '1.62', '0', '1'],
      ['Follow-up: full workflow v2.2-2.3 on the five cases it had failed (T1, T2, T9, T16, T22)', '10', '2.00 (v2.1 on the same cases: 0.70)', '0', '3'], ['Follow-up: baseline on the same cases (no baseline for T22)', '8', '1.69', '3', '7']],
    figs: [['97', 'evaluation runs, all completed (USD 8.2)'], ['0', 'invented facts in workflow answers (baseline: 4)'], ['0.84', 'agreement between the two blind AI raters (weighted kappa)'], ['7 of 7', 'judge cases kept inside the 5% rule']],
  },
  freeze: [
    ['16 Dec', 'Feasibility rules v1.1, model weights', '1_deal_feasibility_rules_v1.1.md'],
    ['16 Dec', 'Model v1.1: three-season availability, age curve', '2_model_rules_v1.1.md'],
    ['17 Dec', 'Signal rules v1.2 (Stage A once, approval, frozen set)', '3_ai_signal_rules_v1.2.md'],
    ['17 Dec', 'Workflow v2.1, prompts and test set v3, before Stage A', 'test_set_v1.json, prompts.js'],
  ],
  risks: [
    'Game ratings (Football Manager 26, EA FC 26) stand in for quality; they are proxies, not facts.',
    '12 of 23 external options have no dated evidence, so the AI leaves their signals at zero.',
    'The centre-back options are within a few percent of each other; small weight changes flip the pick.',
    'Evidence items Q31–Q47 were added after the researcher had seen some real outcomes; results are reported with and without them.',
    'The Paz buy-back deadline is reported as 30 May (one April report) and 30 June (dossier); the main result keeps Paz as an option.',
    'April reports (Q41, Q42) say Konate was close to renewing at Liverpool; the judge flagged this in the v2.4 checks, so van Hecke stays first choice at centre back.',
    'Memos run about 630 to 670 words against a 500-word instruction (not enforced in code).',
    'Coach preferences are deliberately left out.',
  ],
  build: `Build ${build.build_id}; signal set ${approved ? 'approved by ' + approved.approver : 'not yet approved'}.`,
};

const model = ['workflow/model/feasibility.js', 'workflow/model/model.js', 'workflow/model/signals.js', 'workflow/model/shortlists.js', 'workflow/model/custom.js'].map(rd).join('\n');
let html = rd('page/page_template.html');
html = html.replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c')).replace('__MODEL__', () => model);
fs.writeFileSync(path.join(R, 'docs/index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0), 'KB; diffs', diffs.length, '; tests', tests, '; runs', nRuns);
