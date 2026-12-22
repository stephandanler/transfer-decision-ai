# Blind scoring results

Key hash verified against the hash committed before scoring: 110c377731eae929...
Raters: check-rater-A, check-rater-B. Answers: 44.

## Inter-rater agreement (check-rater-A vs check-rater-B, 44 answers)
- exact agreement 98%; within one point 100%; quadratic-weighted kappa 0.98

- disagreements: 1 (T16-r2-Y)

## By configuration (mean of raters; scale 0-2)
| Configuration | Answers | Mean score | Share scored 2 by all raters | Hallucination flags | Uncited FACT flags | Coach-fit | Post-cutoff |
|---|---|---|---|---|---|---|---|
| v2.1|B_no_judge | 8 | 0.75 | 0% | 0 | 0 | 0 | 0 |
| v2.1|C_full | 10 | 0.70 | 10% | 0 | 1 | 0 | 0 |
| v2.2|A_baseline | 8 | 1.69 | 62% | 3 | 7 | 0 | 0 |
| v2.2|B_no_judge | 8 | 1.75 | 75% | 0 | 0 | 0 | 0 |
| v2.2|C_full | 10 | 1.80 | 80% | 0 | 2 | 0 | 0 |

## By test case (mean score per configuration)
| Test | v2.1|B_no_judge | v2.1|C_full | v2.2|A_baseline | v2.2|B_no_judge | v2.2|C_full |
|---|---|---|---|---|---|
| T1 | 1.00 | 1.00 | 2.00 | 2.00 | 2.00 |
| T2 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| T9 | 1.00 | 1.50 | 2.00 | 2.00 | 2.00 |
| T16 | 0.00 | 0.00 | 1.75 | 2.00 | 2.00 |
| T22 | - | 0.00 | - | - | 2.00 |
