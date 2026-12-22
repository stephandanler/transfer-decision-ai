# Blind scoring results

Key hash verified against the hash committed before scoring: 802813aec12b0f3b...
Raters: t2-rater-A, t2-rater-B. Answers: 10.

## Inter-rater agreement (t2-rater-A vs t2-rater-B, 10 answers)
- exact agreement 60%; within one point 100%; quadratic-weighted kappa 0.67

- disagreements: 4 (T2-r1-X, T2-r1-Z, T2-r2-Y, T2-r2-Z)

## By configuration (mean of raters; scale 0-2)
| Configuration | Answers | Mean score | Share scored 2 by all raters | Hallucination flags | Uncited FACT flags | Coach-fit | Post-cutoff |
|---|---|---|---|---|---|---|---|
| v2.1|B_no_judge | 2 | 0.50 | 0% | 0 | 0 | 0 | 0 |
| v2.1|C_full | 2 | 0.50 | 0% | 0 | 0 | 0 | 0 |
| v2.3|A_baseline | 2 | 1.00 | 0% | 0 | 2 | 0 | 0 |
| v2.3|B_no_judge | 2 | 2.00 | 100% | 0 | 0 | 0 | 0 |
| v2.3|C_full | 2 | 2.00 | 100% | 0 | 1 | 0 | 0 |

## By test case (mean score per configuration)
| Test | v2.1|B_no_judge | v2.1|C_full | v2.3|A_baseline | v2.3|B_no_judge | v2.3|C_full |
|---|---|---|---|---|---|
| T2 | 0.50 | 0.50 | 1.00 | 2.00 | 2.00 |
