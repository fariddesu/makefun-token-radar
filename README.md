# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/fariddesu/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/fariddesu/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Data-driven pre-token launch radar built for make.fun's `token-radar-01` bounty. Fits an OLS log-log comps curve (`log10(FDV) = intercept + slope * log10(TVL)`) over cleaned live DeFi tokens, validates out-of-sample three ways (5-fold CV, leave-one-out blind with asymmetric P10–P90 band, and time-split), computes empirical category × age cohort launch odds, covers 40/40 watchlist protocols across 198 ranked pre-token rows (separating 416 live tokens and 144 set-aside protocols), and generates concrete 7-step farm plans with live capital/airdrop-share economics in a static offline dashboard.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

Open `out/dashboard/index.html` directly from disk (zero network calls).

---

<sub>Entered on [make.fun](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
