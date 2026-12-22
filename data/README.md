# Data

Inputs at the cutoff of 1 June 2026. The workflow reads them as one bundle: [`workflow/data/workflow_input_cutoff_2026-06-01_v1.1.json`](../workflow/data/workflow_input_cutoff_2026-06-01_v1.1.json).

| File | Content |
| --- | --- |
| `squad_cutoff_2026-06-01.csv` | Squad, contracts and status |
| `minutes_2025_26_realmadrid.csv` | Minutes in all competitions, 2025/26 |
| `need_scores.csv` | Need per position, built by `scripts/need_score.py` |
| `candidate_pool.csv` | Candidates and the first report linking them |
| `target_dossiers.csv` | Contract, fee range, wage range and sources per option |
| `qualitative_evidence_register.csv` | 47 dated evidence items (Q01 to Q47), paraphrased and linked |
| `quality_v1.1.csv` | Quality index per player and its parts |
| `financials_cutoff_2026-06-01.csv` | Club accounts and the LaLiga and UEFA limits |
| `sources/` | Primary (P) and secondary (S) sources |

Labels: FACT has a dated source, ESTIMATE is derived from sourced inputs, ASSUMPTION is a stated choice. Files use commas or semicolons as separators.
