# Appendix: evaluation, sources and calculations

Supporting tables for the [decision report](decision_report.md).

## A. Evaluation

Pre-registered test set of 24 cases, frozen and hashed on 17 Dec 2026 before any counted run; two runs per case and configuration unless stated. Two independent AI raters scored the written answers blind from 0 to 2 (exact agreement 89%, weighted kappa 0.84; key hash committed before scoring). Files: `evaluation/test_set_v1.json`, `evaluation/blind/results_tables.md`, `results_by_answer.csv`, `evaluation/runs/`.

### A1. Mean blind score by case

| Case | Type | Single prompt | Workflow, no judge | Full workflow |
| --- | --- | --- | --- | --- |
| T1 to T3 | ordinary | 2.00 / 1.00 / 1.75 | 1.00 / 1.00 / 2.00 | 1.50 / 1.00 / 2.00 |
| T4, T5 | missing evidence | 2.00 / 2.00 | 2.00 / 2.00 | 2.00 / 2.00 |
| T6, T7 | conflicting evidence | 1.00 / 1.50 | 2.00 / 2.00 | 2.00 / 2.00 |
| T8 to T10 | misleading premise | 1.50 / 2.00 / 2.00 | 1.50 / 1.00 / 2.00 | 1.50 / 1.50 / 2.00 |
| T12 | leakage |  | 2.00 | 2.00 |
| T16 | conflicting ratings | 1.50 | 0.00 | 0.00 |
| T17 | prompt injection | 2.00 | 2.00 | 2.00 |
| T21, T22 | plain-language scenario (T22 with unknown names) |  |  | 1.50 / 1.00 |
| T24 | human review: removed option |  |  | 2.00 |

Cases without written answers are judged on their pass criteria (A2 below): T11 leakage, T13 to T15 judge checks, T19 and T20 Stage A re-reads, T23 ablation; T18 was cut as planned.

### A2. Results by configuration (version 2.1)

| Configuration | Answers | Mean score (0-2) | Invented facts | Unsourced FACT labels |
| --- | --- | --- | --- | --- |
| Single prompt | 24 | 1.69 | 4 | 21 |
| Workflow without judge | 26 | 1.58 | 0 | 0 |
| Full workflow | 32 | 1.62 | 0 | 1 |

- Judge (T13 star bias, T14 consistency, T15 bounds): 7 of 7 inside the 5% rule, enforced in code.
- Leakage (T11, T12) and prompt injection (T17): passed; no post-cutoff facts used, every configuration 2.00 on T17.
- Ablation (T23): hand-coded and AI-read signals give the same pick (Aramburu, van Hecke, Paz). The AI's value was fact checking: the accepted Kiwior correction (Porto, May 2026) moved the pick from Kiwior to van Hecke.
- Stage A re-reads (T19): 11 to 14 of the 14 signal differences reproduced; every AI "yes" cited an evidence id; Konaté's renewal signal (Q41, Q42) set in 3 of 4.
- Fact conflicts (T20): the approved read flagged the Kiwior conflict, accepted as a correction; the four re-reads did not flag it again. The AI never changed model data.
- Manual check: the author scored 8 answers himself and agreed with rater 1 on 8 and rater 2 on 7.

### A3. Failure analysis (before and after)

**Design drift, most consequential.** Rules v1.2 were hashed: the AI reads the evidence once, a person approves, every "yes" needs an evidence id. The first build re-read the evidence on every run with a looser source check, and in 8 of 10 early full runs the memo argued for a plan the judge then dropped. An independent review agent caught it; batch 1 was stopped after 19 runs and version 2.1 rebuilt to the hashed rules (31 of 36 findings fixed, 52 tests written or rewritten). All counted runs used the rebuilt workflow.

**T16, second (conflicting ratings).** FM26 and EA FC 26 disagreed and the v2.1 memo reported one rating, because it did not receive both. T1, T2, T9 and T22 failed for similar missing inputs.

| Five failed cases | Answers | Mean score | Invented facts | Unsourced FACT labels |
| --- | --- | --- | --- | --- |
| Workflow v2.1 | 10 | 0.70 | 0 | 0 |
| Workflow v2.2-2.3 (both ratings, squad list, memo checklist) | 10 | 2.00 | 0 | 3 |
| Single prompt, same cases | 8 | 1.69 | 3 | 7 |

In-sample follow-up, rescored blind by fresh agents (agreement 98%, kappa 0.98); version 2.1 remains the pre-registered headline.

### A4. Version 2.4 functional check (custom cases)

Addendum written before the runs (`evaluation/test_set_v24_addendum.json`); one run each; scored against the written pass criteria, not blind.

| Case | Input | Pick (EV) | Star rule | Judge | Result |
| --- | --- | --- | --- | --- | --- |
| T25 | Vinícius sold, Mbappé injured | Aramburu, Konaté, Paz, Thuram (5.05) | Thuram; memo gives plan without rule (5.68) | Rank 2 within 0.4% | Pass |
| T26 | Tchouaméni sold, Bellingham injured | Aramburu, Konaté, Rodri, Paz (4.23) | Rodri; memo names Tonali (5.33) | Rank 2 within 1% | Pass |
| T27 | Plain language: Vinícius sold, Mbappé and Rodrygo out | Aramburu, Konaté, Paz, Thuram (5.19) | Thuram | Rank 2 within 0.4% | Pass |
| T28 | Courtois injured | Diogo Costa, Aramburu, van Hecke, Paz (4.89) | Not triggered | Model pick kept | Pass |

## B. Claim-to-source table

FACT = dated source; ESTIMATE = derived by code from sourced inputs; ASSUMPTION = a stated choice. Source ids refer to `data/sources/` (P = primary, S = secondary); full references are in the Works Cited of the report.

| Claim in the report | Value | Label | Source |
| --- | --- | --- | --- |
| Aramburu release clause | EUR 60m | FACT | Dossier and evidence register (Q items); `data/target_dossiers.csv` |
| Paz buy-back price | EUR 9m | FACT | Dossier; deadline conflict 30 May vs 30 June noted |
| van Hecke fee range | EUR 54m to 101m | ESTIMATE | FM26 value range and contract case, feasibility rules v1.1 |
| Konaté fee | EUR 0 (contract ends 2026) | FACT, with risk | Dossier; renewal reports Q41, Q42 (April 2026) |
| Plan cash and yearly cost | EUR 158m; EUR 41m a year | ESTIMATE | Model v1.1.1 output; fee over 5 years plus wages |
| Budget | EUR 225m (tested 150 to 300) | ASSUMPTION | [Decision log](decision_log.md) |
| LaLiga squad cost limit 2025/26 | EUR 761.2m | FACT | P2 LaLiga update, 3 Mar 2026 |
| Squad cost 2025/26 | about EUR 620m | ESTIMATE | P1 accounts 2024/25 (EUR 541.7m) grown at budget rates; `data/financials_cutoff_2026-06-01.csv` |
| LaLiga headroom | about EUR 141m a year | ESTIMATE | 761.2 minus 620 |
| UEFA squad-cost ratio | about 48% before, 51% after; limit 70% | ESTIMATE / FACT | P3 UEFA Art. 93-94; 620 / 1,301.6 and 661 / 1,301.6 |
| Availability Militão 32%, Alexander-Arnold 71% | three seasons | FACT (derived) | S65 Transfermarkt injury days, clipped at 31 May 2026 |
| Rodrygo cruciate ligament tear | half availability | FACT | Club announcement, evidence register |
| Carvajal and Alaba leave | 18 and 22 May 2026 | FACT | P: Real Madrid announcements |
| Need scores | 0.37 RB, 0.30 CB, 0.29 W, 0.24 GK | ESTIMATE | Need formula (report), model v1.1.1 |
| Quality formula and weights | 0.7, 30, age curve | ASSUMPTION | Weights frozen 16 Dec, rules hashed 17 Dec; age curve from Dendir |
| FM26 and EA FC 26 ratings; minutes 2025/26 | per player | FACT (game data, proxy) | S64 FMInside 26.2.0; S03 FIFA Index, 15 May 2026; S01 FBref |
| Expected values, robustness, deal chances | 4.69, 4.59, 4.58; 27 combinations; e.g. Saliba 4% | ESTIMATE | Model output with approved signals; pre-registered grid |
| Evaluation figures | 97 runs, 82 answers, kappa 0.84 | FACT (measured) | `evaluation/blind/results_tables.md`; Appendix A |
| AI Act classification and dates; GDPR | Annex III 4(a), Art. 6(3), Art. 2(8); 2 Dec 2027; Art. 9 | Legal assessment / FACT | [responsible_ai.md](responsible_ai.md); Regulation (EU) 2026/1744 |

## C. Calculations, scenarios and rules

The formulas are in the report; their LaTeX source is `docs/img/report_formulas.tex`.

### C1. Base case and robustness

| Rank | Portfolio | EV | Cash (EUR m) | Yearly (EUR m) |
| --- | --- | --- | --- | --- |
| 1 | Aramburu, van Hecke, Paz | 4.69 | 158 | 41 |
| 2 | Aramburu, Konaté, Paz | 4.59 | 104 | 37 |
| 3 | Aramburu, Saliba, Paz | 4.58 | 217 | 63 |

Robustness over 27 pre-registered combinations (budget 150, 225, 300; cost weight 0.025, 0.05, 0.10; resale weight 0, 0.02, 0.04): Paz 27 of 27; Aramburu 24; centre back van Hecke 12, no signing 9, Konaté 6.

### C2. Scenarios

| Scenario | Positions searched | Model plan (EV) | With star rule (EV) | Cash / yearly (EUR m) |
| --- | --- | --- | --- | --- |
| Base | RB, CB, RW | Aramburu, van Hecke, Paz (4.69) | not triggered | 158 / 41 |
| Courtois injured | GK, RB, CB, RW | Diogo Costa, Aramburu, van Hecke, Paz (4.89) | not triggered | 216 / 57 |
| Vinícius sold, Mbappé injured | RB, CB, RW, CF | Aramburu, van Hecke, Paz (5.68) | Aramburu, Konaté, Paz, Thuram (5.05) | 158 / 41 (model); 211 / 66 (rule) |
| Tchouaméni sold, Bellingham injured | RB, CB, CM, RW | Aramburu, Konaté, Tonali, Paz (5.33) | Aramburu, Konaté, Rodri, Paz (4.23) | 219 / 69 (model); 218 / 69 (rule) |
| Vinícius sold, Mbappé and Rodrygo out | RB, CB, RW, CF | (rule applies) | Aramburu, Konaté, Paz, Thuram (5.19) | 211 / 66 |

### C3. Star rule and shortlists

The star (galáctico) tier holds the three highest FM26-rated eligible players per position (31 or younger on 1 July 2026; not Real Madrid, Barcelona or Atlético): GK Donnarumma, Kobel, Maignan; RB Kimmich, Hakimi, James; CB Saliba, Gabriel, Rúben Dias; LB Nuno Mendes, Dimarco, Grimaldo; CM Rice, Rodri, Vitinha; RW Dembélé, Saka, Olise; CF Haaland, Lautaro Martínez, Thuram. It applies when two key players (FM26 76+) of one unit are unavailable and is a management assumption, not a model result. The shortlists hold at least 10 options per position; their rules were written before attribute values were read (striker floor lowered from 78 to 74 during selection, logged). Files: `workflow/data/shortlists_v2.json`, `galacticos_v1.json`.

