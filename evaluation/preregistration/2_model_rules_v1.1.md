# Model rules v1.1 (written 17 Dec 2026, before any v1.1 result was computed)

Status: pre-registered. SHA-256 recorded before the data collection and the first v1.1 run.
v1.0 (frozen 16 Dec 2026) stays in the report alongside v1.1.

## Why v1.1
The author's review on 16 Dec 2026:
1. Availability from one season's minutes mixes injury absence with rotation, benching and mid-season moves, and one long injury dominates a single season.
2. Quality was treated as constant over the contract, so a 21-year-old and a 29-year-old with the same rating counted the same.
Stated aim: the backtest is not meant to reproduce what Real Madrid actually did; nobody yet knows whether those choices were right. Rules below are chosen on principle, not on how they move the ranking.

## Rule 1: injury availability (replaces minutes-based availability in Q)
- Source: Transfermarkt injury history per player, entries starting before 1 Jun 2026.
- Seasons: 2023/24, 2024/25, 2025/26 (three seasons, so one long injury does not dominate).
- Season window: 1 Aug to 31 May (304 days). Days out per injury are clipped to the window of the season they fall in.
- Season availability = 1 - days out in window / 304. Player availability = simple mean of the three seasons.
- Only injuries and illness count. Suspensions, national-team absence, "rest" and non-selection do not count.
- If a player has no listed injuries in a season he was a professional at a senior club: availability 1.0 for that season. If the player was not yet a senior professional in a season, that season is dropped and the mean uses the remaining seasons (minimum one).
- Applied identically to options and incumbents.
- Robustness check kept: v1.0 minutes-based availability.

## Rule 2: age trajectory (quality averaged over the first three contract seasons)
- Source: Dendir, S. (2016) "When do soccer players peak? A note", Journal of Sports Analytics 2(2), 89-105, doi:10.3233/JSA-160021. Player fixed-effects model, quadratic specification, WhoScored ratings, four top European leagues 2010/11-2014/15.
- Curve per position: delta_rating(age) = b2 x [(age - peak)^2 - (age0 - peak)^2], with
  - wingers (W) use the forward estimates: peak 24.9, b2 = -0.006, rating SD 0.41;
  - full backs and centre backs (RB, CB) use the defender estimates: peak 26.5, b2 = -0.003, rating SD 0.28.
- age0 = age at 1 Jul 2026 minus 0.5 (midpoint of the 2025/26 season the ratings describe). Contract seasons k = 1, 2, 3 use midpoints age0 + k.
- Trajectory in standard deviations: T = mean over k of delta_rating / rating SD.
- Conversion to the quality scale: adjustment = T x SD of Q_fm over all players of that position in the input bundle (options and incumbents).
- Q_v1.1 = 0.7 x FM26 composite + 30 x injury availability + age adjustment.
- Applied identically to options and incumbents (the reference quality a signing must beat is age-adjusted too).
- Limits disclosed: the paper reports b2 to one significant figure, and full backs are pooled with centre backs. Sensitivity: curvature x0.5 and x1.5, and age adjustment off.

## Unchanged from v1.0
Need score, feasibility rules v1.1, expected-value objective, weights (lambda 0.05, mu 0.02), resale factors, budget and LaLiga headroom constraints, judge 5% rule.
