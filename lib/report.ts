// Plain-text model report written into out/dashboard/MODEL_REPORT.md so the dossier text (which is the
// dashboard source) carries the validation, gate outcomes, cohort table and integrity strip as numbers.

import type { RadarPayload } from './radar-model.ts';

const usd = (n: number): string => (n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : `$${(n / 1e6).toFixed(0)}M`);
const x3 = (n: number): string => `x${n.toFixed(3)}`;

export function buildModelReport(radar: RadarPayload): string {
  const m = radar.model;
  const s = m.swing;
  const c = radar.counts;
  const ig = radar.integrity;
  const L: string[] = [];
  L.push(`# Token Radar v3.1 model report (snapshot as_of ${radar.as_of}, frozen kit input, zero fetches)`, '');
  const a = m.accuracy;
  L.push('## Accuracy tile: share of the ' + m.comps_clean + ' comps priced within 2x / 3x of actual FDV', '');
  L.push('| harness | within 2x | within 3x |', '|---|---|---|');
  L.push(`| leave-one-out blind (headline) | ${a.within.loo_2x}% | ${a.within.loo_3x}% |`, `| 5-fold CV | ${a.within.cv5_2x}% | ${a.within.cv5_3x}% |`, `| time-split | ${a.within.ts_2x}% | ${a.within.ts_3x}% |`, `| in-sample | ${a.within.insample_2x}% | ${a.within.insample_3x}% |`, '');
  L.push('## v3.1 one-pass gated tests (pre-registered; median miss LOO / 5-fold / time-split; gate: LOO strictly lower, 5-fold and time-split not worse than the reference)', '');
  L.push('| variant | R2 | LOO | 5-fold | time-split | reference | result |', '|---|---|---|---|---|---|---|');
  for (const t of a.trials) L.push(`| ${t.label} | ${t.r2} | ${x3(t.loo)} | ${x3(t.cv5)} | ${x3(t.ts)} | ${t.reference} | ${t.pass === null ? 'reference' : t.pass ? 'PASS' : 'FAIL'}${t.shipped ? ' (kept)' : ''} |`);
  L.push('', `Shipped curve: ${a.shipped_curve}. Shipped growth: ${a.shipped_growth}.`, '');
  L.push('', `Curve: log10(FDV) = ${m.intercept} + ${m.slope}*log10(TVL), ${m.comps_clean} of ${m.comps_raw} comps.`);
  L.push(`Verdicts at $1,000 / 10% airdrop: FARM ${c.verdict_farm} / THIN ${c.verdict_thin} / SKIP ${c.verdict_skip}. Ranked numbers are identical to v1 because no model variant passed its gate.`, '');
  L.push('## Swing components and gates', '');
  for (const k of s.components.filter((q) => !q.id.startsWith('v31-'))) L.push(`- ${k.shipped ? 'SHIPPED' : 'FELL BACK'} | ${k.title} | ${k.outcome}`);
  L.push('', '## Per-category curve summary (clean comps, shrink weight n/(n+10))', '');
  L.push('| category | n | raw slope | raw R2 | shrink w | status |', '|---|---|---|---|---|---|');
  for (const r of s.category_summary) L.push(`| ${r.category} | ${r.n} | ${r.raw_slope} | ${r.raw_r2 ?? '-'} | ${r.shrink_w} | ${r.status} |`);
  L.push('', `## Launch-odds cohort table, category x age (${radar.cohorts.length} cells used by board rows; tokens/total -> smoothed odds, rows)`, '');
  const thin = radar.cohorts.filter((k) => k.total < 10);
  L.push(radar.cohorts.slice(0, 24).map((k) => `${k.category} ${k.age_bucket}: ${k.tokens}/${k.total} -> ${(k.odds * 100).toFixed(1)}%${k.total < 10 ? '*' : ''} (${k.board_rows})`).join('; '));
  L.push(`* thin cell, n<10 protocols: odds are shrunk, not precise. ${thin.length} of ${radar.cohorts.length} cells (${radar.board.filter((r) => r.cohort_total < 10).length} of ${radar.board.length} board rows) are thin; the dashboard flags each one. Busiest 24 cells shown.`);
  L.push('', '## Integrity strip', '');
  L.push(`${ig.total} protocols = ${ig.ranked} ranked (${ig.watchlist} watchlist + ${ig.early} early) + ${ig.live_tokens} live-token + ${ig.set_aside} set aside.`);
  L.push(`Set aside: ${ig.set_aside_reasons.map((r) => `${r.reason} ${r.count}`).join('; ')}.`);
  L.push(`Watchlist ${c.watchlist_covered}/${c.watchlist_total} covered. ${ig.off_wl_total} ranked rows at TVL >= ${usd(radar.floor_usd)} with no token are OFF-WL; top-20: ${ig.off_wl_top20.map((r) => `#${r.rank} ${r.name}`).join(', ')}.`);
  L.push(ig.parent_rule, '');
  return L.join('\n');
}
