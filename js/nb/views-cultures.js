/* 细胞小屋 · 手账版 — 培养物列表 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views = NB.Views || {};

  var filter = 'all';

  function card(c, now) {
    var line = Data.line(c.lineId);
    var due = Data.reminders(now, { includeUpcomingDays: 1 }).filter(function (r) { return r.cultureId === c.id; });
    var next = due[0];
    var proj = Data.project(c.projectId);
    var growth = line ? line.growthMode : 'adherent';
    var conf = c.confluence == null ? null : U.clamp(c.confluence, 0, 100);
    return '<article class="culture-card" data-culture="' + c.id + '" data-due="' + (next ? '1' : '0') + '" data-search="' + U.esc((c.label + ' ' + (line ? line.name : '') + ' ' + (proj ? proj.name : '')).toLowerCase()) + '" data-growth="' + growth + '">' +
      '<div class="cc-head">' +
      '<span class="cc-face">' + UI.face(line, 54, c.passage + 11) + '</span>' +
      '<div class="cc-title"><h3>' + U.esc(c.label) + '</h3>' +
      '<p>' + U.esc(line ? line.name : '未登记细胞系') + ' · P' + c.passage + ' · ' + U.esc(Data.vesselName(c.vesselId)) + '</p></div>' +
      '<span class="cc-dot" style="--c:' + (line ? line.color : '#2F8F83') + '"></span>' +
      '</div>' +
      (proj ? '<div class="cc-project"><i style="background:' + proj.color + '"></i>' + U.esc(proj.name) + '</div>' : '<div class="cc-project cc-project--none">未分课题</div>') +
      '<div class="cc-stats">' +
      '<div><span>' + (c.confluence == null ? '—' : c.confluence + '%') + '</span><small>汇合度</small></div>' +
      '<div><span>' + U.fmtSince(c.lastFedAt) + '</span><small>上次换液</small></div>' +
      '<div><span>' + U.fmtSince(c.lastObservedAt) + '</span><small>上次观察</small></div>' +
      '</div>' +
      (conf != null ? '<div class="cc-bar"><i style="width:' + conf + '%;--c:' + (line ? line.color : '#2F8F83') + '"></i></div>' : '') +
      '<div class="cc-foot">' +
      (next ? '<span class="cc-next ' + (next.status === 'overdue' ? 'is-overdue' : '') + '">' + UI.icon('clock', 13) + U.esc(next.title) + (next.status === 'overdue' ? ' · 已过期' : '') + '</span>' : '<span class="cc-next is-ok">' + UI.icon('check', 13) + '暂无到期</span>') +
      '<span class="cc-actions">' +
      '<button class="icon-btn" data-quick="' + c.id + '" title="快速记录">' + UI.icon('plus', 17) + '</button>' +
      '<button class="icon-btn" data-open="' + c.id + '" title="打开">' + UI.icon('chevron-right', 17) + '</button>' +
      '</span></div></article>';
  }

  Views.cultures = function () {
    var now = Date.now();
    var all = S.state.cultures.filter(function (c) { return c.status !== 'archived'; });
    var active = all.filter(function (c) { return c.status === 'active'; }).sort(function (a, b) {
      var ad = Data.reminders(now, { includeUpcomingDays: 1 }).filter(function (r) { return r.cultureId === a.id; }).length;
      var bd = Data.reminders(now, { includeUpcomingDays: 1 }).filter(function (r) { return r.cultureId === b.id; }).length;
      return bd - ad || a.label.localeCompare(b.label);
    });
    var frozen = all.filter(function (c) { return c.status === 'frozen'; });
    var ended = all.filter(function (c) { return c.status === 'ended'; });
    var groups = {};
    active.forEach(function (c) {
      var p = c.projectId || '';
      (groups[p] = groups[p] || []).push(c);
    });

    var html = '<div class="page">' +
      '<div class="page-head"><p class="eyebrow">培养物</p><h1 class="display">在养 ' + active.length + ' 个</h1>' +
      '<p class="lede">每一瓶都有自己的节奏。点开就能看到它接下来该做什么。</p></div>' +
      '<div class="search-bar"><span class="search-ico">' + UI.icon('search', 18) + '</span>' +
      '<input id="culture-search" type="search" placeholder="搜细胞系、瓶子或课题" autocomplete="off"></div>' +
      '<div class="chips chips--filter" id="culture-filter">' +
      ['all:全部', 'adherent:贴壁', 'suspension:悬浮', 'due:有待办'].map(function (x) {
        var p = x.split(':');
        return '<button class="chip' + (filter === p[0] ? ' is-on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div>';

    if (!all.length) {
      html += '<div class="empty empty--tall">' + UI.icon('dish', 44) + '<h3>还没有培养物</h3><p>从复苏或铺板开始，给第一瓶细胞建个档案。</p>' +
        '<button class="btn btn--primary" data-new-culture>建立培养物</button></div></div>';
      return { html: html, mount: mount };
    }

    html += '<div id="culture-list">';
    Object.keys(groups).sort(function (a, b) {
      return (Data.projectName(a) || '未分课题').localeCompare(Data.projectName(b) || '未分课题');
    }).forEach(function (pid) {
      var proj = Data.project(pid);
      html += '<div class="group-label">' + (proj ? '<i style="background:' + proj.color + '"></i>' : '') + (proj ? U.esc(proj.name) : '未分课题') + '</div>' +
        groups[pid].map(function (c) { return card(c, now); }).join('');
    });
    html += '</div>';

    if (frozen.length || ended.length) {
      html += '<details class="more-block"><summary>' + UI.icon('snowflake', 16) + ' 已冻存 ' + frozen.length + ' · 已结束 ' + ended.length + '</summary>' +
        frozen.concat(ended).map(function (c) {
          return '<button class="ended-row" data-culture="' + c.id + '"><span>' + U.esc(c.label) + '</span><small>P' + c.passage + ' · ' + (c.status === 'frozen' ? '已冻存' : U.fmtDate(c.endedAt || c.updatedAt)) + '</small></button>';
        }).join('') + '</details>';
    }
    html += '<div class="page-end">— ' + active.length + ' 个在养 —</div></div>';

    return { html: html, mount: mount };
  };

  function mount(root) {
    var search = root.querySelector('#culture-search');
    var list = root.querySelector('#culture-list');

    function apply() {
      if (!list) return;
      var q = (search.value || '').trim().toLowerCase();
      var shown = 0;
      Array.prototype.forEach.call(list.querySelectorAll('.culture-card'), function (el) {
        var okQ = !q || (el.getAttribute('data-search') || '').indexOf(q) >= 0;
        var okF = filter === 'all' ? true : (filter === 'due' ? el.getAttribute('data-due') === '1' : el.getAttribute('data-growth') === filter);
        var vis = okQ && okF;
        el.hidden = !vis;
        if (vis) shown++;
      });
      var hint = root.querySelector('#list-empty-hint');
      if (!hint) {
        hint = document.createElement('div');
        hint.id = 'list-empty-hint';
        hint.className = 'list-empty-hint';
        hint.textContent = '没有匹配的培养物';
        list.parentNode.insertBefore(hint, list.nextSibling);
      }
      hint.hidden = shown !== 0;
    }

    if (search) search.addEventListener('input', U.debounce(apply, 120));
    U.on(root, 'click', function (e) {
      var f = e.target.closest('[data-filter]');
      if (f) {
        filter = f.getAttribute('data-filter');
        root.querySelectorAll('#culture-filter .chip').forEach(function (x) { x.classList.toggle('is-on', x === f); });
        apply();
        return;
      }
      if (e.target.closest('[data-new-culture]')) { F.openCulture({}); return; }
      var open = e.target.closest('[data-open]');
      if (open) { location.hash = '#/culture/' + open.getAttribute('data-open'); return; }
      var quick = e.target.closest('[data-quick]');
      if (quick) {
        e.stopPropagation();
        F.openRecord({ cultureId: quick.getAttribute('data-quick') });
        return;
      }
      var c = e.target.closest('.culture-card');
      if (c) { location.hash = '#/culture/' + c.getAttribute('data-culture'); return; }
      var er = e.target.closest('.ended-row');
      if (er) location.hash = '#/culture/' + er.getAttribute('data-culture');
    });
    apply();
  }
})();
