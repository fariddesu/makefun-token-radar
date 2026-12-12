// Token Launch Radar — Entrypoint (Node 22, standard library only, deterministic)
// Pipeline: sealed snapshot -> OLS comps model -> board.json + data.js -> dashboard/ + screenshots/ -> dossier.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, parseSnapshot, serializeDataScript } from './lib/radar-model.ts';
import { buildModelReport } from './lib/report.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const IMAGE_NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function readArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${flag}`);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1]!;
  const prefix = `--${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit === undefined ? fallback : hit.slice(prefix.length);
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(`--${flag}`);
}

function copyRegularFiles(srcDir: string, dstDir: string): string[] {
  if (!existsSync(srcDir)) return [];
  mkdirSync(dstDir, { recursive: true });
  const names = readdirSync(srcDir).sort();
  const copied: string[] = [];
  for (const name of names) {
    if (name.startsWith('.')) continue;
    const srcPath = join(srcDir, name);
    if (!statSync(srcPath).isFile()) continue;
    copyFileSync(srcPath, join(dstDir, name));
    copied.push(name);
  }
  return copied;
}

const inputArg = readArg('input', '/input');
const snapshotPath = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(snapshotPath)) {
  process.stderr.write(`radar-bot: snapshot not found at ${snapshotPath}\n`);
  process.exit(2);
}

const outDir = readArg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const skipDossier = hasFlag('no-dossier');

const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`radar-bot: board validation failed: ${issue}\n`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), serializeDataScript(radar));

const dashFiles = copyRegularFiles(join(ROOT_DIR, 'dashboard'), join(outDir, 'dashboard'));
writeFileSync(join(outDir, 'dashboard', 'MODEL_REPORT.md'), buildModelReport(radar));
const shotFiles = copyRegularFiles(join(ROOT_DIR, 'screenshots'), join(outDir, 'screenshots'));

if (!skipDossier) {
  if (shotFiles.length < 3) {
    process.stderr.write(`radar-bot: screenshots/ has ${shotFiles.length} image(s); need at least 3\n`);
    process.exit(1);
  }
  for (const name of shotFiles) {
    if (!IMAGE_NAME_RE.test(name)) {
      process.stderr.write(`radar-bot: invalid screenshot filename ${name}\n`);
      process.exit(1);
    }
  }
  const dossierBytes = buildDossier(outDir, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: DASHBOARD_CAPS,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
}

const m = radar.model;
const c = radar.counts;
process.stdout.write(
  [
    `radar-bot: as_of=${radar.as_of} | protocols=${c.total_protocols} | watchlist=${c.watchlist_covered}/${c.watchlist_total} | board=${c.board_rows} (${c.early_rows} early) | live=${c.live_tokens} | set_aside=${c.set_aside}`,
    `radar-bot: comps=${m.comps_clean}/${m.comps_raw} | log10(FDV)=${m.intercept}+${m.slope}*log10(TVL) (R2=${m.r2}) | cat_factor=${m.category_factor_used} (LOO base x${m.category_loo_base} vs cat x${m.category_loo_with_factor})`,
    `radar-bot: OOS median miss | 5-fold=x${m.cv_5fold.median_miss} (${m.cv_5fold.within_3x_pct}% <=3x) | LOO=x${m.loo_blind.median_miss} (${m.loo_blind.within_3x_pct}% <=3x, band P10=${m.blind_band_p10}x..P90=${m.blind_band_p90}x) | time-split(${m.time_split.cutoff})=x${m.time_split.median_miss} (${m.time_split.within_3x_pct}% <=3x, n=${m.time_split.n})`,
    `radar-bot: verdicts @ $${m.default_capital_usd}/${Math.round(m.default_airdrop_share * 100)}% -> FARM=${c.verdict_farm}, THIN=${c.verdict_thin}, SKIP=${c.verdict_skip} | best_wl_nph=${radar.best_watchlist_nph ? `${radar.best_watchlist_nph.name} ($${radar.best_watchlist_nph.net_per_hour}/hr)` : 'none'}`,
    `radar-bot: v3 swing | ${m.swing.components.map((k) => `${k.id}=${k.shipped ? 'shipped' : 'fallback'}`).join(' ')} | v1 vs v3 LOO x${m.swing.v1.loo}/x${m.swing.v3.loo} 5f x${m.swing.v1.cv5}/x${m.swing.v3.cv5} ts x${m.swing.v1.ts}/x${m.swing.v3.ts}`,
    `radar-bot: v3.1 gates (LOO/5f/ts) | ${m.accuracy.trials.map((t) => `${t.id} ${t.loo}/${t.cv5}/${t.ts} ${t.pass === null ? 'ref' : t.pass ? 'PASS' : 'FAIL'}`).join(' | ')} | within2x/3x LOO ${m.accuracy.within.loo_2x}%/${m.accuracy.within.loo_3x}% in-sample ${m.accuracy.within.insample_2x}%/${m.accuracy.within.insample_3x}%`,
    `radar-bot: wrote board.json, data.js, dashboard/ (${dashFiles.length} files), screenshots/ (${shotFiles.length} files)${skipDossier ? ' (dossier skipped)' : ', dossier.json'}`,
  ].join('\n') + '\n',
);
