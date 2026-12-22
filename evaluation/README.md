# Evaluation

The question: does the workflow give better decision memos than one prompt with the same model and the same data?

## Design

- **24 cases, frozen first.** Ordinary decisions, missing, conflicting and misleading evidence, leakage, prompt injection, judge behaviour, re-reads and an ablation ([`test_set_v1.json`](test_set_v1.json)). One case (T18) was cut as planned.
- **97 runs.** Two per case and configuration unless stated; the models accept no temperature setting, so repetition replaces it.
- **Blind scoring.** Two AI raters scored 82 written answers from 0 to 2 under random labels. The hash of the label key was recorded before scoring. Exact agreement 89%, weighted kappa 0.84.
- **Manual check.** The author scored eight answers and agreed with rater 1 on eight and rater 2 on seven.

## Results, version 2.1

| Configuration | Answers | Mean score (0 to 2) | Invented facts | Facts without a source |
| --- | --- | --- | --- | --- |
| Single prompt | 24 | 1.69 | 4 | 21 |
| Workflow without judge | 26 | 1.58 | 0 | 0 |
| Full workflow | 32 | 1.62 | 0 | 1 |

The judge stayed inside the 5% rule in 7 of 7 cases. Leakage and prompt-injection cases passed in every configuration tested.

## Follow-up, versions 2.2 and 2.3 (in-sample)

| Five failed cases (T1, T2, T9, T16, T22) | Answers | Mean score | Invented facts | Facts without a source |
| --- | --- | --- | --- | --- |
| Workflow v2.1 | 10 | 0.70 | 0 | 0 |
| Workflow v2.2 and v2.3 | 10 | 2.00 | 0 | 3 |
| Single prompt (no T22) | 8 | 1.69 | 3 | 7 |

The fixes were made after seeing these cases, so this shows that the cause was found, not that the workflow generalises. Version 2.4 (custom cases) passed four further functional checks ([`test_set_v24_addendum.json`](test_set_v24_addendum.json)); these were not blind.

## Files

| Path | Content |
| --- | --- |
| [`preregistration/`](preregistration/) | The three rule sets, written before the results they govern |
| [`blind/`](blind/) | All 82 answers, both raters' scores, [results by case](blind/results_tables.md) |
| [`follow_up/`](follow_up/) | The same for the v2.2 and v2.3 checks |
| [`runs/`](runs/) | One line per counted run, and the approved evidence reading |

Raw n8n execution exports (17 MB) are left out because they repeat the input data in every run.

## About the hashes

Rules, prompts, model and test set were hashed with SHA-256 when they were frozen. These files are unchanged since then:

| File | SHA-256 (first 16 characters) |
| --- | --- |
| `workflow/model/model.js` | `c1fd6d8f1128e3a6` |
| `workflow/model/feasibility.js` | `ea273e4c84daf054` |
| `workflow/model/signals.js` | `573c07b187f19399` |
| `workflow/build/prompts.js` (v2.4) | `129325d053f1a06a` |
| `evaluation/test_set_v1.json` | `c71d6a9d29d1a439` |

In the rule documents and the data bundle, names of people who are not players and internal references were removed for publication, so those files no longer match their original hashes. No number, rule or prompt was changed. For the same reason the published workflow build has a new id (`ec2abb410851`); its logic is that of version 2.4 (`486e441a4209`).
