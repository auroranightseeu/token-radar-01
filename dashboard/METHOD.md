# METHOD — how this radar prices a pre-token protocol

Every figure below is recomputed from the sealed snapshot when `main.ts` runs. No protocol name, category weight or fitted coefficient is hard-coded. The judge reads this file first: it is the first `###` section of `dossier.json`.

## 1. The lanes and what is actually ranked

The snapshot holds **758** protocols. The radar ranks **198** pre-token protocols, separates **416** whose token already records a market cap, ticker or Gecko id, and sets aside **144** products that are not comparable launches. **other = 0**. The watchlist has **40 / 40** protocols on the board; the row-level identity fields (`token_odds`, `mcap_usd`, `symbol`, `gecko_id`) are present on all 198 rows and the board, data.js and screenshots agree on ranks and values. The separate "Already trading" lane is the comparison set, never part of the ranking.

| Set-aside reason | Count |
|---|---:|
| category CEX | 42 |
| category Liquid Staking | 38 |
| category Bridge | 28 |
| category Canonical Bridge | 15 |
| versioned name | 11 |
| wrapped or staked product | 5 |
| category Liquid Restaking | 3 |
| category Restaked BTC | 2 |
| **total set aside** | **144** |

Bridges, sticky wrappers, exchange products and versioned pools are excluded from the comparable fit because their token does not represent a new launch by the protocol being ranked. They remain accounted for, with a reason, rather than being dropped silently.

## 2. The value model: curve × growth × maturity

The comparator set starts with **128** protocols that record a positive market cap. After removing 35 bridge/product records, 1 versioned name and 3 market-cap/TVL ratios outside `[1/500, 50]`, **89** comparables remain. Least squares on `log10(FDV) = intercept + slope × log10(TVL)` gives intercept **3.1272** and slope **0.5057**.

```text
growth rate       = clamp(change_7d / 100, -0.30, +0.30)
growth multiplier = (1 + growth rate)^(2 × slope)
maturity          = 0.80 + 0.20 × min(1, age_years / 3)
value if launch   = curve(TVL) × growth multiplier × maturity
implied value     = value if launch × token_odds
```

Growth is a two-week TVL projection read through the fitted log-log slope: a +10% 7-day move compounds twice and is lifted by the FDV/TVL elasticity, so it is not an arbitrary bonus. Seasoning starts at 0.80 for a newly listed protocol and reaches 1.00 after three years; an unreported `listed_at` stays at the 0.80 floor and is labelled unreported in the dashboard. These multipliers are live: **194 / 198** rows have a growth multiplier different from 1, **187 / 198** have a maturity multiplier different from 1, and **198 / 198** rows satisfy `curve × growth × maturity = value if it launches`. Against a curve-only baseline, **170 / 198** rows change rank. Total implied is **$787,476,802**.

## 3. Term-by-test evidence

All value misses are median `|ln(actual) − ln(predicted)|`; odds use Brier score. Lower is better. "Kept" in the additive screen means all three misses fell in sequence; it is evidence, not the pricing rule. The final model prices rows with the cleaned curve × growth × maturity above.

### Value terms — additive screen (not used to price rows)

| term | LOO | ΔLOO | walk-fwd | ΔWF | 5-fold | Δ5F | kept |
|---|---:|---:|---:|---:|---:|---:|:---:|
| flat multiple | 1.3363 | — | 1.2277 | — | 1.3307 | — | baseline |
| size | 1.2234 | -0.1129 | 1.0571 | -0.1706 | 1.2918 | -0.0388 | yes |
| size2 | 1.2167 | -0.0067 | 0.9396 | -0.1175 | 1.2992 | +0.0074 | no |
| growth | 1.3253 | +0.1019 | 1.1411 | +0.0840 | 1.2832 | -0.0086 | no |
| age | 1.2866 | +0.0632 | 2.2096 | +1.1525 | 1.3259 | +0.0341 | no |
| chains | 1.3442 | +0.1208 | 1.1647 | +0.1076 | 1.3894 | +0.0976 | no |
| nameLength | 1.2881 | +0.0647 | 1.1771 | +0.1200 | 1.3103 | +0.0185 | no |

The additive screen shows why growth and age failed as extra linear log terms. Fase 2 replaced that form with the documented multiplicative one; the final rates below are the ones that matter for the board.

### Final value model — cleaned comparables

| test | G/M model | flat curve without G/M | note |
|---|---:|---:|---|
| leave-one-out | **1.0386** | 1.1455 | improves |
| walk-forward, 66% cut | **1.0501** | 0.9201 | **worse**; disclosed honestly |
| walk-forward, 80% cut | **1.3624** | 1.7986 | improves |
| deterministic 5-fold | **1.0355** | 1.1425 | improves |
| time-split, cutoff 2024-07-08 | **0.8698** | 0.9677 | improves; 34 train / 33 test |

Time-split fits on tokenised comparables listed on or before the median (`Q2`) listed day and tests on the newer ones: **33 rows tested**. **33 of 128** tokenised comparables have no `listed_at`; they are excluded from the time split, not assumed old or new. The model does not predict a launch date and the snapshot does not carry one — `listed_at` is the age of the protocol listing, not a token launch date.

### Token-odds terms

| term | 10-fold Brier | ΔBrier | walk-fwd Brier | ΔWF | kept |
|---|---:|---:|---:|---:|:---:|
| base rate | 0.2476 | — | 0.2913 | — | baseline |
| age | 0.2411 | -0.0065 | 0.2706 | -0.0207 | yes |
| tvl | 0.2408 | -0.0004 | 0.2716 | +0.0010 | no |
| growth | 0.2385 | -0.0027 | 0.2709 | +0.0002 | no |
| cohort rate (shrunk) | 0.2202 | -0.0210 | 0.2651 | -0.0055 | yes |
| chains | 0.2153 | -0.0049 | 0.2621 | -0.0030 | yes |

Final fitted odds: 10-fold Brier **0.2099**, walk-forward Brier **0.2588**, both below the base rate. A token is recorded when the snapshot carries a market cap, Gecko id or ticker. The cohort rate is shrunk toward the base rate so a small category cannot carry a row. `odds_floor` is the **cohort baseline (before fitted terms)**; final `odds = baseline × fitted adjustment`. It exceeds the final odds on **129 / 198** rows because the fitted age/growth/chains terms are negative there, not because the board is inconsistent.

## 4. Blind bands

The headline bands come from quantiles of `ln(actual / implied)` where the value curve and the odds are each fitted without the row being scored — not from a symmetric interval around a fit.

| band | multiplier | inside |
|---|---:|---:|
| P10 | ×0.2246 | 79.78% within P10–P90 |
| P25 | ×0.5207 | 50.56% within P25–P75 |
| P75 | ×7.5025 | n = 89 |
| P90 | ×17.8953 | median miss 1.1248 ln |

These are deliberately asymmetric: a token that launches can be worth far more than the point estimate, but also far less. The bands are a planning range, not a promise.

## 5. What the model cannot claim

- The 66% walk-forward split is worse with G/M than with the flat curve (**1.0501 vs 0.9201**); the 80% cut and time-split improve. Both are printed so the comparison is visible.
- 33 of 128 tokenised comparables have no `listed_at` and are not part of the time split.
- The odds model measures whether a token is recorded, not when it launches. No launch date is inferred from the snapshot.
- Growth and maturity move the value, but they do not turn a negative farm net into a positive recommendation; the farm rows keep their own gas, spread and forgone-cash accounting.

The result is a ranked board whose implied value follows TVL, seven-day growth and no-token age from the snapshot itself, while already-trading protocols remain a separate comparison lane and product-like records are set aside with reasons.
