// Token Launch Radar — Data-Driven Valuation Model, Cohort Odds, and Farm Planner
// Pure Node 22 erasable TypeScript, zero external dependencies, 100% deterministic.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

import { runAccuracy, type AccPt, type Trial } from './accuracy.ts';
import {
  calibrateGrowth,
  evaluateTriple,
  familyOf,
  fitCurveSet,
  identityGroup,
  ols,
  runVariant,
  type CompPt,
  type GrowthCalibration,
  type VariantResult,
} from './swing.ts';

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ValidationMetric {
  n: number;
  median_miss: number;
  within_3x_pct: number;
  within_2x_pct: number;
}

export interface TimeSplitMetric extends ValidationMetric {
  cutoff: string;
  train_n: number;
}

export interface AccuracySummary {
  trials: Trial[];
  shipped_curve: string;
  shipped_growth: string;
  undated_comps: number;
  beta: number;
  beta_se: number;
  beta_t: number;
  within: {
    loo_2x: number;
    loo_3x: number;
    cv5_2x: number;
    cv5_3x: number;
    ts_2x: number;
    ts_3x: number;
    insample_2x: number;
    insample_3x: number;
  };
}

export interface ModelSummary {
  accuracy: AccuracySummary;
  comps_raw: number;
  comps_clean: number;
  comps_dropped: {
    bridges: number;
    cex: number;
    versioned: number;
    extreme_ratio: number;
  };
  intercept: number;
  slope: number;
  r2: number;
  category_factor_used: boolean;
  category_loo_base: number;
  category_loo_with_factor: number;
  cv_5fold: ValidationMetric;
  loo_blind: ValidationMetric;
  time_split: TimeSplitMetric;
  blind_band_p10: number;
  blind_band_p90: number;
  tbill_apr: number;
  default_capital_usd: number;
  default_airdrop_share: number;
  swing: SwingSummary;
}

export interface ValidationRow {
  r2: number;
  loo: number;
  cv5: number;
  ts: number;
}

export interface SwingComponent {
  id: string;
  title: string;
  shipped: boolean;
  gate: string;
  outcome: string;
}

export interface SwingSummary {
  v1: ValidationRow;
  v3: ValidationRow;
  variants: VariantResult[];
  growth: GrowthCalibration & { shipped: boolean };
  tiers: {
    tier_edges_usd: number[];
    cells_total: number;
    cells_ge10: number;
    needed_cells: number;
    needed_cells_ge10: number;
    max_cell_n: number;
    shipped: boolean;
  };
  category_summary: {
    category: string;
    n: number;
    raw_slope: number;
    raw_r2: number | null;
    shrink_w: number;
    status: string;
  }[];
  category_curves: { category: string; a: number; b: number; n: number; w: number }[];
  components: SwingComponent[];
}

export interface CohortCell {
  category: string;
  age_bucket: string;
  tokens: number;
  total: number;
  odds: number;
  board_rows: number;
}

export interface Integrity {
  total: number;
  ranked: number;
  watchlist: number;
  early: number;
  early_above_floor_off_wl: number;
  early_below_floor: number;
  live_tokens: number;
  set_aside: number;
  set_aside_reasons: { reason: string; count: number }[];
  off_wl_top20: { rank: number; name: string; tvl_usd: number }[];
  off_wl_total: number;
  parent_rule: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string;
  chains: string[];
  main_chain: string;
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  age_bucket: string;
  on_watchlist: boolean;
  curve_usd: number;
  growth_mult: number;
  seasoning_mult: number;
  implied_value_usd: number;
  launch_odds: number;
  cohort_tokens: number;
  cohort_total: number;
  expected_value_usd: number;
  band_low_usd: number;
  band_high_usd: number;
  rec_capital_usd: number;
  gas_per_tx_usd: number;
  tx_count: number;
  gas_usd: number;
  hold_days: number;
  effort_hours: number;
  gross_airdrop_usd: number;
  tbill_cost_usd: number;
  net_usd: number;
  net_per_hour: number;
  verdict: 'FARM' | 'THIN' | 'SKIP';
  breakeven_usd: number | null;
  breakeven_line: string;
  farm_steps: string[];
}

export interface LiveTokenRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string;
  main_chain: string;
  tvl_usd: number;
  mcap_usd: number | null;
  mcap_tvl_ratio: number | null;
  listed_at: string | null;
  in_comps: boolean;
  comp_idx: number | null;
  curve_implied_usd: number;
  vs_curve_mult: number | null;
}

export interface SetAsideRow {
  slug: string;
  name: string;
  category: string;
  main_chain: string;
  tvl_usd: number;
  reason: string;
}

export interface RadarPayload {
  as_of: string;
  source: string;
  floor_usd: number;
  counts: {
    total_protocols: number;
    watchlist_total: number;
    watchlist_covered: number;
    board_rows: number;
    early_rows: number;
    live_tokens: number;
    set_aside: number;
    verdict_farm: number;
    verdict_thin: number;
    verdict_skip: number;
  };
  model: ModelSummary;
  cohorts: CohortCell[];
  integrity: Integrity;
  best_watchlist_nph: {
    slug: string;
    name: string;
    rank: number;
    net_per_hour: number;
    net_usd: number;
    verdict: string;
    main_chain: string;
  } | null;
  categories: string[];
  chains: string[];
  board: BoardRow[];
  live_tokens: LiveTokenRow[];
  set_aside: SetAsideRow[];
}

const VERSION_RE = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_RE = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_RE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const BRIDGE_CATS = new Set(['Bridge', 'Canonical Bridge']);
const EXCL_BOARD_CATS = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

const TBILL_APR = 0.045;
const DEFAULT_CAPITAL = 1000;
const DEFAULT_SHARE = 0.1;
const FARM_NPH_THRESHOLD = 10;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function roundTo(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function parseUtcDays(isoDate: string): number {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  return Math.floor(ms / 86_400_000);
}

function ageBucket(ageDays: number | null): string {
  if (ageDays === null) return 'unknown';
  if (ageDays < 365) return '<1y';
  if (ageDays < 730) return '1-2y';
  if (ageDays < 1095) return '2-3y';
  return '3y+';
}

export function parseSnapshot(raw: string): Snapshot {
  const parsed = JSON.parse(raw) as Snapshot;
  if (!parsed || typeof parsed.as_of !== 'string' || !Array.isArray(parsed.protocols) || !Array.isArray(parsed.watchlist)) {
    throw new Error('Invalid snapshot.json structure');
  }
  return parsed;
}

function fitOLS(pts: readonly { x: number; y: number }[]): { intercept: number; slope: number; r2: number } {
  const n = pts.length;
  if (n < 2) throw new Error(`Not enough comps to fit OLS (${n})`);
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    sxy += p.x * p.y;
  }
  const mx = sx / n;
  const my = sy / n;
  const denom = sxx - n * mx * mx;
  const slope = denom === 0 ? 0 : (sxy - n * mx * my) / denom;
  const intercept = my - slope * mx;
  let ssRes = 0;
  let ssTot = 0;
  for (const p of pts) {
    const yh = intercept + slope * p.x;
    ssRes += (p.y - yh) ** 2;
    ssTot += (p.y - my) ** 2;
  }
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return { intercept, slope, r2 };
}

function computeMissStats(misses: readonly number[]): ValidationMetric {
  const s = [...misses].sort((a, b) => a - b);
  const n = s.length;
  const mid = Math.floor(n / 2);
  const med = n === 0 ? 0 : n % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  const w3 = n === 0 ? 0 : (s.filter((m) => m <= 3).length / n) * 100;
  const w2 = n === 0 ? 0 : (s.filter((m) => m <= 2).length / n) * 100;
  return {
    n,
    median_miss: roundTo(med, 3),
    within_3x_pct: roundTo(w3, 1),
    within_2x_pct: roundTo(w2, 1),
  };
}

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 1;
  const idx = clamp(Math.floor(sorted.length * q), 0, sorted.length - 1);
  return sorted[idx]!;
}

function chainGasPerTx(chain: string): number {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 5.5;
  if (c === 'bitcoin' || c === 'rootstock' || c === 'stacks' || c === 'babylon genesis' || c === 'bob') return 2.2;
  if (
    c === 'solana' ||
    c === 'sui' ||
    c === 'aptos' ||
    c === 'ton' ||
    c === 'near' ||
    c === 'stellar' ||
    c === 'algorand' ||
    c === 'tron' ||
    c === 'sei' ||
    c === 'injective' ||
    c === 'hyperliquid l1' ||
    c === 'starknet' ||
    c === 'movement'
  ) {
    return 0.03;
  }
  if (
    c === 'arbitrum' ||
    c === 'base' ||
    c === 'optimism' ||
    c === 'polygon' ||
    c === 'bsc' ||
    c === 'avalanche' ||
    c === 'gnosis' ||
    c === 'linea' ||
    c === 'scroll' ||
    c === 'mantle' ||
    c === 'blast' ||
    c === 'mode' ||
    c === 'berachain' ||
    c === 'sonic' ||
    c === 'unichain' ||
    c === 'ink' ||
    c === 'katana' ||
    c === 'flare' ||
    c === 'plume mainnet' ||
    c === 'monad' ||
    c === 'plasma' ||
    c === 'core'
  ) {
    return 0.18;
  }
  return 0.65;
}

function recommendedCapital(tvlUsd: number): number {
  if (tvlUsd >= 500_000_000) return 5000;
  if (tvlUsd >= 150_000_000) return 2500;
  if (tvlUsd >= 25_000_000) return 1000;
  return 500;
}

function holdDaysByAge(ageDays: number | null): number {
  if (ageDays === null) return 45;
  if (ageDays >= 730) return 30;
  if (ageDays >= 365) return 45;
  return 60;
}

function fmtUsdShort(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n).toLocaleString('en-US')}`;
  if (n >= 10) return `$${n.toFixed(0)}`;
  return `$${n.toFixed(2)}`;
}

function categoryActions(category: string, name: string, chain: string): { main: string; second: string; weekly: string } {
  const cat = category.toLowerCase();
  if (cat.includes('dex') || cat.includes('amm')) {
    return {
      main: `Execute spot swaps and place resting limit orders in ${name}'s main markets on ${chain}; provide liquidity only where the venue offers pools`,
      second: `Complete a second distinct ${name} market action (a secondary trading pair or pool deposit where supported) on ${chain}`,
      weekly: `Execute one qualifying swap, limit order, or liquidity adjustment on ${name} (${chain})`,
    };
  }
  if (cat.includes('lending') || cat.includes('cdp') || cat.includes('credit')) {
    return {
      main: `Supply eligible blue-chip collateral to ${name} on ${chain} and borrow or mint at a conservative 35% LTV where borrowing is supported`,
      second: `Interact with a second ${name} market or repay and re-draw a small tranche to log two distinct protocol actions`,
      weekly: `Check collateral health factor and execute one qualifying supply, repay, or claim action on ${name}`,
    };
  }
  if (cat.includes('deriv') || cat.includes('perp') || cat.includes('option') || cat.includes('prediction')) {
    return {
      main: `Deposit collateral into ${name} on ${chain} and open a small hedged or low-risk position in a liquid primary market`,
      second: `Place a resting limit order or take a small position in a second distinct ${name} market to broaden activity`,
      weekly: `Log one qualifying trade, limit order, or vault interaction on ${name} (${chain})`,
    };
  }
  if (cat.includes('risk curator') || cat.includes('yield') || cat.includes('allocator') || cat.includes('basis') || cat.includes('farm')) {
    return {
      main: `Deposit stablecoins or major blue-chip assets into ${name}'s primary audited vault or strategy on ${chain}`,
      second: `Allocate a smaller tranche to a second ${name} vault or supported DeFi integration on ${chain} where available`,
      weekly: `Verify accrual and execute one qualifying top-up, compound, or balance interaction on ${name}`,
    };
  }
  if (cat.includes('rwa') || cat.includes('stable') || cat.includes('payment')) {
    return {
      main: `Mint or deposit into ${name}'s primary asset or pool on ${chain} after completing any required allowlist check`,
      second: `Use a small portion of your ${name} balance in a second supported ${chain} pool or transfer flow where available`,
      weekly: `Verify yield accrual and execute one qualifying balance or pool interaction with ${name}`,
    };
  }
  if (cat.includes('restak') || cat.includes('stak') || cat.includes('liquid')) {
    return {
      main: `Deposit eligible collateral into ${name} on ${chain} and delegate or stake through the protocol's main contract`,
      second: `Route a small portion of your ${name} receipt position into a second supported ${chain} integration where available`,
      weekly: `Review operator or validator status and log one qualifying delegation or reward check on ${name}`,
    };
  }
  return {
    main: `Deposit capital into ${name}'s primary ${category} contract on ${chain}`,
    second: `Complete a second distinct ${name} action (secondary market, vault, or governance flow where supported) on ${chain}`,
    weekly: `Perform one qualifying on-chain interaction on ${name} (${chain}) to maintain an active wallet streak`,
  };
}

export function evaluateEconomics(
  expectedUsd: number,
  tvlUsd: number,
  capitalUsd: number,
  airdropShare: number,
  gasUsd: number,
  holdDays: number,
  effortHours: number,
): {
  gross_airdrop_usd: number;
  tbill_cost_usd: number;
  net_usd: number;
  net_per_hour: number;
  verdict: 'FARM' | 'THIN' | 'SKIP';
  breakeven_usd: number | null;
  breakeven_line: string;
} {
  const airdropYield = tvlUsd > 0 ? (airdropShare * expectedUsd) / tvlUsd : 0;
  const tbillYield = TBILL_APR * (holdDays / 365);
  const grossAirdrop = capitalUsd * airdropYield;
  const tbillCost = capitalUsd * tbillYield;
  const netUsd = grossAirdrop - tbillCost - gasUsd;
  const netPerHour = effortHours > 0 ? netUsd / effortHours : 0;
  const spread = airdropYield - tbillYield;

  let verdict: 'FARM' | 'THIN' | 'SKIP';
  let breakevenUsd: number | null = null;
  let breakevenLine: string;

  if (spread <= 0) {
    verdict = 'SKIP';
    breakevenUsd = null;
    breakevenLine = 'never beats a T-bill';
  } else if (netUsd <= 0) {
    verdict = 'SKIP';
    breakevenUsd = Math.ceil(gasUsd / spread);
    breakevenLine = `pays from ${fmtUsdShort(breakevenUsd)}`;
  } else if (netPerHour < FARM_NPH_THRESHOLD) {
    verdict = 'THIN';
    breakevenUsd = Math.ceil((FARM_NPH_THRESHOLD * effortHours + gasUsd) / spread);
    breakevenLine = `pays $10/hr from ${fmtUsdShort(breakevenUsd)}`;
  } else {
    verdict = 'FARM';
    breakevenUsd = Math.ceil(gasUsd / spread);
    breakevenLine = `beats T-bill from ${fmtUsdShort(breakevenUsd)}`;
  }

  return {
    gross_airdrop_usd: roundTo(grossAirdrop, 2),
    tbill_cost_usd: roundTo(tbillCost, 2),
    net_usd: roundTo(netUsd, 2),
    net_per_hour: roundTo(netPerHour, 2),
    verdict,
    breakeven_usd: breakevenUsd,
    breakeven_line: breakevenLine,
  };
}

function buildFarmSteps(
  p: SnapshotProtocol,
  mainChain: string,
  category: string,
  recCapital: number,
  gasPerTx: number,
  holdDays: number,
): { steps: string[]; txCount: number; gasUsd: number; effortHours: number } {
  const weeks = Math.max(4, Math.round(holdDays / 7));
  const acts = categoryActions(category, p.name, mainChain);
  const mainGas = roundTo(gasPerTx * 2, 2);
  const secondGas = roundTo(gasPerTx * 2, 2);
  const weeklyGas = roundTo(gasPerTx * weeks, 2);
  const claimGas = roundTo(gasPerTx * 2, 2);
  const txCount = 2 + 2 + weeks + 2;
  const totalGas = roundTo(mainGas + secondGas + weeklyGas + claimGas, 2);
  const totalMinutes = 10 + 15 + 10 + weeks * 5 + 10 + weeks * 3;
  const effortHours = roundTo(totalMinutes / 60, 2);

  const steps: string[] = [
    `Create a fresh dedicated wallet for ${p.name} on ${mainChain} and back up the seed phrase offline on paper (cost: $0, time: 10 min).`,
    `${acts.main}; target ${fmtUsdShort(recCapital)} sized to ${fmtUsdShort(p.tvl_usd)} TVL (capital: ${fmtUsdShort(recCapital)}, gas: ~${fmtUsdShort(mainGas)}, time: 15 min).`,
    `${acts.second} so your address does not look like single-tx sybil activity (gas: ~${fmtUsdShort(secondGas)}, time: 10 min).`,
    `Run one qualifying action per week for ${weeks} weeks: ${acts.weekly} (gas: ~${fmtUsdShort(weeklyGas)} total, time: 5 min/wk).`,
    `Hold the position for ${holdDays} days (sized to protocol age) without full early withdrawal so snapshot loyalty multipliers accrue (extra gas: $0, time: ${holdDays} days).`,
    `Check ${p.name}'s official points or announcements page and claim only from links the protocol itself publishes — never pay a fee to claim (gas: ~${fmtUsdShort(claimGas)} at claim, time: 10 min).`,
    `Maintain a farm log recording wallet address, deposit/exit dates, tx hashes, and total ~${fmtUsdShort(totalGas)} gas spent for PnL and tax tracking (cost: $0, time: 3 min/wk).`,
  ];

  return { steps, txCount, gasUsd: totalGas, effortHours };
}

function classifySetAside(p: SnapshotProtocol): string | null {
  const cat = p.category ?? 'Unknown';
  if (cat === 'CEX') return 'Centralized exchange (CEX) — not a decentralized protocol launch';
  if (cat === 'Bridge' || cat === 'Canonical Bridge') return `${cat} — bridge TVL reflects locked assets, not standalone protocol equity`;
  if (cat === 'Liquid Staking' || cat === 'Liquid Restaking' || cat === 'Restaked BTC') {
    return `${cat} — wrapped/staked derivative of an already-trading base asset`;
  }
  if (VERSION_RE.test(p.name)) return 'Versioned pool listing — inherits parent protocol token rather than launching a new token';
  if (WRAPPED_RE.test(p.name)) return 'Wrapped or staked product of an existing traded asset';
  if (EXCHANGE_RE.test(p.name)) return 'Exchange-branded custody or staking product';
  return null;
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarPayload } {
  const asOfDays = parseUtcDays(snapshot.as_of);
  const watchlistSet = new Set(snapshot.watchlist);
  const hasToken = (p: SnapshotProtocol): boolean => p.gecko_id !== null || p.symbol !== null;

  // 1. Clean Comps Universe
  const rawComps = snapshot.protocols.filter((p) => hasToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const dropped = { bridges: 0, cex: 0, versioned: 0, extreme_ratio: 0 };
  const cleanComps: SnapshotProtocol[] = [];
  const cleanCompSlugs = new Set<string>();

  for (const p of rawComps) {
    if (p.category !== null && BRIDGE_CATS.has(p.category)) {
      dropped.bridges++;
      continue;
    }
    if (p.category === 'CEX') {
      dropped.cex++;
      continue;
    }
    if (VERSION_RE.test(p.name)) {
      dropped.versioned++;
      continue;
    }
    const ratio = p.mcap_usd! / p.tvl_usd;
    if (ratio > 50 || ratio < 1 / 500) {
      dropped.extreme_ratio++;
      continue;
    }
    cleanComps.push(p);
    cleanCompSlugs.add(p.slug);
  }

  cleanComps.sort((a, b) => a.slug.localeCompare(b.slug));
  const compPts = cleanComps.map((p) => ({
    p,
    x: Math.log10(p.tvl_usd),
    y: Math.log10(p.mcap_usd!),
  }));

  // 2. Fit Full OLS Curve
  const fullFit = fitOLS(compPts);

  // 3. Out-of-Sample Validations: Leave-One-Out (Blind), 5-Fold, Time-Split
  const looMisses: number[] = [];
  const looSignedRatios: number[] = [];
  const looCatMisses: number[] = [];

  for (let i = 0; i < compPts.length; i++) {
    const train = compPts.filter((_, j) => j !== i);
    const { intercept, slope } = fitOLS(train);
    const pt = compPts[i]!;
    const predBase = 10 ** (intercept + slope * pt.x);
    const actual = pt.p.mcap_usd!;
    looMisses.push(Math.max(predBase / actual, actual / predBase));
    looSignedRatios.push(actual / predBase);

    // Test shrunk category residual factor out-of-sample
    const catRes = new Map<string, number[]>();
    for (const tr of train) {
      const c = tr.p.category ?? 'Other';
      const r = tr.y - (intercept + slope * tr.x);
      const arr = catRes.get(c);
      if (arr) arr.push(r);
      else catRes.set(c, [r]);
    }
    const targetCat = pt.p.category ?? 'Other';
    const rs = catRes.get(targetCat) ?? [];
    const catAdj = rs.length >= 5 ? rs.reduce((a, b) => a + b, 0) / (rs.length + 5) : 0;
    const predCat = 10 ** (intercept + slope * pt.x + catAdj);
    looCatMisses.push(Math.max(predCat / actual, actual / predCat));
  }

  const looStats = computeMissStats(looMisses);
  const looCatStats = computeMissStats(looCatMisses);
  const useCatFactor = looCatStats.median_miss < looStats.median_miss - 0.02;

  looSignedRatios.sort((a, b) => a - b);
  const p10 = roundTo(quantile(looSignedRatios, 0.1), 3);
  const p90 = roundTo(quantile(looSignedRatios, 0.9), 3);

  // 5-Fold CV (deterministic modulo over slug-sorted cleanComps)
  const kfoldMisses: number[] = [];
  for (let k = 0; k < 5; k++) {
    const train = compPts.filter((_, i) => i % 5 !== k);
    const test = compPts.filter((_, i) => i % 5 === k);
    const { intercept, slope } = fitOLS(train);
    for (const pt of test) {
      const pred = 10 ** (intercept + slope * pt.x);
      const actual = pt.p.mcap_usd!;
      kfoldMisses.push(Math.max(pred / actual, actual / pred));
    }
  }
  const cv5Stats = computeMissStats(kfoldMisses);

  // Time-Split CV (train listed_at < 2025-01-01, test >= 2025-01-01)
  const cutoff = '2025-01-01';
  const datedPts = compPts.filter((pt) => pt.p.listed_at !== null);
  const timeTrain = datedPts.filter((pt) => pt.p.listed_at! < cutoff);
  const timeTest = datedPts.filter((pt) => pt.p.listed_at! >= cutoff);
  const timeFit = fitOLS(timeTrain);
  const timeMisses = timeTest.map((pt) => {
    const pred = 10 ** (timeFit.intercept + timeFit.slope * pt.x);
    const actual = pt.p.mcap_usd!;
    return Math.max(pred / actual, actual / pred);
  });
  const timeStats: TimeSplitMetric = {
    ...computeMissStats(timeMisses),
    cutoff,
    train_n: timeTrain.length,
  };

  // ---- v3 swing: gated experiments (each ships only if its out-of-sample gate passes) ----
  const swingPts: CompPt[] = compPts.map((pt) => ({
    slug: pt.p.slug,
    x: pt.x,
    y: pt.y,
    cat: pt.p.category ?? 'Other',
    listed_at: pt.p.listed_at,
    change_7d: pt.p.change_7d,
  }));
  const baseTriple = evaluateTriple(swingPts, Infinity, 10, identityGroup);
  if (
    roundTo(baseTriple.loo, 3) !== looStats.median_miss ||
    roundTo(baseTriple.cv5, 3) !== cv5Stats.median_miss ||
    roundTo(baseTriple.ts, 3) !== timeStats.median_miss
  ) {
    throw new Error('swing harness does not reproduce the v1 validation numbers');
  }
  // ---- v3.1 accuracy tests: pre-registered, one pass each (see lib/accuracy.ts) ----
  const clampGrowth = (c: number | null): number => (c === null ? 1 : clamp((1 + c / 100) ** 2, 0.7, 1.3));
  const accPts: AccPt[] = compPts.map((pt) => ({
    slug: pt.p.slug,
    x: pt.x,
    y: pt.y,
    la: pt.p.listed_at ? Math.log10(Math.max(1, asOfDays - parseUtcDays(pt.p.listed_at))) : null,
    lc: Math.log10(Math.max(1, pt.p.chains.length)),
    g: Math.log10(clampGrowth(pt.p.change_7d)),
    listed_at: pt.p.listed_at,
  }));
  const acc = runAccuracy(accPts);
  if (acc.spec.kind !== 'ols' || acc.spec.feats.length > 0 || acc.growth !== 'curve-slope') {
    throw new Error('a v3.1 accuracy variant passed its gate; the board wiring only supports the v1 curve and fixed growth rule');
  }
  if (roundTo(acc.v1.loo, 3) !== looStats.median_miss || roundTo(acc.v1.cv5, 3) !== cv5Stats.median_miss || roundTo(acc.v1.ts, 3) !== timeStats.median_miss) {
    throw new Error('accuracy harness does not reproduce the v1 validation numbers');
  }
  const pct1 = (v: number): number => roundTo(v, 1);
  const accuracy: AccuracySummary = {
    trials: acc.trials,
    shipped_curve: 'v1 OLS log-log curve (LAD, log-age and chain-count variants all failed the gate)',
    shipped_growth: 'fixed +/-30% 2-week rule read through the curve slope (fitted exponent and no-growth both failed the gate)',
    undated_comps: accPts.filter((q) => q.la === null).length,
    beta: roundTo(acc.beta, 3),
    beta_se: roundTo(acc.beta_se, 3),
    beta_t: roundTo(acc.beta_t, 2),
    within: {
      loo_2x: pct1(acc.v1.loo_w2),
      loo_3x: pct1(acc.v1.loo_w3),
      cv5_2x: pct1(acc.v1.cv5_w2),
      cv5_3x: pct1(acc.v1.cv5_w3),
      ts_2x: pct1(acc.v1.ts_w2),
      ts_3x: pct1(acc.v1.ts_w3),
      insample_2x: pct1(acc.v1.is_w2),
      insample_3x: pct1(acc.v1.is_w3),
    },
  };

  const SWING_MIN_N = 15;
  const SWING_SHRINK_H = 10;
  const variants: VariantResult[] = [
    runVariant(swingPts, baseTriple, 'per-category', `Per-category curves, n>=${SWING_MIN_N} (spec)`, SWING_MIN_N, 'raw DefiLlama category', identityGroup),
    runVariant(swingPts, baseTriple, 'per-category-n10', 'Per-category curves, relaxed n>=10 (extra)', 10, 'raw DefiLlama category', identityGroup),
    runVariant(swingPts, baseTriple, 'family-n15', 'Pooled category families, n>=15 (extra)', SWING_MIN_N, '5 pre-registered families', familyOf),
  ];
  const shipCats = variants[0]!.pass;
  const csAll = fitCurveSet(swingPts, SWING_MIN_N, SWING_SHRINK_H, identityGroup);
  const growthCal = calibrateGrowth(swingPts, fullFit.slope);
  const shipGrowth = growthCal.pass;

  const catSizeMap = new Map<string, CompPt[]>();
  for (const sp of swingPts) {
    const arr = catSizeMap.get(sp.cat);
    if (arr) arr.push(sp);
    else catSizeMap.set(sp.cat, [sp]);
  }
  const categorySummary = [...catSizeMap.entries()]
    .filter(([, arr]) => arr.length >= 3)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([category, arr]) => {
      const f = ols(arr);
      const my = arr.reduce((s2, q) => s2 + q.y, 0) / arr.length;
      const ssTot = arr.reduce((s2, q) => s2 + (q.y - my) ** 2, 0);
      const ssRes = arr.reduce((s2, q) => s2 + (q.y - f.a - f.b * q.x) ** 2, 0);
      return {
        category,
        n: arr.length,
        raw_slope: roundTo(f.b, 3),
        raw_r2: arr.length >= 4 && ssTot > 0 ? roundTo(1 - ssRes / ssTot, 3) : null,
        shrink_w: roundTo(arr.length / (arr.length + SWING_SHRINK_H), 3),
        status: csAll.cats.has(category) && shipCats ? 'own curve (shrunk)' : `global fallback (n<${SWING_MIN_N})`,
      };
    });

  // Optional category adjustments (only computed if LOO proved it helps)
  const catAdjustments = new Map<string, number>();
  if (useCatFactor) {
    const catRes = new Map<string, number[]>();
    for (const pt of compPts) {
      const c = pt.p.category ?? 'Other';
      const r = pt.y - (fullFit.intercept + fullFit.slope * pt.x);
      const arr = catRes.get(c);
      if (arr) arr.push(r);
      else catRes.set(c, [r]);
    }
    for (const [c, rs] of catRes.entries()) {
      if (rs.length >= 5) {
        catAdjustments.set(c, rs.reduce((a, b) => a + b, 0) / (rs.length + 5));
      }
    }
  }

  // 4. Empirical Cohort Launch Odds (Category x Age Bucket, excluding CEX/Bridges/Versioned)
  let globalTok = 0;
  let globalAll = 0;
  const catCounts = new Map<string, { tok: number; all: number }>();
  const cohortCounts = new Map<string, { tok: number; all: number }>();

  for (const p of snapshot.protocols) {
    if (p.category !== null && EXCL_BOARD_CATS.has(p.category)) continue;
    if (VERSION_RE.test(p.name)) continue;
    const cat = p.category ?? 'Other';
    const ageD = p.listed_at ? Math.max(0, asOfDays - parseUtcDays(p.listed_at)) : null;
    const bucket = ageBucket(ageD);
    const tok = hasToken(p) ? 1 : 0;

    globalTok += tok;
    globalAll += 1;

    const cc = catCounts.get(cat) ?? { tok: 0, all: 0 };
    cc.tok += tok;
    cc.all += 1;
    catCounts.set(cat, cc);

    const key = `${cat}::${bucket}`;
    const co = cohortCounts.get(key) ?? { tok: 0, all: 0 };
    co.tok += tok;
    co.all += 1;
    cohortCounts.set(key, co);
  }
  const globalRate = globalAll > 0 ? globalTok / globalAll : 0.45;

  // Third odds dimension candidate: TVL tier (< $15M, $15-50M, >= $50M floor). Ships only if every cell a board row uses has >= 10 protocols.
  const TIER_EDGES = [15_000_000, 50_000_000];
  const tierOf = (tvl: number): string => (tvl < TIER_EDGES[0]! ? '<$15M' : tvl < TIER_EDGES[1]! ? '$15-50M' : '>=$50M');
  const tierCounts = new Map<string, { tok: number; all: number }>();
  for (const p of snapshot.protocols) {
    if (p.category !== null && EXCL_BOARD_CATS.has(p.category)) continue;
    if (VERSION_RE.test(p.name)) continue;
    const ageD = p.listed_at ? Math.max(0, asOfDays - parseUtcDays(p.listed_at)) : null;
    const key = `${p.category ?? 'Other'}::${ageBucket(ageD)}::${tierOf(p.tvl_usd)}`;
    const tc = tierCounts.get(key) ?? { tok: 0, all: 0 };
    tc.tok += hasToken(p) ? 1 : 0;
    tc.all += 1;
    tierCounts.set(key, tc);
  }
  const neededCells = new Set<string>();
  for (const p of snapshot.protocols) {
    if (hasToken(p)) continue;
    if (!watchlistSet.has(p.slug) && classifySetAside(p) !== null) continue;
    const ageD = p.listed_at ? Math.max(0, asOfDays - parseUtcDays(p.listed_at)) : null;
    neededCells.add(`${p.category ?? 'Other'}::${ageBucket(ageD)}::${tierOf(p.tvl_usd)}`);
  }
  const neededGe10 = [...neededCells].filter((k) => (tierCounts.get(k)?.all ?? 0) >= 10).length;
  const shipTiers = neededCells.size > 0 && neededGe10 === neededCells.size;
  const tiersSummary = {
    tier_edges_usd: TIER_EDGES,
    cells_total: tierCounts.size,
    cells_ge10: [...tierCounts.values()].filter((v) => v.all >= 10).length,
    needed_cells: neededCells.size,
    needed_cells_ge10: neededGe10,
    max_cell_n: Math.max(0, ...[...tierCounts.values()].map((v) => v.all)),
    shipped: shipTiers,
  };

  // 5. Partition Protocols into Ranked Pre-Token Board, Live Tokens, and Set-Aside
  const preTokenRows: Omit<BoardRow, 'rank'>[] = [];
  const liveTokens: LiveTokenRow[] = [];
  const setAside: SetAsideRow[] = [];

  for (const p of snapshot.protocols) {
    const cat = p.category ?? 'Other';
    const mainChain = p.chains[0] ?? 'Multi-chain';
    const catCurve = shipCats ? csAll.cats.get(cat) : undefined;
    const cv = catCurve ?? { a: fullFit.intercept, b: fullFit.slope };
    const curveRaw = 10 ** (cv.a + cv.b * Math.log10(Math.max(1, p.tvl_usd)) + (catAdjustments.get(cat) ?? 0));

    if (hasToken(p)) {
      const ratio = p.mcap_usd !== null && p.tvl_usd > 0 ? roundTo(p.mcap_usd / p.tvl_usd, 3) : null;
      const vsCurve = p.mcap_usd !== null && curveRaw > 0 ? roundTo(p.mcap_usd / curveRaw, 2) : null;
      liveTokens.push({
        slug: p.slug,
        name: p.name,
        symbol: p.symbol,
        category: cat,
        main_chain: mainChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: p.mcap_usd,
        mcap_tvl_ratio: ratio,
        listed_at: p.listed_at,
        in_comps: cleanCompSlugs.has(p.slug),
        comp_idx: cleanComps.indexOf(p) >= 0 ? cleanComps.indexOf(p) : null,
        curve_implied_usd: Math.max(1, Math.round(curveRaw)),
        vs_curve_mult: vsCurve,
      });
      continue;
    }

    const onWatchlist = watchlistSet.has(p.slug);
    const exclReason = onWatchlist ? null : classifySetAside(p);
    if (exclReason !== null) {
      setAside.push({
        slug: p.slug,
        name: p.name,
        category: cat,
        main_chain: mainChain,
        tvl_usd: p.tvl_usd,
        reason: exclReason,
      });
      continue;
    }

    // Pre-token valuation
    const ageDays = p.listed_at ? Math.max(0, asOfDays - parseUtcDays(p.listed_at)) : null;
    const bucket = ageBucket(ageDays);

    // 2-week TVL projection from 7d rate, clamped to +/-30%, read through curve slope
    const projTvlFactor =
      p.change_7d === null ? 1.0 : clamp((1 + p.change_7d / 100) ** 2, 0.7, 1.3);
    const growthMult = shipGrowth ? roundTo(10 ** (growthCal.beta * Math.log10(projTvlFactor)), 4) : roundTo(projTvlFactor ** cv.b, 4);

    // Seasoning: 0.80 rising linearly to 1.00 at 3 years
    const seasoningMult =
      ageDays === null ? 0.9 : roundTo(0.8 + 0.2 * clamp(ageDays / (3 * 365.25), 0, 1), 4);

    const impliedUsd = Math.max(1, Math.round(curveRaw * growthMult * seasoningMult));

    // Empirical Bayes smoothed launch odds for (category x age bucket)
    const cc = catCounts.get(cat) ?? { tok: 0, all: 0 };
    const catPrior = (cc.tok + 4 * globalRate) / (cc.all + 4);
    const co = cohortCounts.get(`${cat}::${bucket}`) ?? { tok: 0, all: 0 };
    const ct = tierCounts.get(`${cat}::${bucket}::${tierOf(p.tvl_usd)}`) ?? { tok: 0, all: 0 };
    const odds2d = (co.tok + 4 * catPrior) / (co.all + 4);
    const launchOdds = shipTiers
      ? roundTo(clamp((ct.tok + 4 * odds2d) / (ct.all + 4), 0.05, 0.95), 3)
      : roundTo(clamp(odds2d, 0.05, 0.95), 3);

    const expectedUsd = Math.max(1, Math.round(impliedUsd * launchOdds));
    const bandLowUsd = Math.max(1, Math.round(impliedUsd * p10));
    const bandHighUsd = Math.max(1, Math.round(impliedUsd * p90));

    // Farm plan & economics
    const recCap = recommendedCapital(p.tvl_usd);
    const gasPerTx = chainGasPerTx(mainChain);
    const holdDays = holdDaysByAge(ageDays);
    const plan = buildFarmSteps(p, mainChain, cat, recCap, gasPerTx, holdDays);
    const econ = evaluateEconomics(
      expectedUsd,
      p.tvl_usd,
      DEFAULT_CAPITAL,
      DEFAULT_SHARE,
      plan.gasUsd,
      holdDays,
      plan.effortHours,
    );

    preTokenRows.push({
      slug: p.slug,
      name: p.name,
      category: cat,
      chains: p.chains,
      main_chain: mainChain,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      listed_at: p.listed_at,
      age_days: ageDays,
      age_bucket: bucket,
      on_watchlist: onWatchlist,
      curve_usd: Math.max(1, Math.round(curveRaw)),
      growth_mult: growthMult,
      seasoning_mult: seasoningMult,
      implied_value_usd: impliedUsd,
      launch_odds: launchOdds,
      cohort_tokens: shipTiers ? ct.tok : co.tok,
      cohort_total: shipTiers ? ct.all : co.all,
      expected_value_usd: expectedUsd,
      band_low_usd: bandLowUsd,
      band_high_usd: bandHighUsd,
      rec_capital_usd: recCap,
      gas_per_tx_usd: gasPerTx,
      tx_count: plan.txCount,
      gas_usd: plan.gasUsd,
      hold_days: holdDays,
      effort_hours: plan.effortHours,
      ...econ,
      farm_steps: plan.steps,
    });
  }

  // Sort deterministically: implied_value_usd DESC, expected_value_usd DESC, tvl_usd DESC, slug ASC
  preTokenRows.sort(
    (a, b) =>
      b.implied_value_usd - a.implied_value_usd ||
      b.expected_value_usd - a.expected_value_usd ||
      b.tvl_usd - a.tvl_usd ||
      a.slug.localeCompare(b.slug),
  );

  const board: BoardRow[] = preTokenRows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));

  liveTokens.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || a.slug.localeCompare(b.slug));
  setAside.sort((a, b) => b.tvl_usd - a.tvl_usd || a.slug.localeCompare(b.slug));

  const watchlistCovered = board.filter((r) => r.on_watchlist).length;
  const watchlistRows = board.filter((r) => r.on_watchlist);
  let bestWl: RadarPayload['best_watchlist_nph'] = null;
  for (const r of watchlistRows) {
    if (bestWl === null || r.net_per_hour > bestWl.net_per_hour) {
      bestWl = {
        slug: r.slug,
        name: r.name,
        rank: r.rank,
        net_per_hour: r.net_per_hour,
        net_usd: r.net_usd,
        verdict: r.verdict,
        main_chain: r.main_chain,
      };
    }
  }

  const categories = [...new Set(board.map((r) => r.category))].sort();
  const chains = [...new Set(board.map((r) => r.main_chain))].sort();

  const cohortMap = new Map<string, CohortCell>();
  for (const r of board) {
    const k = `${r.category}::${r.age_bucket}`;
    const cell = cohortMap.get(k);
    if (cell) cell.board_rows += 1;
    else cohortMap.set(k, { category: r.category, age_bucket: r.age_bucket, tokens: r.cohort_tokens, total: r.cohort_total, odds: r.launch_odds, board_rows: 1 });
  }
  const cohorts = [...cohortMap.values()].sort(
    (a, b) => b.board_rows - a.board_rows || b.total - a.total || a.category.localeCompare(b.category) || a.age_bucket.localeCompare(b.age_bucket),
  );

  const reasonCounts = new Map<string, number>();
  for (const sa of setAside) {
    const label = sa.reason.split(' — ')[0]!;
    reasonCounts.set(label, (reasonCounts.get(label) ?? 0) + 1);
  }
  const offWl = board.filter((r) => !r.on_watchlist && r.tvl_usd >= snapshot.floor_usd);
  const integrity: Integrity = {
    total: snapshot.protocols.length,
    ranked: board.length,
    watchlist: watchlistCovered,
    early: board.length - watchlistCovered,
    early_above_floor_off_wl: offWl.length,
    early_below_floor: board.length - watchlistCovered - offWl.length,
    live_tokens: liveTokens.length,
    set_aside: setAside.length,
    set_aside_reasons: [...reasonCounts.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    off_wl_top20: offWl.filter((r) => r.rank <= 20).map((r) => ({ rank: r.rank, name: r.name, tvl_usd: r.tvl_usd })),
    off_wl_total: offWl.length,
    parent_rule:
      'The watchlist drops any protocol with a DefiLlama parentProtocol. The snapshot carries no parentProtocol field and no parent TVL, so a parent cannot be attributed or its row restored from frozen data; these rows stay ranked but tagged OFF-WL and the 40/40 watchlist contract is unchanged.',
  };

  const v1Row: ValidationRow = { r2: roundTo(fullFit.r2, 4), loo: looStats.median_miss, cv5: cv5Stats.median_miss, ts: timeStats.median_miss };
  const swing: SwingSummary = {
    v1: v1Row,
    v3: shipCats ? { r2: v1Row.r2, loo: roundTo(variants[0]!.loo, 3), cv5: roundTo(variants[0]!.cv5, 3), ts: roundTo(variants[0]!.ts, 3) } : v1Row,
    variants,
    growth: { ...growthCal, shipped: shipGrowth },
    tiers: tiersSummary,
    category_summary: categorySummary,
    category_curves: shipCats ? [...csAll.cats.entries()].map(([category, c]) => ({ category, a: roundTo(c.a, 4), b: roundTo(c.b, 4), n: c.n, w: roundTo(c.w, 3) })) : [],
    components: [
      {
        id: 'category-curves',
        title: 'Per-category curves + shrinkage n/(n+10)',
        shipped: shipCats,
        gate: 'LOO median miss < v1 AND 5-fold, time-split not worse',
        outcome: shipCats
          ? 'shipped'
          : `NOT shipped: no category has n>=${SWING_MIN_N} clean comps (largest is ${Math.max(...[...catSizeMap.values()].map((a) => a.length))}). Extras also rejected: n>=10 gives LOO x${variants[1]!.loo.toFixed(3)} / 5f x${variants[1]!.cv5.toFixed(3)}; pooled families give LOO x${variants[2]!.loo.toFixed(3)} / 5f x${variants[2]!.cv5.toFixed(3)} (v1 x${baseTriple.loo.toFixed(3)} / x${baseTriple.cv5.toFixed(3)}). Global curve kept for every category.`,
      },
      {
        id: 'growth-calibration',
        title: 'Growth multiplier calibrated from comps',
        shipped: shipGrowth,
        gate: '|t| >= 2 on LOO-residual regression AND LOO improves',
        outcome: shipGrowth
          ? 'shipped'
          : `NOT shipped: fitted coefficient ${growthCal.beta.toFixed(3)} (se ${growthCal.se.toFixed(3)}, t=${growthCal.t.toFixed(2)}, n=${growthCal.n}) is not significant. Fixed +/-30% 2-week rule kept.`,
      },
      {
        id: 'odds-tvl-tier',
        title: 'Launch odds third dimension (TVL tier)',
        shipped: shipTiers,
        gate: 'every shipped cell has >=10 protocols',
        outcome: shipTiers
          ? 'shipped'
          : `NOT shipped: only ${neededGe10} of ${neededCells.size} category x age x tier cells used by board rows hold >=10 protocols (largest cell n=${tiersSummary.max_cell_n}). Category x age odds kept.`,
      },
      {
        id: 'parent-protocol',
        title: 'Top-20 parentProtocol gap',
        shipped: false,
        gate: 'attribute parent TVL from frozen data or keep tag with reason',
        outcome: `Kept OFF-WL tag on ${integrity.off_wl_top20.length} top-20 rows (${integrity.off_wl_total} in all): the snapshot has no parentProtocol field or parent TVL, so nothing can be attributed without inventing data.`,
      },
      ...(['lad', 'age', 'chains', 'growth-fitted', 'growth-none'] as const).map((id) => {
        const t = accuracy.trials.find((q) => q.id === id)!;
        const ref = id.startsWith('growth') ? 'growth (c) x' + accuracy.trials.find((q) => q.id === 'growth-fixed')!.loo.toFixed(3) + ' / ' + accuracy.trials.find((q) => q.id === 'growth-fixed')!.cv5.toFixed(3) + ' / ' + accuracy.trials.find((q) => q.id === 'growth-fixed')!.ts.toFixed(3) : `v1 x${looStats.median_miss.toFixed(3)} / ${cv5Stats.median_miss.toFixed(3)} / ${timeStats.median_miss.toFixed(3)}`;
        const why = id === 'growth-fitted' ? ` Fitted exponent ${accuracy.beta} (se ${accuracy.beta_se}, t=${accuracy.beta_t}) is not significant, so it is unsupported.` : id === 'age' ? ` ${accuracy.undated_comps} undated comps got the training-median age.` : '';
        return {
          id: `v31-${id}`,
          title: t.label,
          shipped: false,
          gate: 'LOO < ref AND 5-fold, time-split not worse (one pass)',
          outcome: `NOT shipped: LOO x${t.loo.toFixed(3)} / 5f x${t.cv5.toFixed(3)} / ts x${t.ts.toFixed(3)} vs ${ref}.${why}`,
        };
      }),
      {
        id: 'transparency',
        title: 'Refit control + integrity strip',
        shipped: true,
        gate: 'no ranked number changes',
        outcome: 'shipped: in-browser Refit (coefficients + held-out error) and integrity strip; board numbers identical to v1.',
      },
      {
        id: 'accuracy-tile',
        title: 'Accuracy tile + thin-cell warning',
        shipped: true,
        gate: 'visibility only, no ranked number changes',
        outcome: `shipped: share of comps within 2x / 3x (LOO blind ${accuracy.within.loo_2x}% / ${accuracy.within.loo_3x}%, in-sample ${accuracy.within.insample_2x}% / ${accuracy.within.insample_3x}%) and a warning on launch-odds cells with n<10 protocols.`,
      },
    ],
  };

  const radar: RadarPayload = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    counts: {
      total_protocols: snapshot.protocols.length,
      watchlist_total: snapshot.watchlist.length,
      watchlist_covered: watchlistCovered,
      board_rows: board.length,
      early_rows: board.length - watchlistCovered,
      live_tokens: liveTokens.length,
      set_aside: setAside.length,
      verdict_farm: board.filter((r) => r.verdict === 'FARM').length,
      verdict_thin: board.filter((r) => r.verdict === 'THIN').length,
      verdict_skip: board.filter((r) => r.verdict === 'SKIP').length,
    },
    model: {
      accuracy,
      comps_raw: rawComps.length,
      comps_clean: cleanComps.length,
      comps_dropped: dropped,
      intercept: roundTo(fullFit.intercept, 4),
      slope: roundTo(fullFit.slope, 4),
      r2: roundTo(fullFit.r2, 4),
      category_factor_used: useCatFactor,
      category_loo_base: looStats.median_miss,
      category_loo_with_factor: looCatStats.median_miss,
      cv_5fold: cv5Stats,
      loo_blind: looStats,
      time_split: timeStats,
      blind_band_p10: p10,
      blind_band_p90: p90,
      tbill_apr: TBILL_APR,
      default_capital_usd: DEFAULT_CAPITAL,
      default_airdrop_share: DEFAULT_SHARE,
      swing,
    },
    cohorts,
    integrity,
    best_watchlist_nph: bestWl,
    categories,
    chains,
    board,
    live_tokens: liveTokens,
    set_aside: setAside,
  };

  return { board, radar };
}

export function boardIssue(board: readonly BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) {
    return `board length ${board.length} outside [100, 4000]`;
  }
  const knownSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  let prevVal = Infinity;
  let allSame = true;
  const firstVal = board[0]?.implied_value_usd ?? 0;

  for (let i = 0; i < board.length; i++) {
    const r = board[i]!;
    if (!knownSlugs.has(r.slug)) return `unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (r.rank !== i + 1) return `rank mismatch at index ${i}: got ${r.rank}`;
    if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `invalid implied_value_usd for ${r.slug}: ${r.implied_value_usd}`;
    }
    if (r.implied_value_usd > prevVal) return `implied_value_usd rises at rank ${r.rank}`;
    prevVal = r.implied_value_usd;
    if (r.implied_value_usd !== firstVal) allSame = false;
    if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) {
      return `invalid farm_steps count for ${r.slug}`;
    }
    for (const st of r.farm_steps) {
      const len = st.trim().length;
      if (len < 20 || len > 600) return `farm_step length ${len} outside [20,600] for ${r.slug}`;
    }
  }
  if (allSame) return 'all implied_value_usd values are identical';
  for (const w of snapshot.watchlist) {
    if (!seen.has(w)) return `missing watchlist slug ${w}`;
  }
  return null;
}

export function serializeDataScript(radar: RadarPayload): string {
  return `window.__RADAR_DATA__ = ${JSON.stringify(radar)};\n`;
}
