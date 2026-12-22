# Market screen and deal-feasibility rules, v1.1 (frozen 16 Dec 2026)

Purpose: estimate how realistic each candidate deal was **as of 1 June 2026**, so the shortlist is not limited to the players the press happened to link. The method follows the logic of a football-management transfer AI (will the club sell, will the player come, can we afford it), with rules written down before the backtest is scored.

Status: **frozen as v1.1 on 16 Dec 2026** (SHA-256 recorded), before the sealed outcome file is opened. Any later change is reported next to the original result, never instead of it.

Change log: v1 (16 Dec, draft) ranked screen candidates by feasibility × ability. v1.1 (16 Dec, decided by the author) ranks by feasibility × ability gain, to match the portfolio objective, which values quality gain over the current squad. The v1 ranking is reported alongside.

Disclosure: the AI research assistant (Claude) has been exposed to post-cutoff outcome information. To limit hindsight bias, every parameter below is a round, generic value taken from general transfer-market logic, not tuned on any player.

## 1. Universe (model-generated candidates)

- Source: Football Manager 26, database 26.2.0 (9 Mar 2026), via FMInside.
- Positions: right back (RB), centre back (CB), winger (W, left or right).
- Leagues: the top seven by UEFA coefficient at cutoff (England, Spain, Italy, Germany, France, Portugal, Netherlands).
- Age 19 to 29 on 1 July 2026.
- Current ability at or above the weakest remaining Real Madrid player at that position.
- Players already at Real Madrid are excluded.
- The top 4 per position by feasibility × ability gain (FM26 ability minus the position threshold) join the pool, labelled **"model-generated, not reported"**. Facts for these players are FM26 game data until checked against reporting.

## 2. Feasibility

`F = P(sell) × P(join) × A × R`, clipped to [0.02, 0.98]. Each factor marked (E) needs a logged pre-cutoff source; without one the factor stays neutral.

### P(sell): will the selling club let him go?

| Situation at cutoff | Base |
|---|---|
| Free agent on 1 July | 1.00 |
| Release clause binding by law (Spain, Portugal) and within budget | 0.95 |
| Reported clause elsewhere (not club-confirmed) | 0.80 |
| Contract ends 2027 (1 year left) | 0.80 |
| 2 years left | 0.55 |
| 3 years left | 0.40 |
| 4 or more years left | 0.30 |

Modifiers (E):
- Club says publicly "not for sale": × 0.30
- Club reported open to a sale: × 1.15
- **Factor 1, selling-club financial pressure** (reported need to sell, PSR/UEFA squad-cost pressure, debt): × 1.15
- **Factor 2, selling club without Champions League next season** (final league position known by cutoff): × 1.10

### P(join): will the player come?

| Situation | Base |
|---|---|
| Player at one of Europe's elite clubs (Bayern, Man City, Arsenal, Liverpool, PSG, Barcelona) | 0.55 |
| Any other club | 0.75 |

Modifiers (E):
- Player reported keen on Real Madrid: × 1.20
- Player reported keen to stay: × 0.70
- **Factor 3, rival buyers reported**: × 0.85 per credible rival, at most two
- **Factor 4, timing**: renewal with current club reported close × 0.70; deal depends on a clause window ending before 31 July (World Cup period) × 0.90

### A: affordability (budget B, default EUR 225m)

`fee_mid = (fee_low + fee_high) / 2`
- fee_mid ≤ 0.4·B: A = 1.0
- 0.4·B < fee_mid ≤ B: A = 1 − 0.8 × (fee_mid − 0.4·B) / (0.6·B)
- fee_mid > B: A = 0
- Real Madrid wage above EUR 15m gross: A × 0.90

### R: regulatory fit

- **Factor 5, regulatory fit**: LaLiga allows three non-EU players in the matchday squad. At cutoff the three slots are treated as occupied (Alexander-Arnold, Lunin, Endrick; ASSUMPTION based on nationality, Bellingham's status unverified). A non-EU signing therefore needs a departure: R = 0.30. EU player or EU status likely: R = 1.0. Unverified status: R = 0.65.
- Internal options (academy, buy-back, extension): P(sell) and P(join) set to 0.90 to 1.00 as recorded per row.

## 3. How it is used

- The workflow shows F next to quality and cost; it does not replace them. The portfolio objective stays `max Σ N_p·ΔQ_p + μΣ(R − BV) − λΣC`, now with expected value weighted by F.
- Sensitivity: results are reported with and without the five realism factors, and with the willingness modifiers switched off.
- Personality: FM personality labels for about 12 finalists may be read by the user from FMInside or his own FM26 (26.2), logged with date and version, and only used in the "with willingness" run.
