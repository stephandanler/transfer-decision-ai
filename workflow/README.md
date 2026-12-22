# Workflow

Three n8n workflows and the model they embed.

| File | What it does |
| --- | --- |
| `n8n/rm_stage_a_signal_reading.json` | **Stage A, once.** Claude Sonnet 5.5 reads the dated evidence for 23 external targets and sets eight deal signals; a person approves the differences |
| `n8n/rm_transfer_decision_main.json` | **Stage B, per scenario.** Scenario parser, model, shortlist approval, memo (Sonnet 5.5), judge (Opus 5.5), 5% rule |
| `n8n/rm_transfer_decision_baseline.json` | The single prompt used for comparison |
| `n8n/rm_transfer_decision_evaluation.json` | Runs the test set through the other workflows |
| `n8n/BUILD.json` | Build id and SHA-256 hashes of the embedded parts |

![Main workflow after a completed run](screenshots/main_workflow_run.png)

## Setup, about 10 minutes

1. Install Node.js 20 or later, start n8n with `npx n8n` (built with version 2.50.12) and open http://localhost:5678.
2. Create an Anthropic credential in n8n with your own key. No key is stored in these files.
3. Import the JSON files from `n8n/`.
4. Select your credential on every HTTP node: one in Stage A, three in the main workflow, one in the baseline, two in the evaluation workflow.
5. Only for the evaluation workflow: select the imported workflows in its three *Run ... workflow* nodes, because workflow ids differ per installation.

## Run a scenario

1. Open the main workflow and start it from *Scenario form*.
2. Describe the case in plain language, for example "Courtois is injured for most of the season", or fill in the fields.
3. Check the shortlist page: the scenario as understood, warnings, the top three plans and the evidence behind each signal. Approve it or remove options; the model then ranks again.
4. Read the result: the model's pick, the final pick and what the judge decided.

| Scenario form | Shortlist approval | Result |
| --- | --- | --- |
| ![Scenario form](screenshots/1_scenario_form.png) | ![Shortlist approval](screenshots/2_approve_shortlist.png) | ![Result](screenshots/3_result.png) |

## How the decision is made

![Model formulas](../docs/img/report_formulas.png)

- **Need** per position: missing available minutes, departures, expiring contracts, age.
- **Quality:** position-specific FM26 composite, availability over three seasons, age curve.
- **Deal chance:** will the club sell, will the player come, is he affordable, is he registrable. The approved AI signals enter here.
- **Expected value:** deal chance times need-weighted quality gain and resale, less yearly cost. Code ranks every plan that fits the budget and the LaLiga headroom.
- **Judge:** checks numbers and sources and may move to plan 2 or 3 only within 5% of the best. Code enforces this and records the outcome.

An AI "yes" counts only with an evidence id from that player's own items. "Unknown" and low-confidence answers have no effect. The AI can flag a conflict in the data but cannot change it. The full rules are in [`evaluation/preregistration/`](../evaluation/preregistration/).

## Who does what, and why

| Task | Done by | Reason |
| --- | --- | --- |
| Need, quality, cost, expected value, plan search | Code | Must be exact and repeatable |
| Cutoff filter | Code | Leakage control cannot rest on the model's own judgement |
| Plain-language scenario to inputs | AI, checked by code | Language is its strength; code accepts only known names |
| Reading press evidence | AI | Slow manual reading otherwise; every value needs a source |
| Accepting signals and data corrections | Person | These change the ranking |
| Decision memo | AI | Drafting from structured output |
| Checking the memo | A second, stronger model | An independent reader catches number errors |
| Final recommendation | Person | Accountability cannot be delegated |

## Tests and build

```bash
npm test          # from the repository root
npm run build     # after a change to model, prompts or data; then import the JSON files again
```

| Suite | Tests |
| --- | --- |
| `test_chain.js`: complete Stage A and B chain with simulated AI answers | 28 |
| `test_signals.js`: signal validation and approval | 22 |
| `test_model.js`: need, quality, expected value, plan search | 15 |
| `test_custom.js`: custom cases and star rule | 10 |
| `test_enforce.js`: 5% judge rule | 6 |
| `test_filter.js`: cutoff filter | 5 |
| `test_shortlists.js`: replacement shortlists | 4 |

## Versions

| Version | Change |
| --- | --- |
| 2.1 | Two stages as pre-registered. The evaluated version |
| 2.2, 2.3 | The memo receives both ratings, input warnings and the squad list |
| 2.4 | Custom cases with several players missing, more positions, the star rule |

Model, signal rules, Stage A and the judge rule are the same in all of them.
