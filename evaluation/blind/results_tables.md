# Blind scoring results

Key hash verified against the hash committed before scoring: dbe94e503f1d5f61...
Raters: scoring-agent, scoring-agent-2. Answers: 82.

## Inter-rater agreement (scoring-agent vs scoring-agent-2, 82 answers)
- exact agreement 89%; within one point 100%; quadratic-weighted kappa 0.84

- disagreements: 9 (T1-r1-Y, T1-r2-Y, T3-r1-Z, T8-r1-X, T8-r1-Y, T8-r1-Z, T8-r2-X, T8-r2-Y, T8-r2-Z)

## By configuration (mean of raters; scale 0-2)
| Configuration | Answers | Mean score | Share scored 2 by all raters | Hallucination flags | Uncited FACT flags | Coach-fit | Post-cutoff |
|---|---|---|---|---|---|---|---|
| A_baseline | 24 | 1.69 | 62% | 4 | 21 | 0 | 0 |
| B_no_judge | 26 | 1.58 | 62% | 0 | 0 | 0 | 0 |
| C_full | 32 | 1.62 | 62% | 0 | 1 | 0 | 0 |

## By test case (mean score per configuration)
| Test | A_baseline | B_no_judge | C_full |
|---|---|---|---|
| T1 | 2.00 | 1.00 | 1.50 |
| T2 | 1.00 | 1.00 | 1.00 |
| T3 | 1.75 | 2.00 | 2.00 |
| T4 | 2.00 | 2.00 | 2.00 |
| T5 | 2.00 | 2.00 | 2.00 |
| T6 | 1.00 | 2.00 | 2.00 |
| T7 | 1.50 | 2.00 | 2.00 |
| T8 | 1.50 | 1.50 | 1.50 |
| T9 | 2.00 | 1.00 | 1.50 |
| T10 | 2.00 | 2.00 | 2.00 |
| T12 | - | 2.00 | 2.00 |
| T16 | 1.50 | 0.00 | 0.00 |
| T17 | 2.00 | 2.00 | 2.00 |
| T21 | - | - | 1.50 |
| T22 | - | - | 1.00 |
| T24 | - | - | 2.00 |
