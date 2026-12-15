/* 细胞小屋 · 手账版 — 轻量 SVG 图表（无第三方依赖） */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var Viz = NB.Viz = {};

  function empty(text) {
    return '<div class="viz-empty">' + U.esc(text || '还没有足够的数据') + '</div>';
  }

  function fmtShort(at) {
    var d = new Date(at);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function fmtVal(v, opts) {
    if (opts.fmt) return opts.fmt(v);
    if (Math.abs(v) >= 10000) return U.fmtSci(v, 1) + (opts.unit || '');
    return Math.round(v) + (opts.unit || '');
  }

  /* 折线：points = [{at, value}]，value 允许 null（断线，不补 0） */
  Viz.line = function (points, opts) {
    opts = opts || {};
    points = (points || []).filter(function (p) { return p && isFinite(p.value); });
    if (!points.length) return empty(opts.empty || '还没有记录过这个数值');
    var W = 340, H = 150, L = 12, R = 12, T = 22, B = 28;
    var max = opts.max == null ? 100 : opts.max;
    var min = opts.min == null ? 0 : opts.min;
    var span = Math.max(1, max - min);
    var innerW = W - L - R, innerH = H - T - B;
    var n = points.length;
    var t0 = points[0].at, t1 = points[n - 1].at;
    var byTime = isFinite(t0) && isFinite(t1) && t1 > t0;
    function x(p, i) {
      if (byTime) return L + innerW * (U.clamp(p.at, t0, t1) - t0) / (t1 - t0);
      return L + (n <= 1 ? innerW / 2 : innerW * i / (n - 1));
    }
    function y(v) { return T + innerH - (U.clamp(v, min, max) - min) / span * innerH; }

    var grid = '';
    [0, .5, 1].forEach(function (frac) {
      var gy = T + innerH - frac * innerH;
      var val = min + span * frac;
      grid += '<line x1="' + L + '" y1="' + gy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + gy.toFixed(1) + '" class="viz-grid"/>' +
        '<text x="' + (L + 2) + '" y="' + (gy - 3).toFixed(1) + '" class="viz-tick">' + U.esc(fmtVal(val, opts)) + '</text>';
    });

    var d = '', dots = '';
    points.forEach(function (p, i) {
      var px = x(p, i);
      d += (i ? ' L' : 'M') + px.toFixed(1) + ' ' + y(p.value).toFixed(1);
      dots += '<circle cx="' + px.toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="3.2" class="viz-dot"><title>' +
        U.esc(fmtShort(p.at) + ' · ' + fmtVal(p.value, opts)) + '</title></circle>';
    });

    var last = points[n - 1];
    var foot = '<div class="viz-foot"><span>' + U.esc(fmtShort(points[0].at)) + '</span>' +
      '<span>' + U.esc(opts.label || '') + '</span>' +
      '<span>' + U.esc(fmtShort(points[n - 1].at)) + '</span></div>';

    return '<div class="viz viz-line"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.esc(opts.label || '趋势') + '">' +
      grid + '<path d="' + d + '" class="viz-path"/>' + dots +
      '<text x="' + (W - R) + '" y="13" text-anchor="end" class="viz-last">' + U.esc(fmtVal(last.value, opts)) + '</text>' +
      '</svg>' + foot + '</div>';
  };

  /* 柱状：items = [{label, value, color}] */
  Viz.bars = function (items, opts) {
    opts = opts || {};
    items = items || [];
    if (!items.length) return empty(opts.empty || '还没有足够的数据');
    var W = 340, H = 138, L = 10, R = 10, T = 14, B = 30;
    var max = Math.max(1, opts.max != null ? Number(opts.max) : Math.max.apply(null, items.map(function (x) { return Number(x.value) || 0; }).concat([1])));
    var innerW = W - L - R, innerH = H - T - B;
    var gap = Math.min(10, innerW / items.length * 0.28);
    var bw = Math.min(46, Math.max(7, (innerW - gap * (items.length - 1)) / items.length));
    var totalW = bw * items.length + gap * (items.length - 1);
    var startX = L + (innerW - totalW) / 2;
    var bars = '', labels = '', values = '';
    items.forEach(function (it, i) {
      var v = Math.max(0, Number(it.value) || 0);
      var h = v ? Math.max(3, v / max * innerH) : 0;
      var x = startX + i * (bw + gap);
      var y = T + innerH - h;
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) +
        '" rx="3" class="viz-bar" style="--c:' + (it.color || 'var(--teal)') + '"><title>' + U.esc(it.label + ' · ' + v + (opts.unit || '')) + '</title></rect>';
      if (items.length <= 7) {
        values += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + Math.max(10, y - 4).toFixed(1) + '" text-anchor="middle" class="viz-val">' + U.esc(String(v)) + '</text>';
      }
      if (items.length <= 12 || i % Math.ceil(items.length / 8) === 0) {
        labels += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" class="viz-tick">' + U.esc(it.label) + '</text>';
      }
    });
    return '<div class="viz viz-bars"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.esc(opts.label || '柱状图') + '">' +
      '<line x1="' + L + '" y1="' + (T + innerH) + '" x2="' + (W - R) + '" y2="' + (T + innerH) + '" class="viz-axis"/>' +
      bars + values + labels + '</svg></div>';
  };

  /* 热力图：items = [{key, at, count, level}]，按 7 列排 */
  Viz.heatmap = function (items, opts) {
    opts = opts || {};
    items = items || [];
    if (!items.length) return empty(opts.empty || '还没有记录');
    var cells = items.map(function (it) {
      return '<span class="hm-cell hm-l' + (it.level || 0) + '" title="' + U.esc(U.fmtDate(it.at) + ' · ' + it.count + ' 条记录') + '"></span>';
    }).join('');
    return '<div class="viz viz-heat"><div class="hm-grid">' + cells + '</div>' +
      '<div class="hm-foot"><span>少</span><i class="hm-key hm-l1"></i><i class="hm-key hm-l2"></i><i class="hm-key hm-l3"></i><i class="hm-key hm-l4"></i><span>多</span></div></div>';
  };

  Viz.empty = empty;
  NB.Viz = Viz;
})();
