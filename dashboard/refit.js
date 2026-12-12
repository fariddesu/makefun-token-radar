// In-browser refit of the comps curve from the frozen snapshot (no network, no dependencies).
// Same cleaning (embedded as in_comps), same three harnesses as the build: LOO blind, 5-fold (slug order, i % 5), time-split.
(function () {
  'use strict';

  function ols(pts) {
    var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0, i;
    for (i = 0; i < n; i++) { sx += pts[i].x; sy += pts[i].y; sxx += pts[i].x * pts[i].x; sxy += pts[i].x * pts[i].y; }
    var mx = sx / n, my = sy / n, d = sxx - n * mx * mx;
    var b = d === 0 ? 0 : (sxy - n * mx * my) / d;
    return { a: my - b * mx, b: b, n: n };
  }

  function median(v) {
    var s = v.slice().sort(function (p, q) { return p - q; }), m = s.length >> 1;
    return s.length === 0 ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  // Global curve plus a curve per category with >= minN points, each shrunk toward global by n / (n + 10).
  function fit(train, minN) {
    var g = ols(train), by = {}, cats = {};
    train.forEach(function (t) { (by[t.cat] = by[t.cat] || []).push(t); });
    Object.keys(by).forEach(function (c) {
      if (by[c].length < minN) return;
      var f = ols(by[c]), w = by[c].length / (by[c].length + 10);
      cats[c] = { a: w * f.a + (1 - w) * g.a, b: w * f.b + (1 - w) * g.b, n: by[c].length, w: w };
    });
    return { g: g, cats: cats };
  }

  function miss(m, t) {
    var c = m.cats[t.cat] || m.g;
    return Math.pow(10, Math.abs(c.a + c.b * t.x - t.y));
  }

  function run(liveTokens, minN) {
    var pts = liveTokens
      .filter(function (r) { return r.in_comps && r.comp_idx !== null; })
      .sort(function (p, q) { return p.comp_idx - q.comp_idx; })
      .map(function (r) {
        return { x: Math.log10(r.tvl_usd), y: Math.log10(r.mcap_usd), cat: r.category, at: r.listed_at };
      });
    var all = fit(pts, minN), loo = [], cv = [], ts = [], k, i;
    var my = pts.reduce(function (s, p) { return s + p.y; }, 0) / pts.length, ssr = 0, sst = 0;
    pts.forEach(function (p) { ssr += Math.pow(p.y - all.g.a - all.g.b * p.x, 2); sst += Math.pow(p.y - my, 2); });
    for (i = 0; i < pts.length; i++) {
      loo.push(miss(fit(pts.filter(function (_, j) { return j !== i; }), minN), pts[i]));
    }
    for (k = 0; k < 5; k++) {
      var m5 = fit(pts.filter(function (_, j) { return j % 5 !== k; }), minN);
      pts.filter(function (_, j) { return j % 5 === k; }).forEach(function (t) { cv.push(miss(m5, t)); });
    }
    var dated = pts.filter(function (p) { return p.at; });
    var mt = fit(dated.filter(function (p) { return p.at < '2025-01-01'; }), minN);
    dated.filter(function (p) { return p.at >= '2025-01-01'; }).forEach(function (t) { ts.push(miss(mt, t)); });
    return {
      minN: minN, n: pts.length, a: all.g.a, b: all.g.b, r2: 1 - ssr / sst,
      loo: median(loo), cv5: median(cv), ts: median(ts), tsN: ts.length, cats: Object.keys(all.cats).sort(),
    };
  }

  window.RadarRefit = { run: run };
})();
