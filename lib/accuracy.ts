// Token Radar v3.1 — pre-registered, one-pass accuracy tests (Node 22 erasable TypeScript, no dependencies).
//
// PRE-REGISTRATION (written before any v3.1 number was computed; the gate is never tuned after seeing results):
//   Harness  : identical to v1 (comps sorted by slug; LOO; 5-fold = index % 5; time-split train listed_at < 2025-01-01,
//              test >= 2025-01-01, undated comps excluded from the split). Metric = median of max(pred/actual, actual/pred).
//   Gate     : candidate ships only if rounded-to-3-decimals LOO median miss is STRICTLY lower than its reference
//              AND 5-fold median miss <= reference AND time-split median miss <= reference. Run exactly once each.
//   Step 1   : curve fit OLS (v1) vs least-absolute-deviation (exact vertex enumeration), reference = v1 OLS.
//   Step 2   : on the step-1 winner, add (a) log10(age_days at as_of; undated comps get the training-fold median) and
//              (b) log10(chain count), each alone vs the step-1 winner; if any passes, test both together vs the best passer.
//   Step 3   : growth rule applied to the comp prediction, reference = the incumbent fixed +/-30% rule read through the curve slope:
//              (a) exponent fitted in-fold from training residuals, (b) no growth, (c) incumbent. Ship best passing (a)/(b) only.
//   Every tested variant is reported whether it ships or not.

export interface AccPt {
  slug: string;
  x: number; // log10(TVL)
  y: number; // log10(FDV / market cap)
  la: number | null; // log10(age_days) at as_of, null when listed_at is absent
  lc: number; // log10(chain count)
  g: number; // log10 of the clamped 2-week TVL growth factor (0 when change_7d is absent)
  listed_at: string | null;
}

export type FitKind = 'ols' | 'lad';
export type Feat = 'age' | 'chains';
export type GrowthMode = 'curve-slope' | 'none' | 'fitted';

export interface Spec {
  kind: FitKind;
  feats: Feat[];
}

export interface Fitted {
  spec: Spec;
  coef: number[]; // [intercept, x, ...feats]
  impAge: number; // training-fold median log-age used for undated protocols
}

export interface Score {
  r2: number;
  loo: number;
  cv5: number;
  ts: number;
  ts_n: number;
  loo_w2: number;
  loo_w3: number;
  cv5_w2: number;
  cv5_w3: number;
  ts_w2: number;
  ts_w3: number;
  is_w2: number;
  is_w3: number;
  loo_ratios: number[]; // signed actual/pred, sorted ascending
}

export interface Trial {
  id: string;
  step: 'curve' | 'regressor' | 'growth';
  label: string;
  reference: string;
  loo: number;
  cv5: number;
  ts: number;
  r2: number | null;
  pass: boolean | null; // null for the reference itself
  shipped: boolean;
}

export interface AccuracyResult {
  trials: Trial[];
  spec: Spec;
  growth: GrowthMode;
  model: Fitted;
  beta: number; // fitted growth exponent on the full comps (reported even when not shipped)
  beta_se: number;
  beta_t: number;
  v1: Score;
  shipped: Score; // curve-only score of the shipped curve
  shipped_growth: Score; // shipped curve with the shipped growth rule applied to the comp prediction
  age_imputed: number;
}

const r3 = (v: number): number => Math.round(v * 1000) / 1000;

function median(v: readonly number[]): number {
  const s = [...v].sort((p, q) => p - q);
  const n = s.length;
  if (n === 0) return 0;
  const m = Math.floor(n / 2);
  return n % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function frac(v: readonly number[], t: number): number {
  return v.length === 0 ? 0 : (v.filter((m) => m <= t).length / v.length) * 100;
}

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    if (Math.abs(M[piv]![c]!) < 1e-9) return null;
    const tmp = M[c]!;
    M[c] = M[piv]!;
    M[piv] = tmp;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r]![k] = M[r]![k]! - f * M[c]![k]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

function olsMulti(X: number[][], y: number[]): number[] {
  const p = X[0]!.length;
  const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let j = 0; j < p; j++) {
      b[j] = b[j]! + X[i]![j]! * y[i]!;
      for (let k = 0; k < p; k++) A[j]![k] = A[j]![k]! + X[i]![j]! * X[i]![k]!;
    }
  }
  return solve(A, b) ?? new Array<number>(p).fill(0);
}

// Exact LAD: an optimal solution passes through p observations, so enumerate every p-subset (p <= 3) and keep the
// lowest sum of absolute residuals (strict <, lexicographic order: deterministic). p >= 4: fixed 200-step IRLS from OLS.
function ladMulti(X: number[][], y: number[]): number[] {
  const n = X.length;
  const p = X[0]!.length;
  if (p >= 4) {
    let c = olsMulti(X, y);
    for (let it = 0; it < 200; it++) {
      const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
      const b = new Array<number>(p).fill(0);
      for (let i = 0; i < n; i++) {
        let r = y[i]!;
        for (let j = 0; j < p; j++) r -= c[j]! * X[i]![j]!;
        const w = 1 / Math.max(Math.abs(r), 1e-6);
        for (let j = 0; j < p; j++) {
          b[j] = b[j]! + w * X[i]![j]! * y[i]!;
          for (let k = 0; k < p; k++) A[j]![k] = A[j]![k]! + w * X[i]![j]! * X[i]![k]!;
        }
      }
      c = solve(A, b) ?? c;
    }
    return c;
  }
  const cols: Float64Array[] = Array.from({ length: p }, (_, j) => Float64Array.from(X, (r) => r[j]!));
  const yy = Float64Array.from(y);
  const idx = Array.from({ length: p }, (_, i) => i);
  let best = Infinity;
  let bestC: number[] = olsMulti(X, y);
  for (;;) {
    const c = solve(idx.map((i) => X[i]!), idx.map((i) => y[i]!));
    if (c !== null) {
      let s = 0;
      for (let i = 0; i < n && s < best; i++) {
        let r = yy[i]!;
        for (let j = 0; j < p; j++) r -= c[j]! * cols[j]![i]!;
        s += Math.abs(r);
      }
      if (s < best) {
        best = s;
        bestC = c;
      }
    }
    let k = p - 1;
    while (k >= 0 && idx[k] === n - p + k) k--;
    if (k < 0) break;
    idx[k] = idx[k]! + 1;
    for (let j = k + 1; j < p; j++) idx[j] = idx[j - 1]! + 1;
  }
  return bestC;
}

export function featRow(pt: { x: number; la: number | null; lc: number }, feats: readonly Feat[], impAge: number): number[] {
  const r = [1, pt.x];
  for (const f of feats) r.push(f === 'age' ? (pt.la ?? impAge) : pt.lc);
  return r;
}

export function fitSpec(train: readonly AccPt[], spec: Spec): Fitted {
  const ages = train.filter((t) => t.la !== null).map((t) => t.la!);
  const impAge = ages.length === 0 ? 0 : median(ages);
  const X = train.map((t) => featRow(t, spec.feats, impAge));
  const y = train.map((t) => t.y);
  let coef: number[];
  if (spec.feats.length === 0 && spec.kind === 'ols') {
    // closed form, bit-identical to the v1 fit
    const n = train.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of train) {
      sx += p.x;
      sy += p.y;
      sxx += p.x * p.x;
      sxy += p.x * p.y;
    }
    const mx = sx / n, my = sy / n, d = sxx - n * mx * mx;
    const b = d === 0 ? 0 : (sxy - n * mx * my) / d;
    coef = [my - b * mx, b];
  } else {
    coef = spec.kind === 'ols' ? olsMulti(X, y) : ladMulti(X, y);
  }
  return { spec, coef, impAge };
}

export function predictCurveY(m: Fitted, pt: { x: number; la: number | null; lc: number }): number {
  const f = featRow(pt, m.spec.feats, m.impAge);
  let s = 0;
  for (let j = 0; j < f.length; j++) s += m.coef[j]! * f[j]!;
  return s;
}

function olsSlope(pts: readonly { x: number; y: number }[]): { b: number; se: number } {
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0, sxy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
  }
  const b = sxx === 0 ? 0 : sxy / sxx;
  let ssr = 0;
  for (const p of pts) ssr += (p.y - my - b * (p.x - mx)) ** 2;
  return { b, se: n > 2 && sxx > 0 ? Math.sqrt(ssr / (n - 2) / sxx) : 0 };
}

/** Growth exponent for a given mode, fitted on `train` only (fitted mode regresses in-sample curve residuals on g). */
export function growthExp(m: Fitted, train: readonly AccPt[], mode: GrowthMode): number {
  if (mode === 'none') return 0;
  if (mode === 'curve-slope') return m.coef[1]!;
  return olsSlope(train.map((t) => ({ x: t.g, y: t.y - predictCurveY(m, t) }))).b;
}

const missOf = (pred: number, y: number): number => 10 ** Math.abs(pred - y);

function evalOn(m: Fitted, test: readonly AccPt[], e: number): { miss: number[]; ratio: number[] } {
  const miss: number[] = [];
  const ratio: number[] = [];
  for (const t of test) {
    const p = predictCurveY(m, t) + e * t.g;
    miss.push(missOf(p, t.y));
    ratio.push(10 ** (t.y - p));
  }
  return { miss, ratio };
}

export function scoreSpec(pts: readonly AccPt[], spec: Spec, mode: GrowthMode): Score {
  const loo: number[] = [];
  const looRatio: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const train = pts.filter((_, j) => j !== i);
    const m = fitSpec(train, spec);
    const r = evalOn(m, [pts[i]!], growthExp(m, train, mode));
    loo.push(r.miss[0]!);
    looRatio.push(r.ratio[0]!);
  }
  const cv: number[] = [];
  for (let k = 0; k < 5; k++) {
    const train = pts.filter((_, i) => i % 5 !== k);
    const m = fitSpec(train, spec);
    cv.push(...evalOn(m, pts.filter((_, i) => i % 5 === k), growthExp(m, train, mode)).miss);
  }
  const cutoff = '2025-01-01';
  const dated = pts.filter((p) => p.listed_at !== null);
  const tTrain = dated.filter((p) => p.listed_at! < cutoff);
  const tm = fitSpec(tTrain, spec);
  const ts = evalOn(tm, dated.filter((p) => p.listed_at! >= cutoff), growthExp(tm, tTrain, mode)).miss;
  const full = fitSpec(pts, spec);
  const ins = evalOn(full, pts, growthExp(full, pts, mode)).miss;
  const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  let ssr = 0, sst = 0;
  for (const p of pts) {
    ssr += (p.y - predictCurveY(full, p)) ** 2;
    sst += (p.y - my) ** 2;
  }
  return {
    r2: 1 - ssr / sst,
    loo: median(loo),
    cv5: median(cv),
    ts: median(ts),
    ts_n: ts.length,
    loo_w2: frac(loo, 2),
    loo_w3: frac(loo, 3),
    cv5_w2: frac(cv, 2),
    cv5_w3: frac(cv, 3),
    ts_w2: frac(ts, 2),
    ts_w3: frac(ts, 3),
    is_w2: frac(ins, 2),
    is_w3: frac(ins, 3),
    loo_ratios: looRatio.sort((a, b) => a - b),
  };
}

export function passesGate(c: { loo: number; cv5: number; ts: number }, ref: { loo: number; cv5: number; ts: number }): boolean {
  return r3(c.loo) < r3(ref.loo) && r3(c.cv5) <= r3(ref.cv5) && r3(c.ts) <= r3(ref.ts);
}

const featLabel = (f: readonly Feat[]): string => (f.length === 0 ? '' : ' + ' + f.map((x) => (x === 'age' ? 'log10(age)' : 'log10(chains)')).join(' + '));

export function runAccuracy(pts: readonly AccPt[]): AccuracyResult {
  const trials: Trial[] = [];
  const add = (id: string, step: Trial['step'], label: string, reference: string, s: Score, pass: boolean | null): Trial => {
    const t: Trial = { id, step, label, reference, loo: r3(s.loo), cv5: r3(s.cv5), ts: r3(s.ts), r2: Math.round(s.r2 * 10000) / 10000, pass, shipped: false };
    trials.push(t);
    return t;
  };

  // Step 1: LAD vs OLS
  const olsSpec: Spec = { kind: 'ols', feats: [] };
  const ladSpec: Spec = { kind: 'lad', feats: [] };
  const v1 = scoreSpec(pts, olsSpec, 'none');
  const tOls = add('ols', 'curve', 'v1 OLS log-log curve (baseline)', '-', v1, null);
  const ladS = scoreSpec(pts, ladSpec, 'none');
  const ladPass = passesGate(ladS, v1);
  const tLad = add('lad', 'curve', 'LAD (median regression) log-log curve', 'v1 OLS', ladS, ladPass);
  let cur: Spec = ladPass ? ladSpec : olsSpec;
  let curScore = ladPass ? ladS : v1;
  let curTrial = ladPass ? tLad : tOls;
  curTrial.shipped = true;
  const curName = ladPass ? 'LAD curve' : 'v1 OLS';

  // Step 2: regressors, separately, then together only if a single one passed
  const sA = scoreSpec(pts, { kind: cur.kind, feats: ['age'] }, 'none');
  const pA = passesGate(sA, curScore);
  const tA = add('age', 'regressor', `${curName}${featLabel(['age'])}`, curName, sA, pA);
  const sB = scoreSpec(pts, { kind: cur.kind, feats: ['chains'] }, 'none');
  const pB = passesGate(sB, curScore);
  const tB = add('chains', 'regressor', `${curName}${featLabel(['chains'])}`, curName, sB, pB);
  const singles = [
    { t: tA, s: sA, f: 'age' as Feat, p: pA },
    { t: tB, s: sB, f: 'chains' as Feat, p: pB },
  ].filter((q) => q.p);
  if (singles.length > 0) {
    singles.sort((a, b) => r3(a.s.loo) - r3(b.s.loo));
    const best = singles[0]!;
    const bothSpec: Spec = { kind: cur.kind, feats: ['age', 'chains'] };
    const sBoth = scoreSpec(pts, bothSpec, 'none');
    const pBoth = passesGate(sBoth, best.s);
    const tBoth = add('age+chains', 'regressor', `${curName}${featLabel(['age', 'chains'])}`, best.t.label, sBoth, pBoth);
    curTrial.shipped = false;
    if (pBoth) {
      cur = bothSpec;
      curScore = sBoth;
      curTrial = tBoth;
    } else {
      cur = { kind: cur.kind, feats: [best.f] };
      curScore = best.s;
      curTrial = best.t;
    }
    curTrial.shipped = true;
  }
  const finalModel = fitSpec(pts, cur);

  // Step 3: growth rule on the shipped curve; reference = incumbent fixed +/-30% rule through the curve slope
  const gC = scoreSpec(pts, cur, 'curve-slope');
  const tC = add('growth-fixed', 'growth', 'growth (c): fixed +/-30% 2-week rule, read through curve slope (incumbent)', '-', gC, null);
  const gA = scoreSpec(pts, cur, 'fitted');
  const pGA = passesGate(gA, gC);
  const tGA = add('growth-fitted', 'growth', 'growth (a): exponent fitted from comps (in-fold)', 'growth (c)', gA, pGA);
  const gB = scoreSpec(pts, cur, 'none');
  const pGB = passesGate(gB, gC);
  const tGB = add('growth-none', 'growth', 'growth (b): no growth (multiplier = 1.0)', 'growth (c)', gB, pGB);
  let growth: GrowthMode = 'curve-slope';
  let growthScore = gC;
  let growthTrial = tC;
  const passers = [
    { m: 'fitted' as GrowthMode, s: gA, t: tGA, p: pGA },
    { m: 'none' as GrowthMode, s: gB, t: tGB, p: pGB },
  ].filter((q) => q.p);
  if (passers.length > 0) {
    passers.sort((a, b) => r3(a.s.loo) - r3(b.s.loo));
    growth = passers[0]!.m;
    growthScore = passers[0]!.s;
    growthTrial = passers[0]!.t;
  }
  growthTrial.shipped = true;

  const fb = olsSlope(pts.map((t) => ({ x: t.g, y: t.y - predictCurveY(finalModel, t) })));
  const ages = pts.filter((p) => p.la !== null).map((p) => p.la!);
  return {
    trials,
    spec: cur,
    growth,
    model: finalModel,
    beta: fb.b,
    beta_se: fb.se,
    beta_t: fb.se > 0 ? fb.b / fb.se : 0,
    v1,
    shipped: curScore,
    shipped_growth: growthScore,
    age_imputed: ages.length === 0 ? 0 : Math.round(pts.filter((p) => p.la === null).length),
  };
}
