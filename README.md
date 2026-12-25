# Transfer decisions with an AI workflow

**Which players should Real Madrid have signed in summer 2026? An LLM workflow that reads the evidence, a deterministic model that does the numbers, and a person who approves the evidence and the shortlist. Built in n8n with Claude and evaluated on 24 pre-registered test cases.**

**Context:** individual final assignment for the course *Gen AI for Business*, part of my MSc in Management at [WHU Otto Beisheim School of Management](https://www.whu.edu) (December 2026).

[![Tests](https://github.com/stephandanler/transfer-decision-ai/actions/workflows/tests.yml/badge.svg)](https://github.com/stephandanler/transfer-decision-ai/actions/workflows/tests.yml)
[![Live demo](https://img.shields.io/badge/live_demo-open-c9a227)](https://stephandanler.github.io/transfer-decision-ai/)
[![Report](https://img.shields.io/badge/report-PDF-111214)](docs/decision_report.pdf)
[![Licence](https://img.shields.io/badge/licence-MIT-lightgrey)](LICENSE)

[![Demo: Vinícius is sold and Mbappé injured, and the recommended signings are recalculated](docs/img/demo.gif)](https://stephandanler.github.io/transfer-decision-ai/)

**[Open the live demo](https://stephandanler.github.io/transfer-decision-ai/)**: sell, injure or rule out any player, change the budget, and the plan is recalculated in the browser.

## The idea

Transfer decisions mix hard limits (budget, LaLiga squad cost limit, registration places) with soft, fast-moving evidence (press reports, contract clauses, injuries). Language models are good at reading the soft part and unreliable on the hard part. So the design question was not "can AI pick players?" but **where should the AI decide, and where should it not?**

| AI | Code | Person |
| --- | --- | --- |
| Reads 47 dated evidence items and proposes deal signals, each with a source id | Filters out anything after the cutoff, scores options, ranks all 506 affordable plans | Accepts or rejects every AI signal that changes the data |
| Turns a plain-language scenario into model inputs | Checks every name and limit | Approves the shortlist |
| Writes the memo; a second model checks it as judge | Rejects a judge decision more than 5% below the best plan | Owns the recommendation |

![Workflow: the AI reads and writes, code calculates, people approve](docs/img/workflow_diagram.png)

## The answer

Cutoff 1 June 2026, budget €225m, positions right back, centre back and right wing:

| Position | Signing | Deal | Why |
| --- | --- | --- | --- |
| Right back | Jon Aramburu, Real Sociedad | €60m release clause | Largest quality gain in the plan; the clause removes the seller's veto |
| Right wing | Nico Paz, Como | €9m buy-back | Chosen in 27 of 27 sensitivity runs |
| Centre back | Jan Paul van Hecke, Brighton, or Ibrahima Konaté, free from Liverpool | €54m to €101m, or no fee | The two plans are within about 2% on expected value |

With van Hecke, the plan costs €158m and adds €41m a year in squad cost, 29% of the estimated headroom under the LaLiga limit. It was deliberately not scored against what the club actually did: a match would prove neither quality nor foresight.

## Does the workflow beat a single prompt?

On reliability, yes. On completeness, not at first. The test set, rules and prompts were frozen before the counted runs (97 runs, 82 written answers), and two AI raters scored the answers without knowing which system wrote them.

| Frozen version 2.1, 24 cases | Answers | Invented facts | Facts without a source | Mean score (0 to 2) |
| --- | --- | --- | --- | --- |
| Single prompt, same model and data | 24 | 4 | 21 | **1.69** |
| Workflow without judge | 26 | **0** | **0** | 1.58 |
| Full workflow | 32 | **0** | 1 | 1.62 |

- **What went wrong:** the memo step did not receive some inputs, for example both rating sources when they disagreed. Five cases failed.
- **What fixed it:** versions 2.2 and 2.3 pass those inputs on. The five failed cases rose from 0.70 to 2.00, against 1.69 for the single prompt. This check is in-sample, so version 2.1 stays the headline result.
- **What the AI was actually worth:** swapping its signals for hand-coded ones did not change the pick. Its fact check did: it found that the first centre-back choice had already been sold in May 2026.
- **What did not hold up:** in four re-reads the AI missed that same conflict every time. The human check stays.

A main workflow run cost about $0.09 in API calls and took 72 seconds in the recorded demo. Details: [`evaluation/`](evaluation/).

## Engineering choices worth a look

- **Guardrails in code, not in prompts.** The cutoff filter, the source-id check and the 5% judge rule are functions with tests, not instructions a model may ignore. See [`signals.js`](workflow/model/signals.js).
- **Tests on the generated workflow.** 90 tests cover the model and also run the code embedded in the exported n8n nodes, with simulated AI answers.
- **One model, two front ends.** The n8n workflow and the live demo run the same JavaScript files.
- **A review that found real problems.** An independent review agent caught that my first build had drifted from the frozen rules. I stopped the evaluation, rebuilt it and restarted. See the [decision log](docs/decision_log.md).

## Repository

| Folder | Content |
| --- | --- |
| [`docs/`](docs/) | [Decision report](docs/decision_report.md) ([PDF](docs/decision_report.pdf)), [appendix](docs/appendix.md), [decision log](docs/decision_log.md), [responsible AI](docs/responsible_ai.md), [data policy](docs/data_policy.md) and the live demo |
| [`workflow/`](workflow/) | n8n workflows, model code, prompts, tests and setup guide |
| [`evaluation/`](evaluation/) | Frozen rules and test set, all 82 answers, blind scores, results |
| [`data/`](data/) | Dated inputs with sources, evidence register |
| [`page/`](page/) | Source of the live demo |

```bash
npm test          # 90 tests, Node.js 20 or later, no dependencies
npm run build     # rebuilds the n8n workflows and the demo page
```

To run the workflows, import the files in `workflow/n8n/` into n8n and add your own Anthropic credential: [setup guide](workflow/README.md).

## Limits

- Player quality comes from game ratings (Football Manager 26, EA FC 26). A club would use its own scouting data.
- 12 of 23 external targets had no dated evidence, so their deal chances stay neutral.
- The project was built after the window closed. Freezing the rules and filtering by date limit hindsight; they do not remove it.
- AI raters did the blind scoring. I checked eight answers by hand and matched one rater on eight and the other on seven.
- Used by a club, this would very likely be a high-risk system under the EU AI Act: [responsible AI](docs/responsible_ai.md).

## About

Built by [Stephan Danler](https://github.com/stephandanler), MSc in Management at WHU Otto Beisheim School of Management, as the individual final assignment for the course Gen AI for Business (December 2026).

I set the question, the rules and the evaluation design, approved or rejected the AI signals and own the recommendation. Claude was my research and coding assistant and wrote most of the code and tests under my direction.

Student assignment, not commissioned by, affiliated with or endorsed by Real Madrid C.F., LaLiga, UEFA or any player. Code under [MIT](LICENSE); text, figures and derived data under [CC BY 4.0](LICENSE-CONTENT.md).
