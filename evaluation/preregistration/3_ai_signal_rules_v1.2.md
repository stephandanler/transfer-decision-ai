# Model rules v1.2: AI-extracted feasibility signals (written 17 Dec 2026, before Stage A was run)

Status: pre-registered; SHA-256 recorded before the first Stage A run.
Decided by the author: AI signals approved by him drive the main result; the hand-coded signals (feasibility_flags_cutoff.csv, v1.1) stay as the reference; both results are reported. Stage A runs once and its approved output is reused by every scenario run. API budget cap for the rebuild and evaluation: EUR 30.

## What the AI sets (8 signals per option)
| Signal | Values | Meaning (as of 1 June 2026) |
|---|---|---|
| not_for_sale | yes / no / unknown | Selling club has publicly ruled out a sale |
| open_to_sale | yes / no / unknown | Selling club is reported open to selling |
| fin_pressure | yes / no / unknown | Selling club is under reported financial pressure to sell |
| keen_rm | yes / no / unknown | Player is reported keen on a move to Real Madrid |
| keen_stay | yes / no / unknown | Player is reported keen to stay at his club |
| rivals | 0 / 1 / 2 / unknown | Number of named rival clubs reported as interested (2 = two or more) |
| renewal_close | yes / no / unknown | A contract renewal with his club is reported as close |
| window_short | yes / no / unknown | The deal is reported as time-critical (e.g. clause or buy-back deadline in June) |

Not set by the AI (structural facts, unchanged from v1.1): sell_case (contract or clause), no_ucl_next (league tables), elite_club (list), eu_status, internal_p, fees and wages.

## Mapping to the model (unchanged feasibility rules v1.1)
- yes -> 1, no -> 0, unknown -> 0 (no effect: the model's base rates apply). rivals unknown -> 0.
- A signal with confidence "low" counts as unknown.
- Every yes, and every rivals value above 0, needs at least one source id from the packet; otherwise it counts as unknown (enforced in code).
- Only dated items on or before 1 June 2026 enter a packet (same cutoff filter as the workflow).

## Approval
- Stage A lists every option-signal where the AI value (after the mapping above) differs from the hand-coded value.
- The author accepts all, or rejects listed items. A rejected item keeps the hand-coded value. Every decision is logged with name and time.
- The approved file (signals_approved_v1.json) is hashed and committed; Stage B embeds it.

## Reported results
1. v1.2 main: approved signals. 2. v1.2 pure AI: AI signals without human edits. 3. v1.1 reference: hand-coded signals.
Agreement of AI vs hand-coded signals is reported per signal (share equal; share of AI "unknown").

## Unchanged
Need, quality (v1.1.1), expected value, weights, budget and headroom constraints, judge 5% rule.
