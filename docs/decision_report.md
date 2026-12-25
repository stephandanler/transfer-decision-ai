# Decision report: Real Madrid summer 2026 transfer window

Stephan Danler, December 2026. Individual final assignment for the course Gen AI for Business, MSc in Management, WHU Otto Beisheim School of Management

Backtest with a research cutoff of 1 June 2026. [Interactive version](https://stephandanler.github.io/transfer-decision-ai/) · [Appendix](appendix.md) · [PDF](decision_report.pdf)

## Recommendation

Sign right back Jon Aramburu (Real Sociedad, €60m release clause), recall Nico Paz through the €9m buy-back for the right wing, and add one centre back: Jan Paul van Hecke (Brighton, fee range €54m to €101m) or Ibrahima Konaté, free from Liverpool, whose plan is within 2% on expected value and €54m cheaper. The van Hecke plan costs €158m of the €225m budget and adds €41m a year in squad cost, 29% of the LaLiga headroom.

The plan buys availability, not stars. It holds when Courtois is injured (Diogo Costa is added). Only the loss of two key players in one unit can change it.

![The results page, base case](img/page_base_case.jpg)
*The results page, base case*

## Decision framing

The decision is one portfolio of summer 2026 signings, taken at the 1 June 2026 cutoff by the board. The objective is the largest expected squad improvement where the need is greatest, net of cost, within four limits.

| Limit | Value |
| --- | --- |
| Fees and first-season wages | €225m (tested €150m to €300m) |
| LaLiga squad cost limit | €761m against an estimated €620m: about €141m headroom a year (LaLiga; Real Madrid C.F.) |
| UEFA squad-cost ratio | 70% limit; an estimated 48% before and 51% after the plan, so not binding (UEFA) |
| Registration | 25 places (LaLiga and Champions League) |

Success is measurable: two available senior players for every position, every limit kept, every signing traced to a dated source, and the first choice stable across the tested budgets and weights.

## Diagnosis and options

Right back, centre back and right wing need reinforcement first, because a big squad is not the same as available players. The need score N in the formulas below ranks positions on missing available minutes, departures, expiring contracts and age (FBref; Transfermarkt).

| Position | Need | Driver at the cutoff |
| --- | --- | --- |
| Right back | 0.37 | Carvajal leaves; Alexander-Arnold fit 71% |
| Centre back | 0.30 | Alaba leaves; Rüdiger extension unsigned; Militão fit 32% |
| Right wing | 0.29 | Rodrygo’s cruciate ligament tear, counted at half availability |
| Goalkeeper | 0.24 | Courtois is 34 |
| Other positions | 0.11 to 0.19 | Covered |

Each option records who controls the deal: a release clause (Aramburu), a buy-back right (Paz), an expiring contract (Konaté) or a selling club that can refuse. The pool holds 23 external targets and three internal options: academy right backs Fortea and Jiménez, a one-year Rüdiger extension and the Paz buy-back. Code scores every option and searches every plan of one option or none per position, with formulas fixed before the first result:

![Model formulas](img/report_formulas.png)
*Model formulas: need, quality, deal chance, cost and resale, expected value, plan search and judge rule*

For position p, s is a player’s share of team minutes, α his availability, δ equal to 1 if he leaves and n the number of starting slots (1.5 players targeted per slot, 1.0 for the goalkeeper). FM is the FM26 position composite (FMInside), D the days out per season (Transfermarkt), and the age term follows published peak-age curves with peak t\* and curvature b₂ (Dendir). The deal chance multiplies the seller’s and the player’s probabilities, affordability A and registration R. G is the signing bonus, W the wage, BV the book value and S the resale value after three years; the reference quality is that of the starter a signing replaces.

All 506 affordable plans are ranked; the judge may only pick a plan within 5% of the best. The chosen plan scores 4.69, the Konaté variant 4.59 and a Saliba plan 4.58, but Saliba’s deal chance is 4%. Aramburu carries most of the value (3.13, a quality gain of 13 points); van Hecke adds little (0.12). Across 27 combinations of budget, cost weight and resale weight, Paz is chosen 27 times, Aramburu 24 and the centre back splits between van Hecke (12), no signing (9) and Konaté (6).

## Scenarios and actions

The base plan survives a temporary disruption; a shock in one unit needs a board decision. These four are highlighted examples; every case can be fully customised on the results page and in the workflow, with any player sold, injured or out and more positions searched.

| Scenario | Plan (cash; added yearly cost) | Immediate action | Longer-term action | Trigger | KPI |
| --- | --- | --- | --- | --- | --- |
| Base | Aramburu, van Hecke or Konaté, Paz (€158m; €41m) | Buy-back, clause, centre-back talks | Academy right back as third option | van Hecke above €101m or no deal by mid-July: Konaté | Right and centre backs fit for 85% of minutes |
| Temporary: Courtois injured | Base plus Diogo Costa (€216m; €57m) | Costa first | Costa succeeds Courtois (34, contract to 2027) | Prognosis under four months: no keeper | Goalkeeper availability |
| Shock: Vinícius sold, Mbappé injured | Model: base three, no striker (EV 5.68). With star rule: Thuram, Konaté instead of van Hecke (€211m; €66m; EV 5.05) | Thuram if the board applies the rule | Use the sale income for a wing upgrade | Mbappé back by October: no striker | Fit forwards per match |
| Shock: Tchouaméni sold, Bellingham injured | Model: Tonali (€219m; EV 5.33). With star rule: Rodri (€218m; €69m; EV 4.23) | Tonali, or Rodri on a short contract | Midfield rebuild around Valverde and Camavinga | Bellingham back within three months: no midfielder | Fit senior midfielders per match |

The star rule (sign one of the three highest-rated eligible players when two key players of a unit are missing) is a management assumption, not a model result; it costs 0.6 to 1.1 points of expected value, as elite clubs rarely sell (deal chances about 40%).

![Custom case](img/page_custom_case.jpg)
*Custom case on the results page: Vinícius sold, Mbappé injured, Thuram signed under the star rule*

## Deal structure and implementation

The partnership lever is how each deal is structured. The Paz buy-back, agreed when he was sold to Como, turns an earlier sale into a fixed €9m option on a 21-year-old. Aramburu’s release clause removes Real Sociedad’s veto. Konaté’s expiring contract removes the fee.

1. Confirm the Paz buy-back deadline first: an April report says 30 May, the dossier 30 June.
2. Pay Aramburu’s clause.
3. Close the centre back by mid-July, checking the LaLiga limit at each registration.

## AI workflow design

![Workflow diagram](img/workflow_diagram.png)
*Diagram: The AI reads and writes, code calculates, people approve (Workflow v2.4 · Stage A once, Stage B per scenario)*

The workflow lets the AI read and write while code calculates and people approve. It runs in n8n: Claude Sonnet 5.5 reads press reports, parses scenarios and writes the memo, and Claude Opus 5.5 checks the memo once as judge, so the loop cannot run on. Code does every number, because limits must be exact and repeatable. Guardrails sit in code: the cutoff filter, an evidence id from the target’s own items behind each AI “yes”, and the 5% rule for the judge. Approvals are bound to the exact parameters shown and name the approver.

The AI reading changed the answer. It found that Jakub Kiwior, the first centre-back pick, had been bought by Porto in May 2026; after the accepted correction the pick moved to van Hecke. Version 2.4 adds custom cases (several players missing, extra positions, the star rule); single changes at the three main positions still run the frozen model, so the evaluated results apply.

## Evaluation

The workflow invented no facts, against four for a single prompt, but matched the single prompt on task quality only after a documented fix. Version 2.1 was frozen with a hash and run 97 times on 24 pre-registered cases: ordinary, missing, conflicting and misleading inputs, leakage, prompt injection, judge checks and an ablation. Two independent AI raters graded the 82 written answers blind, 0 to 2 on the required criteria (89% exact agreement, weighted kappa 0.84).

![Evaluation chart](img/evaluation_chart.png)
*After the fixes the workflow scores 2.00 on the five cases it had failed. This follow-up is in-sample; the headline result is version 2.1 on all 24 cases.*

| Configuration (v2.1) | Answers | Invented facts | Unsourced FACT labels |
| --- | --- | --- | --- |
| Single prompt | 24 | 4 | 21 |
| Workflow without judge | 26 | 0 | 0 |
| Full workflow | 32 | 0 | 1 |

The judge kept to the 5% rule in 7 of 7 cases. The ablation swapped the AI-read signals for hand-coded ones: the pick did not change, so the AI’s value lay in checking facts (the Kiwior correction), not in the signals.

Two failures shaped the final workflow. The most consequential was a build that drifted from the hashed rules: a review agent found a looser source check than the rules required and memos arguing for plans the judge then dropped (8 of 10 early runs). The workflow was rebuilt to the hashed rules, with 31 of 36 findings fixed in code and 52 tests written or rewritten. The second was T16: FM26 and EA FC 26 ratings disagreed and the memo reported only one. Versions 2.2 and 2.3 passed both ratings and the squad list to the memo; on the five cases that had failed, the workflow rose from 0.70 to 2.00 (rescored blind), against 1.69 for the single prompt. Version 2.4 passed four new functional cases.

## Evidence

Every number traces to a dated source: 11 sources, six of them primary (Real Madrid C.F.; LaLiga; UEFA), and 47 dated evidence items. Each memo claim is labelled fact with source, estimate or assumption, and fees and wages are ranges. Anything dated after 1 June 2026 or undated is filtered out in code.

## Responsible AI

In a club’s hands this workflow would very likely be a high-risk AI system. [Annex III point 4(a)](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3) of the AI Act covers systems for the recruitment or selection of natural persons, and footballers are employees (“Annex III”). The [Article 6(3)](https://artificialintelligenceact.eu/article/6/) exemption is closed because the tool profiles players, and a profiling Annex III system is always high-risk (“Article 6”; European Commission). After the [Digital Omnibus](https://www.europarl.europa.eu/legislative-train/package-digital-package/file-digital-omnibus-on-ai) these duties apply from 2 December 2027 (European Parliament). This backtest was never put into service, so the research exclusion in [Article 2(8)](https://artificialintelligenceact.eu/article/2/) applies (“Article 2”).

Injury histories are health data under Article 9 GDPR (Barnard et al.); a club would need an Article 9 basis and a data licence instead of public web pages. Game ratings can favour famous players and big leagues; a judge test on star bias passed, but the ratings themselves were not bias-tested.

Safeguards: human approval, an evidence id behind every AI yes, the 5% rule in code, a cutoff filter, leakage and prompt-injection tests, and no coach-fit input. Citizenship is used only for the LaLiga limit on non-EU registrations.

## Limitations

- Game ratings (FM26, EA FC 26) are proxies for quality (FMInside; FIFA Index); internal scouting data would replace them.
- 12 of 23 external targets have no dated evidence, so their deal chances stay neutral.
- Konaté may renew at Liverpool (April reports), as the judge flagged.
- AI fact-conflict detection did not reproduce: the Kiwior conflict was flagged in one of five reads, so the human check stays essential ([appendix, A2](appendix.md#a2-results-by-configuration-version-21)).
- Evidence items Q31 to Q47 were added after some real outcomes were known; the ablation without AI-read signals gives the same pick ([appendix, A2](appendix.md#a2-results-by-configuration-version-21)).
- The plan was not scored against the real window, and sale income is not modelled.
- Memos ran 630 to 670 words against a 500-word instruction.

## Reflection

The most important judgement I made was where the AI should and should not decide. At first Claude only commented on a ranking fixed by code, so it did not affect the decision. I changed it: the AI reads the evidence once and proposes deal signals with a source, code calculates, and I approve. I rejected 2 of its 14 signals, a stale Saliba renewal and a misread Kiwior contract. The ablation surprised me: the signals did not change the pick, but the AI's Kiwior correction did. Its value lay in checking facts, not in judging players.

Hindsight was the risk I could not remove, because I followed the window live. I froze and hashed rules, weights and test set before any results, and did not score the plan against the real window: a match would be neither proof of quality nor an unbiased benchmark.

Two mistakes taught me most. I froze version 2.1 before testing the memo against the scoring criteria, so the single prompt scored higher until I fixed the inputs; I would now test against the scoring criteria before freezing. My build also drifted from my hashed rules until a review agent caught it: written rules only bind if tests check them.

Weaknesses remain. Quality comes from game ratings, AI agents did most of the scoring and the Kiwior conflict was found in one of five reads.

## Works Cited

MLA 9th edition. All data sources are dated on or before 1 June 2026; web sources were accessed between 15 and 20 December 2026. The claim-to-source table is in the appendix.

- “Annex III.” *AI Act Service Desk*, European Commission, [ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3).
- “Article 2: Scope.” *EU Artificial Intelligence Act*, Future of Life Institute, [artificialintelligenceact.eu/article/2/](https://artificialintelligenceact.eu/article/2/).
- “Article 6: Classification Rules for High-Risk AI Systems.” *EU Artificial Intelligence Act*, Future of Life Institute, [artificialintelligenceact.eu/article/6/](https://artificialintelligenceact.eu/article/6/).
- Barnard, Tom, et al. “Data Protection in Sport: Tackling GDPR Issues.” *Irwin Mitchell*, 8 Feb. 2022, [www.irwinmitchell.com/news-and-insights/expert-comment/post/102hi9n/data-protection-in-sport-tackling-gdpr-issues](https://www.irwinmitchell.com/news-and-insights/expert-comment/post/102hi9n/data-protection-in-sport-tackling-gdpr-issues).
- Dendir, Seife. “When Do Soccer Players Peak? A Note.” *Journal of Sports Analytics*, vol. 2, no. 2, 2016, pp. 89–105, [doi.org/10.3233/JSA-160021](https://doi.org/10.3233/JSA-160021).
- European Commission. “Draft Commission Guidelines on the Classification of High-Risk AI Systems.” *Shaping Europe’s Digital Future*, 19 May 2026, [digital-strategy.ec.europa.eu/en/library/draft-commission-guidelines-classification-high-risk-ai-systems](https://digital-strategy.ec.europa.eu/en/library/draft-commission-guidelines-classification-high-risk-ai-systems).
- European Parliament. “Digital Omnibus on AI.” *Legislative Train Schedule*, [www.europarl.europa.eu/legislative-train/package-digital-package/file-digital-omnibus-on-ai](https://www.europarl.europa.eu/legislative-train/package-digital-package/file-digital-omnibus-on-ai).
- FBref. “Real Madrid Stats, All Competitions, 2025-2026.” *FBref.com*, Sports Reference, [fbref.com/en/squads/53a2f082/2025-2026/all\_comps/Real-Madrid-Stats-All-Competitions](https://fbref.com/en/squads/53a2f082/2025-2026/all_comps/Real-Madrid-Stats-All-Competitions).
- FIFA Index. “EA Sports FC 26 Player Ratings.” *FIFA Index*, 15 May 2026, [www.fifaindex.com](https://www.fifaindex.com).
- FMInside. “Football Manager 26 Players, Database 26.2.0.” *FMInside*, [fminside.net/players](https://fminside.net/players).
- LaLiga. *Límite de Coste de Plantilla 2025/26*. Updated 3 Mar. 2026, [assets.laliga.com/assets/2026/03/03/originals/5e4da6bc680942afb87e7a51daa063d2.pdf](https://assets.laliga.com/assets/2026/03/03/originals/5e4da6bc680942afb87e7a51daa063d2.pdf).
- Real Madrid C.F. *Informe Económico 2024-2025*. 6 Nov. 2025, [publish.realmadrid.com/content/dam/portals/realmadrid-com/es-es/core-content/assemblies/pages/generic-pages/el-club/transparencia/01-documentos-transparencia/2024\_2025\_INFORME\_ECONOMICO.pdf](https://publish.realmadrid.com/content/dam/portals/realmadrid-com/es-es/core-content/assemblies/pages/generic-pages/el-club/transparencia/01-documentos-transparencia/2024_2025_INFORME_ECONOMICO.pdf).
- ---. Official announcements on Dani Carvajal (18 May 2026) and David Alaba (22 May 2026). *Realmadrid.com*, [www.realmadrid.com](https://www.realmadrid.com).
- Transfermarkt. “Injury History,” player pages, seasons 2023/24 to 2025/26. *Transfermarkt*, [www.transfermarkt.com](https://www.transfermarkt.com).
- UEFA. “Article 94: Squad Cost Rule.” *UEFA Club Licensing and Financial Sustainability Regulations*, 2025 ed., 11 Sept. 2025, [documents.uefa.com/r/UEFA-Club-Licensing-and-Financial-Sustainability-Regulations-2025/Article-94-Squad-cost-rule-Online](https://documents.uefa.com/r/UEFA-Club-Licensing-and-Financial-Sustainability-Regulations-2025/Article-94-Squad-cost-rule-Online).

The evaluation tables, the claim-to-source table and the scenario calculations are in the [appendix](appendix.md).
