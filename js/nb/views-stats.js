/* 细胞小屋 · 手账版 — 回顾 / 统计 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var Views = NB.Views = NB.Views || {};

  var days = 7;

  Views.stats = function () {
    var now = Date.now();
    var st = Data.stats(days, now);
    var bars = st.byDay;
    if (days > 30) {
      // 90 天按周聚合，避免 90 根细柱挤在右侧、前 80 天空白
      bars = [];
      for (var bi = 0; bi < st.byDay.length; bi += 7) {
        var chunk = st.byDay.slice(bi, bi + 7);
        var sum = chunk.reduce(function (n, x) { return n + x.count; }, 0);
        bars.push({ at: chunk[0].at, count: sum });
      }
    }
    var maxDay = Math.max.apply(null, bars.map(function (x) { return x.count; }).concat([1]));
    var total = st.count || 1;
    var types = Object.keys(st.byType).sort(function (a, b) { return st.byType[b] - st.byType[a]; });
    var week = Data.weeklySummary(now, days);

    var hero = '<div class="stats-hero">' +
      '<div class="stats-big"><b>' + st.count + '</b><span>条记录</span></div>' +
      '<div class="stats-sub"><div><b>' + st.active + '</b><span>在养</span></div>' +
      '<div><b>' + st.streak + '</b><span>连续天数</span></div>' +
      '<div><b>' + st.fromReminder + '</b><span>从提醒记录</span></div></div></div>';

    var chart = '<section class="block"><div class="block-head"><h2>节奏</h2>' +
      '<div class="segmented segmented--sm" id="stats-range">' +
      [7, 30, 90].map(function (n) { return '<button class="' + (days === n ? 'is-on' : '') + '" data-range="' + n + '">' + n + ' 天</button>'; }).join('') +
      '</div></div>' +
      '<div class="bar-chart' + (days <= 14 ? ' bar-chart--week' : '') + (days > 30 ? ' bar-chart--weeks' : (days > 7 ? ' bar-chart--mid' : '')) + '" style="--max:' + maxDay + '">' + bars.map(function (d, i) {
        var h = Math.max(3, Math.round(d.count / maxDay * 100));
        var dt = new Date(d.at);
        var lbl = days <= 14 ? U.weekdayShort(d.at)
          : (days === 30 ? (dt.getDate() % 5 === 0 || dt.getDate() === 1 ? dt.getDate() : '')
            : (i % 2 === 0 ? ((dt.getMonth() + 1) + '/' + dt.getDate()) : ''));
        return '<div class="bar-col" title="' + U.fmtDate(d.at) + ' · ' + d.count + ' 条">' +
          '<div class="bar-wrap">' + (days <= 14 ? '<b class="bar-val" style="bottom:calc(' + h + '% + 4px)">' + d.count + '</b>' : '') +
          '<i style="height:' + h + '%" class="' + (d.count ? '' : 'is-zero') + '"></i></div><span>' + lbl + '</span></div>';
      }).join('') + '</div></section>';

    var cadence = NB.Room ? NB.Room.cadence(now) : null;
    var heatDays = days === 90 ? 84 : days;
    var heat = NB.Room ? NB.Room.heatmap(heatDays, now) : [];
    var heatBlock = '<section class="block"><div class="block-head"><h2>记录热力</h2><span class="muted">' + heatDays + ' 天</span></div>' +
      '<div class="heat-block">' + (NB.Viz ? NB.Viz.heatmap(heat) : '') +
      '<div class="heat-caption">每一格是一天；空白不是失败，只是那天没有写。</div></div></section>';

    var cadenceBlock = cadence ? '<section class="block"><div class="block-head"><h2>你的节奏</h2></div>' +
      '<div class="stats-cadence">' +
      '<div><b>' + (cadence.feedAvg == null ? '—' : cadence.feedAvg) + '</b><span>平均换液间隔 / 天</span></div>' +
      '<div><b>' + cadence.passage30 + '</b><span>近 30 天传代</span></div>' +
      '<div><b>' + cadence.observe30 + '</b><span>近 30 天观察</span></div>' +
      '<div><b>' + cadence.count30 + '</b><span>近 30 天计数</span></div>' +
      '</div><p class="chart-note">换液间隔按相邻两次换液的日历天计算，只描述已经发生的事。</p></section>' : '';

    var dist = '<section class="block"><div class="block-head"><h2>都做了什么</h2></div>' +
      (types.length ? '<div class="dist-list">' + types.map(function (t) {
        var op = Data.op(t);
        var pct = Math.round(st.byType[t] / total * 100);
        return '<div class="dist-row"><span class="dist-ico" style="--c:' + op.color + '">' + UI.icon(op.icon, 16) + '</span>' +
          '<span class="dist-name">' + op.label + '</span>' +
          '<span class="dist-bar"><i style="width:' + Math.max(4, pct) + '%;--c:' + op.color + '"></i></span>' +
          '<b>' + st.byType[t] + '</b></div>';
      }).join('') + '</div>' : '<p class="muted">这段时间还没有记录。</p>') + '</section>';

    var cultures = '<section class="block"><div class="block-head"><h2>花时间最多的</h2></div>' +
      (st.topCultures.length ? '<div class="top-list">' + st.topCultures.map(function (x, i) {
        var line = Data.line(x.lineId);
        return '<button class="top-row" data-culture="' + x.id + '"><span class="top-rank">' + (i + 1) + '</span>' +
          '<span class="top-face">' + UI.face(line, 38, i + 3) + '</span>' +
          '<span class="top-main"><b>' + U.esc(x.label) + '</b><small>' + U.esc(line ? line.name : '') + '</small></span>' +
          '<span class="top-count">' + x.count + ' 条</span></button>';
      }).join('') + '</div>' : '<p class="muted">还没有足够的数据。</p>') + '</section>';

    var projects = '';
    if (st.projects.length) {
      projects = '<section class="block"><div class="block-head"><h2>课题分布</h2></div><div class="proj-dist">' +
        st.projects.map(function (p) {
          var pr = Data.project(p.id);
          var pct = Math.round(p.count / total * 100);
          return '<div class="proj-row"><span class="proj-dot" style="background:' + (pr ? pr.color : '#8A7F70') + '"></span>' +
            '<span>' + U.esc(p.name) + '</span><span class="proj-pct">' + pct + '%</span>' +
            '<span class="proj-bar"><i style="width:' + pct + '%;background:' + (pr ? pr.color : '#8A7F70') + '"></i></span></div>';
        }).join('') + '</div></section>';
    }

    var summary = '<section class="block"><div class="weekly-paper">' +
      '<div class="weekly-head"><span>这段时间</span><button class="link" data-copy-week>复制</button></div>' +
      '<p>' + U.esc(week) + '</p></div></section>';

    var html = '<div class="page page--stats">' +
      '<div class="page-head"><p class="eyebrow">回顾</p><h1 class="display">' + (days === 7 ? '这一周' : '最近 ' + days + ' 天') + '</h1>' +
      '<p class="lede">不是为了考核，只是看看自己把时间花在了哪里。</p></div>' +
      hero + chart + heatBlock + cadenceBlock + summary + dist + cultures + projects + '<div class="page-end">— 回顾 —</div></div>';

    return {
      html: html,
      mount: function (root) {
        U.on(root, 'click', function (e) {
          var r = e.target.closest('[data-range]');
          if (r) { days = Number(r.getAttribute('data-range')); NB.App.render(); return; }
          var c = e.target.closest('[data-culture]');
          if (c) { location.hash = '#/culture/' + c.getAttribute('data-culture'); return; }
          if (e.target.closest('[data-copy-week]')) {
            U.copyText(week);
            U.toast('已复制', { kind: 'ok' });
          }
        });
      }
    };
  };
})();
