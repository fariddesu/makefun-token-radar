# Token Radar v3 model report (snapshot as_of 2026-11-14, frozen kit input, zero fetches)

## Validation, v1 baseline (recomputed from the repo) vs v3

| metric | v1 | v3 | verdict |
|---|---|---|---|
| in-sample R2 | 0.2083 | 0.2083 | unchanged |
| LOO blind median miss | x2.950 | x2.950 | unchanged |
| 5-fold CV median miss | x2.887 | x2.887 | unchanged |
| time-split median miss (train <2025-01-01) | x2.211 | x2.211 | unchanged |

Curve: log10(FDV) = 3.1147 + 0.5025*log10(TVL), 101 of 128 comps.
Verdicts at $1,000 / 10% airdrop: FARM 10 / THIN 59 / SKIP 129. Ranked numbers are identical to v1 because no model swing passed its gate.

## Swing components and gates

- FELL BACK | Per-category curves + shrinkage n/(n+10) | gate: LOO median miss < v1 AND 5-fold, time-split not worse | NOT shipped: no category has n>=15 clean comps (largest is 14). Extras also rejected: n>=10 gives LOO x3.009 / 5f x3.101; pooled families give LOO x3.323 / 5f x3.101 (v1 x2.950 / x2.887). Global curve kept for every category.
- FELL BACK | Growth multiplier calibrated from comps | gate: |t| >= 2 on LOO-residual regression AND LOO improves | NOT shipped: fitted coefficient 0.165 (se 1.434, t=0.11, n=101) is not significant. Fixed +/-30% 2-week rule kept.
- FELL BACK | Launch odds third dimension (TVL tier) | gate: every shipped cell has >=10 protocols | NOT shipped: only 0 of 107 category x age x tier cells used by board rows hold >=10 protocols (largest cell n=9). Category x age odds kept.
- FELL BACK | Top-20 parentProtocol gap | gate: attribute parent TVL from frozen data or keep tag with reason | Kept OFF-WL tag on 6 top-20 rows (20 in all): the snapshot has no parentProtocol field or parent TVL, so nothing can be attributed without inventing data.
- SHIPPED | Refit control + integrity strip | gate: no ranked number changes | shipped: in-browser Refit (coefficients + held-out error) and integrity strip; board numbers identical to v1.

### Variants tried (median miss: LOO / 5-fold / time-split)

- v1 global curve: x2.950 / x2.887 / x2.211
- Per-category curves, n>=15 (spec): qualifying=[none] x2.950 / x2.887 / x2.211 -> FAIL
- Per-category curves, relaxed n>=10 (extra): qualifying=[Dexs, Lending] x3.009 / x3.101 / x2.211 -> FAIL
- Pooled category families, n>=15 (extra): qualifying=[Lending & CDP, Trading, Yield & Basis] x3.323 / x3.101 / x2.211 -> FAIL
- growth regression on LOO residuals: beta=0.165 se=1.434 t=0.11 n=101 (v1 implies 0.502); LOO with in-fold beta x2.861 vs x2.950; not significant, so the fixed rule stays
- odds TVL tier (<$15M, $15-50M, >=$50M): 0/107 board cells hold >=10 protocols, 0/203 cells overall, largest n=9

## Per-category curve summary (clean comps, shrink weight n/(n+10))

| category | n | raw slope | raw R2 | shrink w | status |
|---|---|---|---|---|---|
| Lending | 14 | 1.131 | 0.299 | 0.583 | global fallback (n<15) |
| Dexs | 11 | 1.776 | 0.319 | 0.524 | global fallback (n<15) |
| Liquid Staking | 9 | 0.571 | 0.542 | 0.474 | global fallback (n<15) |
| RWA | 9 | 0.392 | 0.502 | 0.474 | global fallback (n<15) |
| Yield | 8 | 1.019 | 0.638 | 0.444 | global fallback (n<15) |
| Basis Trading | 7 | 0.519 | 0.235 | 0.412 | global fallback (n<15) |
| Cross Chain Bridge | 4 | 0.333 | 0.061 | 0.286 | global fallback (n<15) |
| Yield Aggregator | 4 | 0.437 | 0.123 | 0.286 | global fallback (n<15) |

## Launch-odds cohort table, category x age (67 cells used by board rows; tokens/total -> smoothed odds, rows)

Risk Curators <1y: 2/22 -> 10.3% (20); Risk Curators 1-2y: 2/16 -> 13.3% (14); Dexs <1y: 9/20 -> 48.5% (11); Onchain Capital Allocator 1-2y: 3/14 -> 24.7% (11); Yield 1-2y: 4/13 -> 37.2% (9); Derivatives <1y: 2/11 -> 25.4% (9); Lending 1-2y: 8/15 -> 57.4% (7); Yield <1y: 4/10 -> 45.1% (6); RWA <1y: 3/9 -> 39.0% (6); Dexs 3y+: 7/12 -> 60.2% (5); Lending <1y: 6/11 -> 59.4% (5); RWA 1-2y: 6/11 -> 53.8% (5); Yield Aggregator 1-2y: 2/7 -> 38.8% (5); Onchain Capital Allocator <1y: 1/6 -> 24.4% (5); Basis Trading 1-2y: 8/12 -> 65.2% (4); RWA 2-3y: 3/7 -> 46.1% (4); Dexs 1-2y: 4/7 -> 60.3% (3); Basis Trading <1y: 3/6 -> 54.3% (3); Staking Pool 1-2y: 2/6 -> 39.2% (3); CDP <1y: 0/3 -> 26.3% (3); CDP 1-2y: 0/3 -> 26.3% (3); Lending 3y+: 17/19 -> 86.5% (2); Dexs 2-3y: 8/10 -> 76.0% (2); Lending 2-3y: 7/9 -> 76.2% (2); Onchain Capital Allocator 2-3y: 4/6 -> 54.4% (2); Derivatives 2-3y: 2/4 -> 47.6% (2); Chain unknown: 1/3 -> 39.0% (2); Derivatives 1-2y: 1/3 -> 40.1% (2); Yield Aggregator 2-3y: 1/3 -> 46.7% (2); Anchor BTC 1-2y: 0/2 -> 34.9% (2); Stablecoin Wrapper <1y: 0/2 -> 24.4% (2); Yield Aggregator <1y: 0/2 -> 37.8% (2); CDP 3y+: 5/6 -> 68.4% (1); RWA 3y+: 5/6 -> 70.7% (1); Indexes unknown: 4/5 -> 76.4% (1); Chain 2-3y: 1/3 -> 39.0% (1); Liquidity Manager 3y+: 2/3 -> 60.7% (1); Basis Trading 2-3y: 1/2 -> 57.2% (1); CDP 2-3y: 1/2 -> 47.3% (1); CDP unknown: 1/2 -> 47.3% (1); CeDeFi 2-3y: 1/2 -> 47.1% (1); Cross Chain Bridge <1y: 1/2 -> 62.5% (1); Leveraged Farming <1y: 1/2 -> 57.9% (1); Liquidity Manager <1y: 1/2 -> 54.2% (1); Restaking 1-2y: 1/2 -> 57.9% (1); CDP Manager unknown: 0/1 -> 42.6% (1); CeDeFi 1-2y: 0/1 -> 36.5% (1); Chain 1-2y: 0/1 -> 34.6% (1); Collateral Markets 2-3y: 0/1 -> 35.1% (1); Crypto Card Issuer unknown: 0/1 -> 42.6% (1); Decentralized BTC <1y: 0/1 -> 36.5% (1); Decentralized BTC 2-3y: 0/1 -> 36.5% (1); Dual-Token Stablecoin 1-2y: 0/1 -> 41.9% (1); Dual-Token Stablecoin 2-3y: 0/1 -> 41.9% (1); Farm <1y: 0/1 -> 37.3% (1); Farm 1-2y: 0/1 -> 37.3% (1); Governance Incentives <1y: 0/1 -> 42.6% (1); Insurance <1y: 0/1 -> 42.6% (1); Interest Rate Derivatives 1-2y: 0/1 -> 35.1% (1); Leveraged Farming 2-3y: 0/1 -> 49.5% (1); Liquidity Manager 2-3y: 0/1 -> 45.0% (1); OTC Marketplace 1-2y: 0/1 -> 35.1% (1); Payments unknown: 0/1 -> 47.9% (1); Prediction Market 2-3y: 0/1 -> 36.5% (1); Prediction Market 3y+: 0/1 -> 36.5% (1); Restaking <1y: 0/1 -> 49.5% (1); Uncollateralized Lending 1-2y: 0/1 -> 35.1% (1)

## Integrity strip

758 protocols = 198 ranked (40 watchlist + 158 early) + 416 live-token + 144 set aside.
Set aside: Centralized exchange (CEX) 42; Liquid Staking 38; Bridge 28; Canonical Bridge 15; Versioned pool listing 11; Wrapped or staked product of an existing traded asset 5; Liquid Restaking 3; Restaked BTC 2.
Watchlist 40/40 covered. 20 ranked rows at TVL >= $50M with no token are OFF-WL; top-20: #1 Sentora Curator, #7 Polymarket International, #9 CIAN Yield Layer, #14 Figure Markets Prime, #18 Defi Saver Asset Management, #20 BitFi Basis.
The watchlist drops any protocol with a DefiLlama parentProtocol. The snapshot carries no parentProtocol field and no parent TVL, so a parent cannot be attributed or its row restored from frozen data; these rows stay ranked but tagged OFF-WL and the 40/40 watchlist contract is unchanged.
