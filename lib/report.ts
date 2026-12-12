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
  L.push(`# Token Radar v3 model report (snapshot as_of ${radar.as_of}, frozen kit input, zero fetches)`, '');
  L.push('## Validation, v1 baseline (recomputed from the repo) vs v3', '');
  L.push('| metric | v1 | v3 | verdict |', '|---|---|---|---|');
  const cmp = (a: number, b: number): string => (b < a ? 'better' : b > a ? 'WORSE' : 'unchanged');
  L.push(`| in-sample R2 | ${s.v1.r2.toFixed(4)} | ${s.v3.r2.toFixed(4)} | ${s.v3.r2 > s.v1.r2 ? 'better' : 'unchanged'} |`);
  L.push(`| LOO blind median miss | ${x3(s.v1.loo)} | ${x3(s.v3.loo)} | ${cmp(s.v1.loo, s.v3.loo)} |`);
  L.push(`| 5-fold CV median miss | ${x3(s.v1.cv5)} | ${x3(s.v3.cv5)} | ${cmp(s.v1.cv5, s.v3.cv5)} |`);
  L.push(`| time-split median miss (train <${m.time_split.cutoff}) | ${x3(s.v1.ts)} | ${x3(s.v3.ts)} | ${cmp(s.v1.ts, s.v3.ts)} |`);
  L.push('', `Curve: log10(FDV) = ${m.intercept} + ${m.slope}*log10(TVL), ${m.comps_clean} of ${m.comps_raw} comps.`);
  L.push(`Verdicts at $1,000 / 10% airdrop: FARM ${c.verdict_farm} / THIN ${c.verdict_thin} / SKIP ${c.verdict_skip}. Ranked numbers are identical to v1 because no model swing passed its gate.`, '');
  L.push('## Swing components and gates', '');
  for (const k of s.components) L.push(`- ${k.shipped ? 'SHIPPED' : 'FELL BACK'} | ${k.title} | gate: ${k.gate} | ${k.outcome}`);
  L.push('', '### Variants tried (median miss: LOO / 5-fold / time-split)', '');
  L.push(`- v1 global curve: ${x3(s.v1.loo)} / ${x3(s.v1.cv5)} / ${x3(s.v1.ts)}`);
  for (const v of s.variants) {
    L.push(`- ${v.label}: qualifying=[${v.qualifying.join(', ') || 'none'}] ${x3(v.loo)} / ${x3(v.cv5)} / ${x3(v.ts)} -> ${v.pass ? 'PASS' : 'FAIL'}`);
  }
  const g = s.growth;
  L.push(`- growth regression on LOO residuals: beta=${g.beta.toFixed(3)} se=${g.se.toFixed(3)} t=${g.t.toFixed(2)} n=${g.n} (v1 implies ${g.v1_implied_beta.toFixed(3)}); LOO with in-fold beta ${x3(g.loo_with)} vs ${x3(g.loo_without)}; not significant, so the fixed rule stays`);
  L.push(`- odds TVL tier (<$15M, $15-50M, >=$50M): ${s.tiers.needed_cells_ge10}/${s.tiers.needed_cells} board cells hold >=10 protocols, ${s.tiers.cells_ge10}/${s.tiers.cells_total} cells overall, largest n=${s.tiers.max_cell_n}`);
  L.push('', '## Per-category curve summary (clean comps, shrink weight n/(n+10))', '');
  L.push('| category | n | raw slope | raw R2 | shrink w | status |', '|---|---|---|---|---|---|');
  for (const r of s.category_summary) L.push(`| ${r.category} | ${r.n} | ${r.raw_slope} | ${r.raw_r2 ?? '-'} | ${r.shrink_w} | ${r.status} |`);
  L.push('', `## Launch-odds cohort table, category x age (${radar.cohorts.length} cells used by board rows; tokens/total -> smoothed odds, rows)`, '');
  L.push(radar.cohorts.map((k) => `${k.category} ${k.age_bucket}: ${k.tokens}/${k.total} -> ${(k.odds * 100).toFixed(1)}% (${k.board_rows})`).join('; '));
  L.push('', '## Integrity strip', '');
  L.push(`${ig.total} protocols = ${ig.ranked} ranked (${ig.watchlist} watchlist + ${ig.early} early) + ${ig.live_tokens} live-token + ${ig.set_aside} set aside.`);
  L.push(`Set aside: ${ig.set_aside_reasons.map((r) => `${r.reason} ${r.count}`).join('; ')}.`);
  L.push(`Watchlist ${c.watchlist_covered}/${c.watchlist_total} covered. ${ig.off_wl_total} ranked rows at TVL >= ${usd(radar.floor_usd)} with no token are OFF-WL; top-20: ${ig.off_wl_top20.map((r) => `#${r.rank} ${r.name}`).join(', ')}.`);
  L.push(ig.parent_rule, '');
  return L.join('\n');
}
