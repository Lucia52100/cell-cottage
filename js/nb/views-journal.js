/* 细胞小屋 · 手账版 — 记录 / 日历 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var Views = NB.Views = NB.Views || {};

  var monthAnchor = null;
  var filter = 'all';
  var limitDays = 30;

  Views.journal = function () {
    var now = Date.now();
    if (!monthAnchor) monthAnchor = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
    var monthMs = monthAnchor;
    var grid = U.monthGrid(monthMs);
    var month = new Date(monthMs).getMonth();
    var counts = {};
    var notes = {};
    S.state.entries.forEach(function (e) {
      var k = U.dateKey(e.at);
      counts[k] = (counts[k] || 0) + 1;
    });
    Object.keys(S.state.summaries).forEach(function (k) {
      if (S.state.summaries[k] && S.state.summaries[k].note) notes[k] = 1;
    });
    var todayKey = U.dateKey(now);

    var cal = '<section class="cal-card">' +
      '<div class="cal-head"><button class="icon-btn" data-month="-1">' + UI.icon('chevron-left', 18) + '</button>' +
      '<button class="cal-title" data-today>' + U.monthTitle(monthMs) + '</button>' +
      '<button class="icon-btn" data-month="1">' + UI.icon('chevron-right', 18) + '</button></div>' +
      '<div class="cal-week">' + ['一', '二', '三', '四', '五', '六', '日'].map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>' +
      '<div class="cal-grid">' + grid.map(function (d) {
        var k = U.dateKey(d);
        var n = counts[k] || 0;
        var out = new Date(d).getMonth() !== month;
        return '<button class="cal-day' + (out ? ' is-out' : '') + (k === todayKey ? ' is-today' : '') + (n ? ' has-data' : '') + '" data-day="' + k + '">' +
          '<span>' + new Date(d).getDate() + '</span>' +
          (n ? '<i class="cal-dot" style="--n:' + Math.min(n, 4) + '"></i>' : (notes[k] ? '<i class="cal-note"></i>' : '')) +
          '</button>';
      }).join('') + '</div>' +
      '<p class="cal-legend"><span><i class="cal-dot"></i>有记录</span><span><i class="cal-note"></i>有手记</span></p></section>';

    var groups = buildGroups(now);
    var listHtml = groups.length ? groups.map(function (g) {
      var all = g.entries;
      var shown = filter === 'all' ? all : all.filter(function (e) { return matchFilter(e); });
      if (!shown.length) return '';
      var dayMs = U.keyToMs(g.key);
      var summary = Data.autoSummary(g.key);
      return '<section class="journal-day" data-jgroup="' + g.key + '">' +
        '<button class="jd-head" data-day="' + g.key + '">' +
        '<span class="jd-date"><b>' + new Date(dayMs).getDate() + '</b><small>' + (new Date(dayMs).getMonth() + 1) + ' 月 · ' + U.weekday(dayMs) + '</small></span>' +
        '<span class="jd-sum">' + U.esc(U.trunc(summary.split('\n')[0], 42)) + '</span>' +
        UI.icon('chevron-right', 16) + '</button>' +
        '<div class="jd-entries">' + shown.slice(0, 5).map(function (e) {
          var op = Data.op(e.type);
          var c = e.cultureId ? Data.culture(e.cultureId) : null;
          return '<button class="jd-entry" data-entry="' + e.id + '">' +
            '<span class="jd-time">' + U.fmtClock(e.at) + '</span>' +
            '<span class="jd-dot" style="--c:' + op.color + '"></span>' +
            '<span class="jd-body"><b>' + U.esc(op.label) + (c ? ' · ' + U.esc(c.label) : '') + '</b>' +
            (e.note ? '<small>' + U.esc(U.trunc(e.note, 46)) + '</small>' : (UI.entryText(e) ? '<small>' + U.esc(UI.entryText(e)) + '</small>' : '')) +
            '</span></button>';
        }).join('') +
        (shown.length > 5 ? '<button class="jd-more" data-day="' + g.key + '">还有 ' + (shown.length - 5) + ' 条 →</button>' : '') +
        '</div></section>';
    }).join('') : '<div class="empty empty--tall">' + UI.icon('book', 42) + '<h3>还没有记录</h3><p>记录不必工整。换液、观察、传代，随手记一笔就好。</p><button class="btn btn--primary" data-new-record>记第一笔</button></div>';

    var html = '<div class="page page--journal">' +
      '<div class="page-head"><p class="eyebrow">记录</p><h1 class="display">实验手账</h1>' +
      '<p class="lede">按天翻，或者直接搜。' + (S.state.entries.length ? '一共 ' + S.state.entries.length + ' 条。' : '') + '</p></div>' +
      '<div class="search-bar"><span class="search-ico">' + UI.icon('search', 18) + '</span>' +
      '<input id="entry-search" type="search" placeholder="搜备注、细胞系、操作" autocomplete="off"></div>' +
      cal +
      '<div class="chips chips--filter" id="entry-filter">' +
      [['all', '全部'], ['routine', '日常'], ['assay', '实验'], ['stock', '冻存'], ['note', '随手记']].map(function (p) {
        return '<button class="chip' + (filter === p[0] ? ' is-on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div>' +
      '<div id="journal-list">' + listHtml + '</div>' +
      '<div class="page-end">— 手账 —</div></div>';

    return {
      html: html,
      mount: function (root) {
        var search = root.querySelector('#entry-search');
        if (search) {
          search.addEventListener('input', U.debounce(function () {
            var q = search.value.trim().toLowerCase();
            Array.prototype.forEach.call(root.querySelectorAll('.journal-day'), function (sec) {
              var shown = 0;
              Array.prototype.forEach.call(sec.querySelectorAll('.jd-entry'), function (row) {
                var hit = !q || row.textContent.toLowerCase().indexOf(q) >= 0;
                row.hidden = !hit;
                if (hit) shown++;
              });
              sec.hidden = !shown && !!q;
            });
          }, 120));
        }
        U.on(root, 'click', function (e) {
          var m = e.target.closest('[data-month]');
          if (m) {
            var d = new Date(monthAnchor);
            monthAnchor = new Date(d.getFullYear(), d.getMonth() + Number(m.getAttribute('data-month')), 1).getTime();
            NB.App.render();
            return;
          }
          if (e.target.closest('[data-today]')) { monthAnchor = null; NB.App.render(); return; }
          var day = e.target.closest('[data-day]');
          if (day) { location.hash = '#/day/' + day.getAttribute('data-day'); return; }
          var f = e.target.closest('[data-filter]');
          if (f) {
            filter = f.getAttribute('data-filter');
            NB.App.render();
            return;
          }
          if (e.target.closest('[data-new-record]')) { NB.Forms.openRecord({}); return; }
          var ent = e.target.closest('[data-entry]');
          if (ent) { Views.openEntry(ent.getAttribute('data-entry')); return; }
        });
      }
    };
  };

  function matchFilter(e) {
    if (filter === 'all') return true;
    if (filter === 'note') return e.type === 'note';
    if (filter === 'routine') return ['observe', 'feed', 'passage', 'count'].indexOf(e.type) >= 0;
    if (filter === 'assay') return ['treat', 'transfect', 'stain', 'harvest', 'myco'].indexOf(e.type) >= 0;
    if (filter === 'stock') return ['freeze', 'thaw'].indexOf(e.type) >= 0;
    return true;
  }

  function buildGroups(now) {
    var keys = {};
    var from = U.startOfDay(U.addDays(now, -(limitDays - 1)));
    S.state.entries.forEach(function (e) {
      if (e.at >= from) keys[U.dateKey(e.at)] = 1;
    });
    return Object.keys(keys).sort().reverse().map(function (k) {
      return { key: k, entries: Data.entriesOn(k).slice().sort(function (a, b) { return b.at - a.at; }) };
    });
  }
})();
