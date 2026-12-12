// Token Launch Radar v3 — swing experiments and gates (Node 22 erasable TypeScript, no dependencies).
// Everything here is validated out-of-sample with the same three harnesses as v1
// (leave-one-out blind, 5-fold CV, time-split) and only ships if its gate passes.

export interface CompPt {
  slug: string;
  x: number; // log10(TVL)
  y: number; // log10(FDV / market cap)
  cat: string;
  listed_at: string | null;
  change_7d: number | null;
}

export interface Curve {
  a: number;
  b: number;
}

export interface CatCurve extends Curve {
  n: number;
  w: number;
  raw_a: number;
  raw_b: number;
}

export interface CurveSet {
  global: Curve;
  cats: Map<string, CatCurve>;
}

export interface Triple {
  loo: number;
  cv5: number;
  ts: number;
}

export interface VariantResult {
  id: string;
  label: string;
  min_n: number;
  grouping: string;
  qualifying: string[];
  loo: number;
  cv5: number;
  ts: number;
  pass: boolean;
}

export function ols(pts: readonly { x: number; y: number }[]): Curve & { n: number } {
  const n = pts.length;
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
  const d = sxx - n * mx * mx;
  const b = d === 0 ? 0 : (sxy - n * mx * my) / d;
  return { a: my - b * mx, b, n };
}

export function median(v: readonly number[]): number {
  const s = [...v].sort((p, q) => p - q);
  const n = s.length;
  if (n === 0) return 0;
  const m = Math.floor(n / 2);
  return n % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Fit the global curve plus one curve per group with >= minN points, each shrunk toward the global fit by n/(n+h). */
export function fitCurveSet(train: readonly CompPt[], minN: number, h: number, groupOf: (cat: string) => string): CurveSet {
  const global = ols(train);
  const byGroup = new Map<string, CompPt[]>();
  for (const t of train) {
    const g = groupOf(t.cat);
    const arr = byGroup.get(g);
    if (arr) arr.push(t);
    else byGroup.set(g, [t]);
  }
  const cats = new Map<string, CatCurve>();
  for (const g of [...byGroup.keys()].sort()) {
    const arr = byGroup.get(g)!;
    if (arr.length < minN) continue;
    const f = ols(arr);
    const w = arr.length / (arr.length + h);
    cats.set(g, { a: w * f.a + (1 - w) * global.a, b: w * f.b + (1 - w) * global.b, n: arr.length, w, raw_a: f.a, raw_b: f.b });
  }
  return { global, cats };
}

export function predictY(cs: CurveSet, x: number, cat: string, groupOf: (cat: string) => string): number {
  const c = cs.cats.get(groupOf(cat)) ?? cs.global;
  return c.a + c.b * x;
}

const missOf = (pred: number, y: number): number => 10 ** Math.abs(pred - y);

/** The three v1 harnesses (identical fold construction to v1) for a given curve-set configuration. */
export function evaluateTriple(pts: readonly CompPt[], minN: number, h: number, groupOf: (cat: string) => string): Triple {
  const loo: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const train = pts.filter((_, j) => j !== i);
    const cs = fitCurveSet(train, minN, h, groupOf);
    loo.push(missOf(predictY(cs, pts[i]!.x, pts[i]!.cat, groupOf), pts[i]!.y));
  }
  const cv: number[] = [];
  for (let k = 0; k < 5; k++) {
    const cs = fitCurveSet(pts.filter((_, i) => i % 5 !== k), minN, h, groupOf);
    for (const t of pts.filter((_, i) => i % 5 === k)) cv.push(missOf(predictY(cs, t.x, t.cat, groupOf), t.y));
  }
  const cutoff = '2025-01-01';
  const dated = pts.filter((p) => p.listed_at !== null);
  const cs = fitCurveSet(dated.filter((p) => p.listed_at! < cutoff), minN, h, groupOf);
  const ts = dated.filter((p) => p.listed_at! >= cutoff).map((t) => missOf(predictY(cs, t.x, t.cat, groupOf), t.y));
  return { loo: median(loo), cv5: median(cv), ts: median(ts) };
}

/** Pre-registered category families (written before looking at any result) for the pooled-category variant. */
const FAMILIES: Record<string, string> = {
  Lending: 'Lending & CDP', CDP: 'Lending & CDP', 'CDP Manager': 'Lending & CDP', 'Leveraged Farming': 'Lending & CDP',
  'Collateral Management': 'Lending & CDP', 'Collateral Markets': 'Lending & CDP',
  Dexs: 'Trading', Derivatives: 'Trading', Options: 'Trading', 'Liquidity Manager': 'Trading', 'Prediction Market': 'Trading',
  Launchpad: 'Trading', 'NFT Marketplace': 'Trading',
  'Liquid Staking': 'Staking', Restaking: 'Staking', 'Liquid Restaking': 'Staking', 'Staking Pool': 'Staking', 'Restaked BTC': 'Staking',
  Yield: 'Yield & Basis', 'Yield Aggregator': 'Yield & Basis', 'Basis Trading': 'Yield & Basis', 'Onchain Capital Allocator': 'Yield & Basis',
  'Risk Curators': 'Yield & Basis', Indexes: 'Yield & Basis', DOR: 'Yield & Basis',
  RWA: 'RWA & Payments', Payments: 'RWA & Payments', 'Dual-Token Stablecoin': 'RWA & Payments',
};
export const familyOf = (cat: string): string => FAMILIES[cat] ?? 'Other';
export const identityGroup = (cat: string): string => cat;

export function categorySizes(pts: readonly CompPt[], groupOf: (c: string) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of pts) m.set(groupOf(p.cat), (m.get(groupOf(p.cat)) ?? 0) + 1);
  return m;
}

export function runVariant(
  pts: readonly CompPt[],
  base: Triple,
  id: string,
  label: string,
  minN: number,
  grouping: string,
  groupOf: (c: string) => string,
): VariantResult {
  const sizes = categorySizes(pts, groupOf);
  const qualifying = [...sizes.entries()].filter(([g, n]) => n >= minN && g !== 'Other').map(([g]) => g).sort();
  const t = qualifying.length === 0 ? base : evaluateTriple(pts.filter(() => true), minN, 10, (c) => (groupOf(c) === 'Other' ? `Other::${c}` : groupOf(c)));
  const pass = qualifying.length > 0 && t.loo < base.loo && t.cv5 <= base.cv5 && t.ts <= base.ts;
  return { id, label, min_n: minN, grouping, qualifying, loo: t.loo, cv5: t.cv5, ts: t.ts, pass };
}

export interface GrowthCalibration {
  n: number;
  beta: number;
  se: number;
  t: number;
  significant: boolean;
  v1_implied_beta: number;
  loo_with: number;
  loo_without: number;
  pass: boolean;
}

/** Regress LOO residuals of the global curve on the (clamped) 2-week TVL growth term; gate on |t| >= 2 and a LOO improvement. */
export function calibrateGrowth(pts: readonly CompPt[], v1Slope: number): GrowthCalibration {
  const gx = (c: number): number => Math.log10(Math.min(1.3, Math.max(0.7, (1 + c / 100) ** 2)));
  const rows: { x: number; y: number }[] = [];
  const base: number[] = [];
  const withG: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const train = pts.filter((_, j) => j !== i);
    const g = ols(train);
    const p = pts[i]!;
    const res = p.y - (g.a + g.b * p.x);
    base.push(10 ** Math.abs(res));
    if (p.change_7d === null) {
      withG.push(10 ** Math.abs(res));
      continue;
    }
    rows.push({ x: gx(p.change_7d), y: res });
    // in-fold beta: regress the training fold's in-sample residuals on their growth term
    const fr = train.filter((t) => t.change_7d !== null).map((t) => ({ x: gx(t.change_7d!), y: t.y - (g.a + g.b * t.x) }));
    const fb = ols(fr).b;
    withG.push(10 ** Math.abs(res - fb * gx(p.change_7d)));
  }
  const o = ols(rows);
  const mx = rows.reduce((a, r) => a + r.x, 0) / rows.length;
  let ssr = 0;
  let sxx = 0;
  for (const r of rows) {
    ssr += (r.y - o.a - o.b * r.x) ** 2;
    sxx += (r.x - mx) ** 2;
  }
  const se = Math.sqrt(ssr / (rows.length - 2) / sxx);
  const t = o.b / se;
  const significant = Math.abs(t) >= 2;
  const looWith = median(withG);
  const looWithout = median(base);
  return { n: rows.length, beta: o.b, se, t, significant, v1_implied_beta: v1Slope, loo_with: looWith, loo_without: looWithout, pass: significant && looWith < looWithout };
}
