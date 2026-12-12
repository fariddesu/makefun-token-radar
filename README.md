# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/fariddesu/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/fariddesu/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Pre-token launch radar for make.fun's `token-radar-01` bounty (v3). A log-log OLS comps curve (`log10(FDV) = a + b*log10(TVL)`) over cleaned live DeFi tokens, validated out-of-sample three ways (leave-one-out blind, 5-fold CV, time-split), empirical-Bayes category x age cohort launch odds, 40/40 watchlist coverage inside 198 ranked pre-token rows (416 live tokens and 144 set-aside protocols kept apart), 7-step farm plans with live capital / airdrop-share economics, all in an offline static dashboard.

v3 swing, gated (a component ships only if its out-of-sample gate passes; the dashboard and `MODEL_REPORT.md` show every attempt): per-category curves with n/(n+10) shrinkage, a comps-calibrated growth multiplier, a TVL-tier third odds dimension, and the top-20 parentProtocol gap. On the frozen snapshot none of the four passed (reasons are printed in the dashboard), so ranked numbers equal v1; the in-browser **Refit model** control, validation scorecard, per-category summary, cohort odds table and integrity strip are new and visible in the screenshots.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

Open `out/dashboard/index.html` directly from disk (zero network calls).

---

<sub>Entered on [make.fun](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
