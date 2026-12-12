(function () {
  'use strict';

  const DATA = window.__RADAR_DATA__;
  const root = document.getElementById('app');

  if (!DATA || !Array.isArray(DATA.board)) {
    root.innerHTML = '<div class="hero"><h1>No radar data loaded</h1><p class="hero-sub">Run node main.ts to generate data.js beside dashboard/.</p></div>';
    return;
  }

  const CAPITALS = [100, 500, 1000, 10000, 100000];
  const SHARES = [0.05, 0.1, 0.2];
  const TBILL_APR = DATA.model.tbill_apr || 0.045;
  const FARM_NPH = 10;

  const state = {
    tab: 'board',
    capital: DATA.model.default_capital_usd || 1000,
    share: DATA.model.default_airdrop_share || 0.1,
    search: '',
    category: 'ALL',
    chain: 'ALL',
    verdict: 'ALL',
    watchlistOnly: false,
    sortBy: 'implied_value_usd',
    sortDir: 'desc',
    selectedSlug: null,
    refit: null,
    refitK: 15,
  };
  const SW = DATA.model.swing;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtUsd(v) {
    if (v == null || !isFinite(v)) return '—';
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= 1e9) return sign + '$' + (abs / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return sign + '$' + (abs / 1e6).toFixed(1) + 'M';
    if (abs >= 1e4) return sign + '$' + Math.round(abs).toLocaleString('en-US');
    if (abs >= 100) return sign + '$' + abs.toFixed(0);
    return sign + '$' + abs.toFixed(2);
  }

  function fmtPct(v, signed) {
    if (v == null || !isFinite(v)) return '—';
    const p = (signed && v > 0 ? '+' : '') + v.toFixed(1) + '%';
    return p;
  }

  function fmtAge(days) {
    if (days == null) return 'Unknown';
    if (days >= 365) return (days / 365.25).toFixed(1) + 'y';
    return Math.round(days / 30.4) + 'mo';
  }

  function calcEcon(row, capital, share) {
    const airdropYield = row.tvl_usd > 0 ? (share * row.expected_value_usd) / row.tvl_usd : 0;
    const tbillYield = TBILL_APR * (row.hold_days / 365);
    const gross = capital * airdropYield;
    const tbillCost = capital * tbillYield;
    const net = gross - tbillCost - row.gas_usd;
    const nph = row.effort_hours > 0 ? net / row.effort_hours : 0;
    const spread = airdropYield - tbillYield;

    let verdict = 'SKIP';
    let breakevenLine = 'never beats a T-bill';
    if (spread <= 0) {
      verdict = 'SKIP';
      breakevenLine = 'never beats a T-bill';
    } else if (net <= 0) {
      verdict = 'SKIP';
      breakevenLine = 'pays from ' + fmtUsd(Math.ceil(row.gas_usd / spread));
    } else if (nph < FARM_NPH) {
      verdict = 'THIN';
      breakevenLine = 'pays $10/hr from ' + fmtUsd(Math.ceil((FARM_NPH * row.effort_hours + row.gas_usd) / spread));
    } else {
      verdict = 'FARM';
      breakevenLine = 'beats T-bill from ' + fmtUsd(Math.ceil(row.gas_usd / spread));
    }

    return { gross, tbillCost, net, nph, verdict, breakevenLine };
  }

  function verdictBadge(v) {
    const cls = v === 'FARM' ? 'badge-farm' : v === 'THIN' ? 'badge-thin' : 'badge-skip';
    return '<span class="badge ' + cls + '">' + v + '</span>';
  }

  function econControls() {
    const opts = function (list, cur, f) {
      return list.map(function (v) { return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + f(v) + '</option>'; }).join('');
    };
    return (
      '<div class="econ-controls">' +
      '<div class="ctrl-pair"><label for="sel-cap">CAPITAL</label><select id="sel-cap">' + opts(CAPITALS, state.capital, fmtUsd) + '</select></div>' +
      '<div class="ctrl-pair"><label for="sel-share">AIRDROP SHARE</label><select id="sel-share">' + opts(SHARES, state.share, function (v) { return Math.round(v * 100) + '%'; }) + '</select></div>' +
      '</div>'
    );
  }

  function tbl(head, rows, cls) {
    return (
      '<table class="' + (cls || 'comps-table') + '"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'
    );
  }

  const xm = function (v) { return '×' + v.toFixed(3); };
  const delta = function (a, b, lowerBetter) {
    const better = lowerBetter ? b < a : b > a;
    const worse = lowerBetter ? b > a : b < a;
    return '<span class="' + (better ? 'pos' : worse ? 'neg' : 'mute') + '">' + (better ? 'better' : worse ? 'WORSE' : 'unchanged') + '</span>';
  };

  function thinWarn(tokens, total) {
    return total < 10 ? '<span class="thin-warn">thin cell: ' + tokens + '/' + total + ' — treat odds as shrunk, not precise</span>' : '';
  }

  function renderIntegrity() {
    const g = DATA.integrity;
    const chips = g.set_aside_reasons.map(function (r) { return '<span class="chip">' + esc(r.reason) + ' <b>' + r.count + '</b></span>'; }).join('');
    const off = g.off_wl_top20.map(function (r) { return '#' + r.rank + ' ' + esc(r.name); }).join(' · ');
    return (
      '<section class="integrity">' +
      '<div class="int-eq">Integrity: <b>' + g.total + '</b> protocols = <b class="gold">' + g.ranked + '</b> ranked pre-token (' + g.watchlist + ' watchlist + ' + g.early + ' early) + <b>' + g.live_tokens + '</b> live-token + <b>' + g.set_aside + '</b> set aside</div>' +
      '<div class="int-row"><span class="dim">Set aside, never ranked (wrapped / staked / bridged / exchange / versioned):</span> ' + chips + '</div>' +
      '<div class="int-row"><span class="badge badge-offwl">OFF-WL · PARENT</span> <b>' + g.off_wl_total + '</b> ranked rows at TVL ≥ ' + fmtUsd(DATA.floor_usd) + ' with no token sit off the snapshot watchlist (top-20: ' + off + '). ' + esc(g.parent_rule) + '</div>' +
      '</section>'
    );
  }

  function renderRefit() {
    const R = state.refit;
    const kOpts = [15, 10, 5].map(function (k) { return '<option value="' + k + '"' + (state.refitK === k ? ' selected' : '') + '>n ≥ ' + k + (k === 15 ? ' (spec)' : '') + '</option>'; }).join('');
    let out = '<span class="dim">Refits the OLS curve from the ' + DATA.model.comps_clean + ' frozen-snapshot comps embedded in this page; held-out error from the same three harnesses. No network.</span>';
    if (R) {
      const same = R.minN === 15 && Math.abs(R.loo - SW.v1.loo) < 0.0005 && Math.abs(R.cv5 - SW.v1.cv5) < 0.0005 && Math.abs(R.ts - SW.v1.ts) < 0.0005;
      out =
        tbl(['n comps', 'log10(FDV) =', 'R²', 'LOO miss', '5-fold miss', 'time-split miss', 'own-curve categories'], [[
          R.n, R.a.toFixed(4) + ' + ' + R.b.toFixed(4) + '·log10(TVL)', R.r2.toFixed(4), xm(R.loo), xm(R.cv5), xm(R.ts) + ' (n=' + R.tsN + ')', R.cats.length ? esc(R.cats.join(', ')) : 'none',
        ]]) +
        '<div class="dim" style="margin-top:4px;">' + (same ? '<span class="pos">Matches the build-time validation exactly (= v1 = shipped v3.1).</span>' : R.minN === 15 ? '<span class="neg">Differs from the build.</span>' : 'Relaxed threshold: compare with the v1 row above — it does not pass the gate.') + '</div>';
    }
    return (
      '<div class="card refit"><h3>Refit model (in browser, frozen snapshot)</h3><div class="refit-bar">' +
      '<button type="button" class="wl-toggle on" id="btn-refit">⟳ Refit model</button>' +
      '<label class="dim" for="sel-refitk">per-category curves</label><select id="sel-refitk">' + kOpts + '</select></div>' + out + '</div>'
    );
  }

  function renderEvidence() {
    const m = DATA.model;
    const v = SW.v1, w = SW.v3;
    const vrows = [
      ['<b>v1</b> global curve (recomputed)', v.r2.toFixed(4), xm(v.loo), xm(v.cv5), xm(v.ts), 'baseline'],
      ['<b class="gold">v3.1</b> shipped model', w.r2.toFixed(4), xm(w.loo), xm(w.cv5), xm(w.ts), v.loo === w.loo && v.cv5 === w.cv5 && v.ts === w.ts ? '<span class="mute">= v1 (no variant passed its gate)</span>' : delta(v.loo, w.loo, true) + ' / ' + delta(v.cv5, w.cv5, true) + ' / ' + delta(v.ts, w.ts, true)],
    ].concat(DATA.model.accuracy.trials.filter(function (t) { return t.pass !== null; }).map(function (t) {
      return ['v3.1 tried: ' + esc(t.label), t.r2 == null ? '—' : t.r2.toFixed(4), xm(t.loo), xm(t.cv5), xm(t.ts), t.pass ? '<span class="pos">PASS</span>' : '<span class="neg">FAIL gate</span> vs ' + esc(t.reference)];
    })).concat(SW.variants.map(function (t) {
      return ['tried: ' + esc(t.label), '—', xm(t.loo), xm(t.cv5), xm(t.ts), t.pass ? '<span class="pos">PASS</span>' : '<span class="neg">FAIL gate</span>' + (t.qualifying.length ? '' : ' (no category n≥' + t.min_n + ')')];
    }));
    const comps = SW.components.map(function (k) {
      return '<li><span class="badge ' + (k.shipped ? 'badge-farm' : 'badge-thin') + '">' + (k.shipped ? 'shipped' : 'fell back') + '</span> <b>' + esc(k.title) + '</b> — ' + esc(k.outcome) + '</li>';
    }).join('');
    const cats = SW.category_summary.map(function (r) {
      return [esc(r.category), r.n, r.raw_slope.toFixed(2), r.raw_r2 == null ? '—' : r.raw_r2.toFixed(2), r.shrink_w.toFixed(2), esc(r.status)];
    });
    const coh = DATA.cohorts.slice(0, 9).map(function (k) {
      return [esc(k.category), esc(k.age_bucket), k.tokens + '/' + k.total + (k.total < 10 ? ' <span class="thin-warn">thin cell · n&lt;10</span>' : ''), (k.odds * 100).toFixed(1) + '%', k.board_rows];
    });
    return (
      '<section class="evidence">' +
      renderIntegrity() +
      '<div class="ev-grid">' +
      '<div class="card"><h3>Validation: v1 baseline vs v3.1 (median miss, out-of-sample)</h3>' +
      tbl(['Model', 'R²', 'LOO blind', '5-fold CV', 'Time-split', 'Δ vs v1 / gate'], vrows) +
      '<ul class="gate-list">' + comps + '</ul></div>' +
      '<div class="detail-stack">' +
      '<div class="card"><h3>Per-category curves (shrink n/(n+10), needs n ≥ 15 clean comps)</h3>' +
      tbl(['Category', 'n', 'Raw slope', 'Raw R²', 'Shrink w', 'Status'], cats) + '</div>' +
      '<div class="card"><h3>Cohort launch odds: tokens/total per category × age cell (' + DATA.cohorts.length + ' cells in use; busiest shown)</h3>' +
      tbl(['Category', 'Age', 'Tokens/total', 'Smoothed odds', 'Board rows'], coh) +
      '<div class="dim" style="margin-top:4px;">Thin cell = fewer than 10 protocols: ' + DATA.cohorts.filter(function (k) { return k.total < 10; }).length + ' of ' + DATA.cohorts.length + ' cells. Odds are shrunk toward the category prior, not precise; the values are unchanged.</div></div>' +
      '</div></div>' +
      renderRefit() +
      '</section>'
    );
  }
  function computeBoardWithEcon() {
    return DATA.board.map(function (r) {
      return { row: r, econ: calcEcon(r, state.capital, state.share) };
    });
  }

  function renderHero(enriched) {
    const m = DATA.model;
    const c = DATA.counts;
    let farmN = 0, thinN = 0, skipN = 0;
    let bestWl = null;
    let bestAll = null;

    for (let i = 0; i < enriched.length; i++) {
      const item = enriched[i];
      if (item.econ.verdict === 'FARM') farmN++;
      else if (item.econ.verdict === 'THIN') thinN++;
      else skipN++;
      if (!bestAll || item.econ.nph > bestAll.econ.nph) bestAll = item;
      if (item.row.on_watchlist && (!bestWl || item.econ.nph > bestWl.econ.nph)) {
        bestWl = item;
      }
    }

    const bestAllVal = bestAll ? fmtUsd(bestAll.econ.nph) + '/hr' : '—';
    const bestAllSub = bestAll
      ? '#' + bestAll.row.rank + ' ' + bestAll.row.name + ' · ' + bestAll.row.main_chain
      : '—';

    const bestVal = bestWl ? fmtUsd(bestWl.econ.nph) + '/hr' : '—';
    const bestSub = bestWl
      ? '#' + bestWl.row.rank + ' ' + bestWl.row.name + ' · ' + bestWl.row.main_chain
      : 'No watchlist rows';

    const catNote = m.category_factor_used
      ? 'Category factor enabled (LOO ×' + m.category_loo_with_factor.toFixed(2) + ' vs ×' + m.category_loo_base.toFixed(2) + ').'
      : 'Category factor tested and rejected: LOO ×' + m.category_loo_with_factor.toFixed(2) + ' with it vs ×' + m.category_loo_base.toFixed(2) + ' without — the base curve generalises better.';

    return (
      '<section class="hero">' +
      '<div class="hero-top">' +
      '<div>' +
      '<div class="brand-kicker">Token Launch Radar v3.1 · Offline Analytical Board</div>' +
      '<h1>Pre-Token Protocol Valuation &amp; Farm Economics</h1>' +
      '<p class="hero-sub">Data-derived OLS comps curve over live DeFi tokens, empirical cohort launch odds, and chain-calibrated farm plans. No hardcoded names, no invented launch dates.</p>' +
      '</div>' +
      '<div class="source-pill">' +
      '<div><strong>Snapshot: ' + esc(DATA.as_of) + '</strong></div>' +
      '<div>DefiLlama · Floor ' + fmtUsd(DATA.floor_usd) + '</div>' +
      '<div>' + c.total_protocols + ' protocols · 0 network calls</div>' +
      '</div>' +
      '</div>' +
      '<div class="kpi-grid">' +
      '<div class="kpi">' +
      '<div class="kpi-label">Watchlist Coverage</div>' +
      '<div class="kpi-val gold">' + c.watchlist_covered + '/' + c.watchlist_total + '</div>' +
      '<div class="kpi-sub">100% of TVL ≥ ' + fmtUsd(DATA.floor_usd) + ' pre-token</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Ranked Pre-Token</div>' +
      '<div class="kpi-val">' + c.board_rows + '</div>' +
      '<div class="kpi-sub">' + c.early_rows + ' early · ' + c.live_tokens + ' live · ' + c.set_aside + ' set aside</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Blind LOO Miss</div>' +
      '<div class="kpi-val">×' + m.loo_blind.median_miss.toFixed(2) + '</div>' +
      '<div class="kpi-sub">' + m.loo_blind.within_3x_pct.toFixed(1) + '% ≤3× · 5f ×' + m.cv_5fold.median_miss.toFixed(2) + ' · ts ×' + m.time_split.median_miss.toFixed(2) + '</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Within 2× / 3× (blind LOO)</div>' +
      '<div class="kpi-val">' + m.accuracy.within.loo_2x.toFixed(1) + '% / ' + m.accuracy.within.loo_3x.toFixed(1) + '%</div>' +
      '<div class="kpi-sub">comps · in-sample ' + m.accuracy.within.insample_2x.toFixed(1) + '% / ' + m.accuracy.within.insample_3x.toFixed(1) + '%</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Best Overall $/hr</div>' +
      '<div class="kpi-val ' + (bestAll && bestAll.econ.nph > 0 ? 'farm' : '') + '">' + esc(bestAllVal) + '</div>' +
      '<div class="kpi-sub">' + esc(bestAllSub) + '</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Best Watchlist $/hr</div>' +
      '<div class="kpi-val ' + (bestWl && bestWl.econ.nph > 0 ? 'farm' : '') + '">' + esc(bestVal) + '</div>' +
      '<div class="kpi-sub">' + esc(bestSub) + '</div>' +
      '</div>' +
      '<div class="kpi">' +
      '<div class="kpi-label">Verdicts (' + fmtUsd(state.capital) + ' · ' + Math.round(state.share * 100) + '%)</div>' +
      '<div class="kpi-val"><span class="pos">' + farmN + '</span> / <span class="gold">' + thinN + '</span> / <span class="neg">' + skipN + '</span></div>' +
      '<div class="kpi-sub">FARM / THIN / SKIP vs 4.5% T-bill</div>' +
      '</div>' +
      '</div>' +
      '<div class="model-strip">' +
      '<span class="formula-chip">log10(FDV) = ' + m.intercept.toFixed(3) + ' + ' + m.slope.toFixed(3) + '·log10(TVL)</span>' +
      '<span class="strip-item">Comps: <strong>' + m.comps_clean + '</strong> clean / ' + m.comps_raw + '</span>' +
      '<span class="strip-item">Blind P10–P90: <strong>' + m.blind_band_p10.toFixed(2) + '×–' + m.blind_band_p90.toFixed(2) + '×</strong></span>' +
      '<span class="strip-item">' + esc(catNote) + '</span>' +
      '<span class="strip-item">Limits: DefiLlama records no token (not proof none exists); snapshot carries no launch dates.</span>' +
      '</div>' +
      '</section>'
    );
  }

  function renderTabsAndEcon() {
    const c = DATA.counts;
    const tabs = [
      { id: 'board', label: 'Pre-Token Board (' + c.board_rows + ')' },
      { id: 'live', label: 'Live Tokens / Comps (' + c.live_tokens + ')' },
      { id: 'aside', label: 'Set Aside (' + c.set_aside + ')' },
      { id: 'model', label: 'Model & Limits' },
    ];

    return (
      '<div class="tabs-bar">' +
      '<div class="tabs">' +
      tabs.map(function (t) {
        return '<button type="button" class="tab-btn' + (state.tab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') +
      '</div>' +
      econControls() +
      '</div>'
    );
  }

  function wlTag(r, full) {
    if (r.on_watchlist) return ' <span class="badge badge-wl">' + (full ? 'WATCHLIST' : 'WL') + '</span>';
    if (r.tvl_usd >= DATA.floor_usd) {
      return ' <span class="badge badge-offwl" title="TVL ≥ $50M with no token recorded, excluded from snapshot watchlist by DefiLlama parentProtocol rule">OFF-WL · PARENT</span>';
    }
    return '';
  }

  function nearestComps(tvlUsd, count) {
    const logTvl = Math.log10(Math.max(1, tvlUsd));
    return DATA.live_tokens
      .filter(function (c) { return c.in_comps && c.mcap_usd > 0 && c.tvl_usd > 0; })
      .map(function (c) { return { c: c, d: Math.abs(Math.log10(c.tvl_usd) - logTvl) }; })
      .sort(function (a, b) { return a.d - b.d || a.c.slug.localeCompare(b.c.slug); })
      .slice(0, count)
      .map(function (x) { return x.c; });
  }

  function renderDetail(item) {
    const r = item.row;
    const e = item.econ;

    const defaultByNph = DATA.board
      .slice()
      .sort(function (a, b) { return b.net_per_hour - a.net_per_hour || a.rank - b.rank; });
    const nphRank = defaultByNph.findIndex(function (x) { return x.slug === r.slug; }) + 1;

    const sensRows = CAPITALS.map(function (cap) {
      const cells = SHARES.map(function (sh) {
        const se = calcEcon(r, cap, sh);
        const isCur = cap === state.capital && sh === state.share;
        const cls = (se.verdict === 'FARM' ? 'pos' : se.verdict === 'THIN' ? 'gold' : 'neg') + (isCur ? ' sens-active' : '');
        return '<td class="' + cls + '">' + fmtUsd(se.net) + ' <span class="mute">(' + se.verdict + ')</span></td>';
      }).join('');
      return '<tr><td><strong>' + fmtUsd(cap) + '</strong></td>' + cells + '</tr>';
    }).join('');

    const comps = nearestComps(r.tvl_usd, 5);
    const compsRows = comps.map(function (c) {
      return (
        '<tr>' +
        '<td>' + esc(c.name) + (c.symbol ? ' <span class="mute mono">' + esc(c.symbol) + '</span>' : '') + '</td>' +
        '<td>' + fmtUsd(c.tvl_usd) + '</td>' +
        '<td>' + fmtUsd(c.mcap_usd) + '</td>' +
        '<td>' + (c.mcap_tvl_ratio != null ? c.mcap_tvl_ratio.toFixed(2) + '×' : '—') + '</td>' +
        '</tr>'
      );
    }).join('');

    const stepsHtml = r.farm_steps.map(function (st) {
      return '<li>' + esc(st) + '</li>';
    }).join('');

    return (
      '<section class="detail-panel" id="detail-panel">' +
      '<div class="detail-head">' +
      '<div>' +
      '<h2>#' + r.rank + ' ' + esc(r.name) + wlTag(r, true) + ' ' + verdictBadge(e.verdict) + '</h2>' +
      '<div class="dim">' + esc(r.category) + ' · Chains: ' + esc(r.chains.slice(0, 6).join(', ')) + (r.chains.length > 6 ? ' +' + (r.chains.length - 6) : '') + ' · Listed: ' + esc(r.listed_at || 'Unknown') + ' (' + fmtAge(r.age_days) + ') · Snapshot: ' + esc(DATA.as_of) + '</div>' +
      '<div class="why-rank">Why this rank: #' + r.rank + ' of ' + DATA.board.length + ' by Implied FDV (' + fmtUsd(r.implied_value_usd) + ') · #' + nphRank + ' of ' + DATA.board.length + ' by Net $/hr (' + fmtUsd(r.net_per_hour) + '/hr at default $1,000 / 10% airdrop)</div>' +
      '</div>' +
      '<button type="button" class="close-btn" id="btn-close-detail">Close Detail ×</button>' +
      '</div>' +
      '<div class="detail-grid">' +
      '<div class="card">' +
      '<h3>Model Breakdown (Snapshot-Derived)</h3>' +
      '<div class="kv-list">' +
      '<span class="k">Protocol TVL (7d change)</span><span class="v">' + fmtUsd(r.tvl_usd) + ' (' + fmtPct(r.change_7d, true) + ')</span>' +
      '<span class="k">OLS Comps Curve FDV</span><span class="v">' + fmtUsd(r.curve_usd) + '</span>' +
      '<span class="k">2-Week Growth Factor (from 7d rate, clamped ±30%)</span><span class="v">×' + r.growth_mult.toFixed(3) + '</span>' +
      '<span class="k">Age Seasoning (0.80 → 1.00 at 3y)</span><span class="v">×' + r.seasoning_mult.toFixed(3) + '</span>' +
      '<span class="k">Implied Token Value</span><span class="v gold">' + fmtUsd(r.implied_value_usd) + '</span>' +
      '<span class="k">Blind LOO Band (P10–P90, not symmetric fit)</span><span class="v">' + fmtUsd(r.band_low_usd) + ' – ' + fmtUsd(r.band_high_usd) + '</span>' +
      '<span class="k">Cohort Launch Odds (' + esc(r.category) + ' · ' + esc(r.age_bucket) + ')</span><span class="v">' + (r.launch_odds * 100).toFixed(1) + '% (' + r.cohort_tokens + '/' + r.cohort_total + ' live)' + thinWarn(r.cohort_tokens, r.cohort_total) + '</span>' +
      '<span class="k">Expected Value (Implied × Odds)</span><span class="v">' + fmtUsd(r.expected_value_usd) + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="card">' +
      '<h3>Live Farm Economics (' + fmtUsd(state.capital) + ' · ' + Math.round(state.share * 100) + '% Airdrop)</h3>' +
      '<div class="kv-list">' +
      '<span class="k">Pro-Rata Expected Airdrop</span><span class="v">' + fmtUsd(e.gross) + '</span>' +
      '<span class="k">T-Bill Opportunity Cost (4.5% APR · ' + r.hold_days + 'd)</span><span class="v neg">-' + fmtUsd(e.tbillCost) + '</span>' +
      '<span class="k">Estimated Gas (' + r.tx_count + ' txs on ' + esc(r.main_chain) + ')</span><span class="v neg">-' + fmtUsd(r.gas_usd) + '</span>' +
      '<span class="k">Net Expected Profit</span><span class="v ' + (e.net > 0 ? 'pos' : 'neg') + '">' + fmtUsd(e.net) + '</span>' +
      '<span class="k">Net per Hour (' + r.effort_hours.toFixed(2) + ' hrs effort)</span><span class="v ' + (e.nph >= FARM_NPH ? 'pos' : e.nph > 0 ? 'gold' : 'neg') + '">' + fmtUsd(e.nph) + '/hr</span>' +
      '<span class="k">Break-Even Threshold</span><span class="v">' + esc(e.breakevenLine) + '</span>' +
      '<span class="k">Recommended Sizing (TVL-scaled)</span><span class="v">' + fmtUsd(r.rec_capital_usd) + ' · ' + r.hold_days + 'd hold</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="detail-grid">' +
      '<div class="card card-plan">' +
      '<h3>Concrete Farm Plan (' + r.farm_steps.length + ' Steps)</h3>' +
      '<ol class="steps-list">' + stepsHtml + '</ol>' +
      '</div>' +
      '<div class="detail-stack">' +
      '<div class="card">' +
      '<h3>Sensitivity Matrix (Net Profit by Capital × Airdrop Share)</h3>' +
      '<table class="sens-table">' +
      '<thead><tr><th>Capital</th><th>5% Airdrop</th><th>10% Airdrop</th><th>20% Airdrop</th></tr></thead>' +
      '<tbody>' + sensRows + '</tbody>' +
      '</table>' +
      '</div>' +
      '<div class="card">' +
      '<h3>Cohort &amp; Comps Context (5 Nearest Live Comps by TVL)</h3>' +
      '<div class="dim" style="font-size:11.5px;margin-bottom:5px;">Cohort <strong style="color:var(--ink);">' + esc(r.category) + ' · ' + esc(r.age_bucket) + '</strong>: <strong style="color:var(--ink);">' + r.cohort_tokens + '/' + r.cohort_total + '</strong> already have a token → <strong style="color:var(--gold);">' + (r.launch_odds * 100).toFixed(1) + '%</strong> smoothed launch odds. ' + thinWarn(r.cohort_tokens, r.cohort_total) + '</div>' +
      '<table class="comps-table">' +
      '<thead><tr><th>Live Comp</th><th>TVL</th><th>Actual FDV</th><th>FDV/TVL</th></tr></thead>' +
      '<tbody>' + compsRows + '</tbody>' +
      '</table>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderBoardTab(enriched) {
    const q = state.search.trim().toLowerCase();
    const filtered = enriched.filter(function (item) {
      const r = item.row;
      if (state.watchlistOnly && !r.on_watchlist) return false;
      if (state.category !== 'ALL' && r.category !== state.category) return false;
      if (state.chain !== 'ALL' && r.main_chain !== state.chain) return false;
      if (state.verdict !== 'ALL' && item.econ.verdict !== state.verdict) return false;
      if (q) {
        const hay = (r.name + ' ' + r.slug + ' ' + r.category + ' ' + r.chains.join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const dir = state.sortDir === 'asc' ? 1 : -1;
    filtered.sort(function (a, b) {
      let va, vb;
      switch (state.sortBy) {
        case 'tvl_usd': va = a.row.tvl_usd; vb = b.row.tvl_usd; break;
        case 'age_days': va = a.row.age_days == null ? -1 : a.row.age_days; vb = b.row.age_days == null ? -1 : b.row.age_days; break;
        case 'category': return dir * a.row.category.localeCompare(b.row.category) || a.row.rank - b.row.rank;
        case 'expected_value_usd': va = a.row.expected_value_usd; vb = b.row.expected_value_usd; break;
        case 'net_per_hour': va = a.econ.nph; vb = b.econ.nph; break;
        default: va = a.row.implied_value_usd; vb = b.row.implied_value_usd; break;
      }
      return dir * (va - vb) || a.row.rank - b.row.rank;
    });

    const selectedItem = state.selectedSlug
      ? enriched.find(function (x) { return x.row.slug === state.selectedSlug; })
      : null;

    const catOpts = '<option value="ALL">All Categories</option>' +
      DATA.categories.map(function (c) {
        return '<option value="' + esc(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('');

    const chainOpts = '<option value="ALL">All Chains</option>' +
      DATA.chains.map(function (c) {
        return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('');

    const sortOpts = [
      ['implied_value_usd', 'Sort: Implied Value'],
      ['expected_value_usd', 'Sort: Expected Value'],
      ['net_per_hour', 'Sort: Net $/hr'],
      ['tvl_usd', 'Sort: TVL'],
      ['age_days', 'Sort: Age'],
      ['category', 'Sort: Category'],
    ].map(function (pair) {
      return '<option value="' + pair[0] + '"' + (state.sortBy === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
    }).join('');

    const verdictOpts = ['ALL', 'FARM', 'THIN', 'SKIP'].map(function (v) {
      return '<option value="' + v + '"' + (state.verdict === v ? ' selected' : '') + '>' + (v === 'ALL' ? 'All Verdicts' : v) + '</option>';
    }).join('');

    const rowsHtml = filtered.map(function (item) {
      const r = item.row;
      const e = item.econ;
      const selCls = state.selectedSlug === r.slug ? ' selected' : '';
      const c7Cls = r.change_7d == null ? 'mute' : r.change_7d >= 0 ? 'pos' : 'neg';
      return (
        '<tr class="clickable' + selCls + '" data-slug="' + esc(r.slug) + '">' +
        '<td class="rank-num">#' + r.rank + '</td>' +
        '<td>' +
        '<div class="proto-name">' + esc(r.name) + wlTag(r, false) + '</div>' +
        '<div class="proto-sub">' + esc(r.main_chain) + (r.chains.length > 1 ? ' +' + (r.chains.length - 1) : '') + ' · ' + r.hold_days + 'd hold · gas ' + fmtUsd(r.gas_usd) + '</div>' +
        '</td>' +
        '<td>' + esc(r.category) + '</td>' +
        '<td class="num mono">' + fmtUsd(r.tvl_usd) + '<span class="sub-line ' + c7Cls + '">7d ' + fmtPct(r.change_7d, true) + '</span></td>' +
        '<td class="num mono">' + fmtAge(r.age_days) + '<span class="sub-line">' + esc(r.age_bucket) + '</span></td>' +
        '<td class="num mono"><strong>' + fmtUsd(r.implied_value_usd) + '</strong><span class="sub-line">' + fmtUsd(r.band_low_usd) + '–' + fmtUsd(r.band_high_usd) + '</span></td>' +
        '<td class="num mono">' + fmtUsd(r.expected_value_usd) + '<span class="sub-line">' + Math.round(r.launch_odds * 100) + '% cohort odds</span></td>' +
        '<td class="num mono ' + (e.net > 0 ? 'pos' : 'neg') + '">' + fmtUsd(e.net) + '<span class="sub-line">' + fmtUsd(e.nph) + '/hr</span></td>' +
        '<td>' + verdictBadge(e.verdict) + '<span class="sub-line">' + esc(e.breakevenLine) + '</span></td>' +
        '</tr>'
      );
    }).join('');

    return (
      (selectedItem ? renderDetail(selectedItem) : '') +
      (state.watchlistOnly || state.category !== 'ALL' || state.chain !== 'ALL' || state.verdict !== 'ALL' || q ? '' : renderEvidence()) +
      '<div class="filters-bar">' +
      '<input type="search" id="inp-search" placeholder="Search protocol, slug, category, chain…" value="' + esc(state.search) + '">' +
      '<select id="sel-cat">' + catOpts + '</select>' +
      '<select id="sel-chain">' + chainOpts + '</select>' +
      '<select id="sel-verdict">' + verdictOpts + '</select>' +
      '<select id="sel-sort">' + sortOpts + '</select>' +
      '<button type="button" id="btn-wl" class="wl-toggle' + (state.watchlistOnly ? ' on' : '') + '">★ Watchlist Only (' + DATA.counts.watchlist_covered + ')</button>' +
      '<span class="filter-meta">Showing ' + filtered.length + ' / ' + DATA.board.length + '</span>' +
      '</div>' +
      '<div class="table-wrap">' +
      '<table>' +
      '<thead><tr>' +
      '<th>Rank</th>' +
      '<th>Protocol</th>' +
      '<th class="sortable' + (state.sortBy === 'category' ? ' sorted' : '') + '" data-sort="category">Category</th>' +
      '<th class="num sortable' + (state.sortBy === 'tvl_usd' ? ' sorted' : '') + '" data-sort="tvl_usd">TVL / 7d</th>' +
      '<th class="num sortable' + (state.sortBy === 'age_days' ? ' sorted' : '') + '" data-sort="age_days">Age</th>' +
      '<th class="num sortable' + (state.sortBy === 'implied_value_usd' ? ' sorted' : '') + '" data-sort="implied_value_usd">Implied FDV (P10–P90)</th>' +
      '<th class="num sortable' + (state.sortBy === 'expected_value_usd' ? ' sorted' : '') + '" data-sort="expected_value_usd">Expected Value</th>' +
      '<th class="num sortable' + (state.sortBy === 'net_per_hour' ? ' sorted' : '') + '" data-sort="net_per_hour">Net / $/hr</th>' +
      '<th>Verdict &amp; Break-Even</th>' +
      '</tr></thead>' +
      '<tbody>' + (rowsHtml || '<tr><td colspan="9" class="dim" style="text-align:center;padding:24px;">No protocols match the current filters.</td></tr>') + '</tbody>' +
      '</table>' +
      '</div>'
    );
  }

  function renderLiveTab() {
    const q = state.search.trim().toLowerCase();
    const rows = DATA.live_tokens.filter(function (r) {
      if (!q) return true;
      return (r.name + ' ' + (r.symbol || '') + ' ' + r.category + ' ' + r.main_chain).toLowerCase().indexOf(q) >= 0;
    });
    const html = rows.map(function (r) {
      return (
        '<tr>' +
        '<td><div class="proto-name">' + esc(r.name) + (r.symbol ? ' <span class="mono dim">' + esc(r.symbol) + '</span>' : '') + (r.in_comps ? ' <span class="badge badge-comp">COMPS</span>' : '') + '</div><div class="proto-sub">' + esc(r.main_chain) + ' · listed ' + esc(r.listed_at || 'Unknown') + '</div></td>' +
        '<td>' + esc(r.category) + '</td>' +
        '<td class="num mono">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num mono"><strong>' + (r.mcap_usd ? fmtUsd(r.mcap_usd) : '—') + '</strong></td>' +
        '<td class="num mono">' + (r.mcap_tvl_ratio != null ? r.mcap_tvl_ratio.toFixed(2) + '×' : '—') + '</td>' +
        '<td class="num mono">' + fmtUsd(r.curve_implied_usd) + '</td>' +
        '<td class="num mono">' + (r.vs_curve_mult != null ? r.vs_curve_mult.toFixed(2) + '×' : '—') + '</td>' +
        '</tr>'
      );
    }).join('');
    return (
      '<div class="filters-bar">' +
      '<input type="search" id="inp-search" placeholder="Search live-token comps by name, symbol, category…" value="' + esc(state.search) + '">' +
      '<span class="filter-meta">' + rows.length + ' live tokens (' + DATA.model.comps_clean + ' used in clean OLS comps curve)</span>' +
      '</div>' +
      '<div class="table-wrap"><table>' +
      '<thead><tr><th>Protocol &amp; Ticker</th><th>Category</th><th class="num">TVL</th><th class="num">Market Cap</th><th class="num">MCAP / TVL</th><th class="num">Curve Implied</th><th class="num">Actual / Curve</th></tr></thead>' +
      '<tbody>' + html + '</tbody>' +
      '</table></div>'
    );
  }

  function renderAsideTab() {
    const q = state.search.trim().toLowerCase();
    const rows = DATA.set_aside.filter(function (r) {
      if (!q) return true;
      return (r.name + ' ' + r.category + ' ' + r.main_chain + ' ' + r.reason).toLowerCase().indexOf(q) >= 0;
    });
    const html = rows.map(function (r) {
      return (
        '<tr>' +
        '<td><strong>' + esc(r.name) + '</strong><div class="proto-sub">' + esc(r.main_chain) + '</div></td>' +
        '<td>' + esc(r.category) + '</td>' +
        '<td class="num mono">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="dim">' + esc(r.reason) + '</td>' +
        '</tr>'
      );
    }).join('');
    return (
      '<div class="filters-bar">' +
      '<input type="search" id="inp-search" placeholder="Search set-aside protocols or exclusion reason…" value="' + esc(state.search) + '">' +
      '<span class="filter-meta">' + rows.length + ' excluded from ranking (exchanges, bridges, wrapped/staked, versioned)</span>' +
      '</div>' +
      '<div class="table-wrap"><table>' +
      '<thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th><th>Why Excluded From Pre-Token Ranking</th></tr></thead>' +
      '<tbody>' + html + '</tbody>' +
      '</table></div>'
    );
  }

  function renderModelTab() {
    const m = DATA.model;
    return (
      '<div class="model-grid">' +
      '<div class="card">' +
      '<h3>1. OLS Comps Curve &amp; Cleaning</h3>' +
      '<div class="kv-list">' +
      '<span class="k">Formula (refit every run)</span><span class="v">log10(FDV) = ' + m.intercept.toFixed(4) + ' + ' + m.slope.toFixed(4) + '·log10(TVL)</span>' +
      '<span class="k">In-Sample R²</span><span class="v">' + m.r2.toFixed(4) + '</span>' +
      '<span class="k">Raw Live Tokens w/ MCAP</span><span class="v">' + m.comps_raw + '</span>' +
      '<span class="k">Dropped: Bridges</span><span class="v">' + m.comps_dropped.bridges + '</span>' +
      '<span class="k">Dropped: CEX</span><span class="v">' + m.comps_dropped.cex + '</span>' +
      '<span class="k">Dropped: Version Listings</span><span class="v">' + m.comps_dropped.versioned + '</span>' +
      '<span class="k">Dropped: Extreme MCAP/TVL (&gt;50× or &lt;1/500)</span><span class="v">' + m.comps_dropped.extreme_ratio + '</span>' +
      '<span class="k">Clean Comps Used</span><span class="v gold">' + m.comps_clean + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="card" style="grid-column:1 / -1;">' +
      '<h3>2. Honest Model Limits &amp; Risk Disclosures</h3>' +
      '<ul class="limits-list">' +
      '<li><strong>Wide dispersion is real:</strong> Even after cleaning outliers, crypto token valuations vary widely around TVL (LOO median miss ×' + m.loo_blind.median_miss.toFixed(2) + ', blind P10–P90 band ' + m.blind_band_p10.toFixed(2) + '×–' + m.blind_band_p90.toFixed(2) + '×). Implied values are cross-sectional comps estimates, not price targets.</li>' +
      '<li><strong>No launch dates:</strong> The sealed DefiLlama snapshot carries no roadmap or TGE dates. Launch odds reflect only the historical share of same-category, same-age protocols that record a token.</li>' +
      '<li><strong>DefiLlama record ≠ proof:</strong> Saying a protocol records no token means both gecko_id and symbol are null in the snapshot — it does not prove no token exists elsewhere.</li>' +
      '<li><strong>Smart-contract &amp; dilution risk:</strong> Farm economics compare pro-rata expected airdrop against a 4.5% T-bill benchmark and chain-calibrated gas, excluding smart-contract exploit risk, sybil clawbacks, and future TVL inflows.</li>' +
      '</ul>' +
      '</div>' +
      '</div>'
    );
  }

  function renderDetailTopBar() {
    return (
      '<div class="detail-topbar">' +
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
      '<button type="button" class="close-btn" id="btn-close-detail">← Back to Board (' + DATA.counts.board_rows + ')</button>' +
      '<span class="mono" style="color:var(--gold);font-weight:700;font-size:12px;">TOKEN LAUNCH RADAR</span>' +
      '<span class="mono dim" style="font-size:11px;">Snapshot ' + esc(DATA.as_of) + ' · v3.1 LOO ×' + SW.v3.loo.toFixed(2) + ' (v1 ×' + SW.v1.loo.toFixed(2) + ') · 5f ×' + SW.v3.cv5.toFixed(2) + ' · ts ×' + SW.v3.ts.toFixed(2) + ' · R² ' + SW.v3.r2.toFixed(3) + '</span>' +
      '</div>' +
      econControls() +
      '</div>'
    );
  }

  function render() {
    const enriched = computeBoardWithEcon();
    const selectedItem = state.tab === 'board' && state.selectedSlug
      ? enriched.find(function (x) { return x.row.slug === state.selectedSlug; })
      : null;

    if (selectedItem) {
      root.innerHTML =
        renderDetailTopBar() +
        renderDetail(selectedItem) +
        '<footer class="footer-note">' +
        '<span>Source: ' + esc(DATA.source) + '</span>' +
        '<span>Snapshot date: ' + esc(DATA.as_of) + ' · All figures computed locally from sealed snapshot</span>' +
        '</footer>';
      bindEvents();
      return;
    }

    let body = '';
    if (state.tab === 'board') body = renderBoardTab(enriched);
    else if (state.tab === 'live') body = renderLiveTab();
    else if (state.tab === 'aside') body = renderAsideTab();
    else body = renderModelTab();

    root.innerHTML =
      renderHero(enriched) +
      renderTabsAndEcon() +
      body +
      '<footer class="footer-note">' +
      '<span>Source: ' + esc(DATA.source) + '</span>' +
      '<span>Snapshot date: ' + esc(DATA.as_of) + ' · All figures computed locally from sealed snapshot</span>' +
      '</footer>';

    bindEvents();
  }

  function bindEvents() {
    root.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        state.search = '';
        render();
      });
    });

    const selCap = document.getElementById('sel-cap');
    if (selCap) {
      selCap.addEventListener('change', function () {
        state.capital = Number(selCap.value);
        render();
      });
    }

    const selShare = document.getElementById('sel-share');
    if (selShare) {
      selShare.addEventListener('change', function () {
        state.share = Number(selShare.value);
        render();
      });
    }

    const inpSearch = document.getElementById('inp-search');
    if (inpSearch) {
      inpSearch.addEventListener('input', function () {
        const pos = inpSearch.selectionStart;
        state.search = inpSearch.value;
        render();
        const next = document.getElementById('inp-search');
        if (next) {
          next.focus();
          if (pos != null) next.setSelectionRange(pos, pos);
        }
      });
    }

    const selCat = document.getElementById('sel-cat');
    if (selCat) selCat.addEventListener('change', function () { state.category = selCat.value; render(); });

    const selChain = document.getElementById('sel-chain');
    if (selChain) selChain.addEventListener('change', function () { state.chain = selChain.value; render(); });

    const selVerdict = document.getElementById('sel-verdict');
    if (selVerdict) selVerdict.addEventListener('change', function () { state.verdict = selVerdict.value; render(); });

    const selSort = document.getElementById('sel-sort');
    if (selSort) {
      selSort.addEventListener('change', function () {
        state.sortBy = selSort.value;
        state.sortDir = state.sortBy === 'category' ? 'asc' : 'desc';
        render();
      });
    }

    const btnRefit = document.getElementById('btn-refit');
    if (btnRefit) {
      btnRefit.addEventListener('click', function () {
        state.refit = window.RadarRefit.run(DATA.live_tokens, state.refitK);
        render();
      });
    }
    const selRefitK = document.getElementById('sel-refitk');
    if (selRefitK) selRefitK.addEventListener('change', function () { state.refitK = Number(selRefitK.value); state.refit = null; render(); });

    const btnWl = document.getElementById('btn-wl');
    if (btnWl) {
      btnWl.addEventListener('click', function () {
        state.watchlistOnly = !state.watchlistOnly;
        render();
      });
    }

    root.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        const col = th.getAttribute('data-sort');
        if (state.sortBy === col) state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
        else { state.sortBy = col; state.sortDir = col === 'category' ? 'asc' : 'desc'; }
        render();
      });
    });

    root.querySelectorAll('tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        const slug = tr.getAttribute('data-slug');
        state.selectedSlug = state.selectedSlug === slug ? null : slug;
        render();
        if (state.selectedSlug) {
          const panel = document.getElementById('detail-panel');
          if (panel) panel.scrollIntoView({ behavior: 'instant', block: 'start' });
        }
      });
    });

    root.querySelectorAll('.close-btn').forEach(function (btnClose) {
      btnClose.addEventListener('click', function () {
        state.selectedSlug = null;
        render();
      });
    });
  }

  function applyHash() {
    const h = window.location.hash || '';
    if (h.startsWith('#detail=')) {
      state.selectedSlug = decodeURIComponent(h.slice(8));
      state.tab = 'board';
    } else if (h === '#watchlist') {
      state.watchlistOnly = true;
      state.tab = 'board';
    } else if (h === '#farm') {
      state.verdict = 'FARM';
      state.sortBy = 'net_per_hour';
      state.tab = 'board';
    } else if (h === '#refit') {
      state.refit = window.RadarRefit.run(DATA.live_tokens, state.refitK);
    } else if (h.startsWith('#f=')) {
      const q = {};
      h.slice(3).split('&').forEach(function (kv) { const p = kv.split('='); q[p[0]] = decodeURIComponent(p[1] || ''); });
      state.verdict = q.v || 'ALL';
      state.watchlistOnly = q.wl === '1';
      state.sortBy = q.sort || state.sortBy;
      state.category = q.cat || 'ALL';
    } else if (h === '#model') {
      state.tab = 'model';
    }
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && state.selectedSlug) {
      state.selectedSlug = null;
      render();
    }
  });

  applyHash();
  render();
})();
