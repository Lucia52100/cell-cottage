/* 细胞小屋 · 手账版 — 路由 / 外壳 / 启动 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views;
  var App = NB.App = {};

  var TITLES = { today: '今日', room: '小屋', cultures: '培养物', culture: '培养物', journal: '记录', day: '这一天', stats: '回顾', me: '我的', library: '资料库' };
  var TAB_OF = { today: 'today', room: 'room', cultures: 'cultures', culture: 'cultures', journal: 'journal', day: 'journal', stats: 'stats', me: 'me', library: 'me' };
  var currentRoute = null;
  var bound = false;
  var lastRenderHash = null;

  function parseRoute() {
    var h = String(location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    var name = parts[0] || 'today';
    if (name === 'culture') return { name: 'culture', id: decodeURIComponent(parts[1] || ''), root: 'cultures' };
    if (name === 'day') return { name: 'day', key: decodeURIComponent(parts[1] || ''), root: 'journal' };
    if (name === 'library') return { name: 'library', kind: decodeURIComponent(parts[1] || 'lines'), root: 'me' };
    if (!TITLES[name]) return { name: 'today' };
    return { name: name, root: name };
  }

  function dueCount() { return Data.dueReminders(Date.now()).length; }

  function topbar(route) {
    var isRoot = ['today', 'room', 'cultures', 'journal', 'stats', 'me'].indexOf(route.name) >= 0;
    var left = isRoot
      ? '<a class="brand" href="#/today" aria-label="细胞小屋"><span class="brand-mark">' + UI.icon('flask', 22) + '</span><span class="brand-word">细胞小屋<small>手账</small></span></a>'
      : '<button class="icon-btn" data-back aria-label="返回">' + UI.icon('chevron-left', 21) + '</button><span class="topbar-title">' + (TITLES[route.name] || '') + '</span>';
    var n = dueCount();
    return '<header class="topbar">' + left +
      '<div class="topbar-actions">' +
      '<button class="icon-btn topbar-add" data-fab aria-label="记一笔">' + UI.icon('plus', 20) + '</button>' +
      '<button class="icon-btn" data-search aria-label="搜索">' + UI.icon('search', 20) + '</button>' +
      '<button class="icon-btn bell" data-bell aria-label="提醒">' + UI.icon('clock', 20) + '<span class="bell-dot' + (!n ? ' is-zero' : '') + '">' + (n > 9 ? '9+' : n) + '</span></button>' +
      '</div></header>';
  }

  App.render = function () {
    var route;
    var view = null;
    var sameHash = lastRenderHash === location.hash;
    var prevY = window.scrollY || document.documentElement.scrollTop || 0;
    try {
      route = parseRoute();
      currentRoute = route;
      if (route.name === 'culture') view = Views.culture(route.id);
      else if (route.name === 'day') view = Views.day(route.key);
      else if (route.name === 'library') view = Views.library(route.kind);
      else if (route.name === 'room') view = { html: Views.room(), mount: Views.roomMount };
      else view = Views[route.name] ? Views[route.name]() : Views.today();
    } catch (err) {
      console.error(err);
      route = route || { name: 'today' };
      currentRoute = route;
      view = { html: '<div class="page"><div class="empty empty--tall">' + UI.icon('warning', 42) + '<h3>页面出了点问题</h3><p>' + U.esc(err.message || String(err)) + '</p><button class="btn btn--primary" data-reload>刷新</button></div></div>' };
    }
    if (!view || !view.html) view = { html: '<div class="page"></div>' };
    var app = U.$('#app');
    if (!app) return;
    app.className = 'app app--' + route.name;
    app.innerHTML = topbar(route) +
      '<main id="view" class="view" tabindex="-1">' + view.html + '</main>' +
      UI.tabbar(TAB_OF[route.name] || 'today');
    var viewEl = U.$('#view', app);
    /* mount 的根节点每次 render 都会换新，监听器随旧节点回收；
       全局委托只绑定一次，避免返回键 / FAB 被重复执行。 */
    if (view.mount && viewEl) {
      try { view.mount(viewEl); } catch (mountErr) {
        console.error(mountErr);
        viewEl.innerHTML = '<div class="empty empty--tall">' + UI.icon('warning', 36) + '<h3>这块内容没有加载出来</h3><p>' + U.esc(mountErr.message || String(mountErr)) + '</p><button class="btn btn--primary" data-reload>刷新</button></div>';
      }
    }
    if (!bound && app) { bound = true; bind(app); }
    document.title = (TITLES[route.name] || '今日') + ' · 细胞小屋';
    if (sameHash) window.scrollTo(0, prevY);
    else window.scrollTo(0, 0);
    lastRenderHash = location.hash;
    NB.App.syncReminder();
  };

  function bind(app) {
    U.on(app, 'click', function (e) {
      if (e.target.closest('[data-back]')) {
        var root = currentRoute && currentRoute.root;
        location.hash = root && root !== 'today' ? '#/' + root : '#/today';
        return;
      }
      if (e.target.closest('[data-search]')) { openSearch(); return; }
      if (e.target.closest('[data-bell]')) { location.hash = '#/journal'; return; }
      if (e.target.closest('[data-fab]')) { openFab(currentRoute || { name: 'today' }); return; }
      if (e.target.closest('[data-reload]')) { location.reload(); return; }
      var go = e.target.closest('[data-go]');
      if (go) { location.hash = go.getAttribute('data-go'); return; }
    });
  }

  function openFab(route) {
    if (route.name === 'culture') { F.openRecord({ cultureId: route.id }); return; }
    if (route.name === 'day') { F.openRecord({ at: U.keyToMs(route.key) + 12 * U.HOUR }); return; }
    if (route.name === 'cultures') { F.openCulture({}); return; }
    UI.actions('记一笔', [
      { label: '记录一次操作', value: 'record', icon: 'edit' },
      { label: '新建培养物', value: 'culture', icon: 'dish' },
      { label: '加一个提醒', value: 'reminder', icon: 'clock' }
    ]).then(function (v) {
      if (v === 'record') F.openRecord({});
      else if (v === 'culture') F.openCulture({});
      else if (v === 'reminder') F.openReminder({});
    });
  }

  /* ────────── 搜索 ────────── */
  function openSearch() {
    var body = '<div class="search-sheet">' +
      '<div class="search-bar search-bar--sheet"><span class="search-ico">' + UI.icon('search', 18) + '</span>' +
      '<input id="global-search" type="search" placeholder="搜培养物、细胞系、备注" autocomplete="off"></div>' +
      '<div id="search-results" class="search-results"></div></div>';
    var s = UI.sheet({ title: '搜索', body: body, tall: true });
    var input = U.$('#global-search', s.root);
    var results = U.$('#search-results', s.root);
    var timer = null;

    function defaultView() {
      var recent = Data.activeCultures().slice(0, 4);
      results.innerHTML = (recent.length ? '<div class="search-group"><h4>在养</h4>' + recent.map(function (c) {
        return '<button class="search-row" data-go-culture="' + c.id + '">' + UI.face(Data.line(c.lineId), 34, c.passage + 2) +
          '<span><b>' + U.esc(c.label) + '</b><small>P' + c.passage + ' · ' + U.esc(Data.projectName(c.projectId) || '未分课题') + '</small></span></button>';
      }).join('') + '</div>' : '') +
        '<div class="search-group"><h4>资料库</h4>' +
        '<button class="search-row" data-go="#/library/lines">' + UI.icon('dna', 20) + '<span><b>细胞系图鉴</b><small>按组织与生长方式</small></span></button>' +
        '<button class="search-row" data-go="#/library/protocols">' + UI.icon('book', 20) + '<span><b>实验流程</b><small>传代、换液、冻存、复苏</small></span></button>' +
        '</div>';
    }

    function run(q) {
      q = q.trim();
      if (!q) { defaultView(); return; }
      var r = Data.search(q, 30);
      var html = '';
      if (r.cultures.length) {
        html += '<div class="search-group"><h4>培养物</h4>' + r.cultures.slice(0, 6).map(function (c) {
          return '<button class="search-row" data-go-culture="' + c.id + '">' + UI.face(Data.line(c.lineId), 34, c.passage + 2) +
            '<span><b>' + U.esc(c.label) + '</b><small>' + U.esc(Data.lineName(c.lineId)) + ' · P' + c.passage + '</small></span></button>';
        }).join('') + '</div>';
      }
      if (r.entries.length) {
        html += '<div class="search-group"><h4>记录</h4>' + r.entries.slice(0, 12).map(function (e) {
          var c = e.cultureId ? Data.culture(e.cultureId) : null;
          return '<button class="search-row" data-go-entry="' + e.id + '"><span class="search-date">' + U.fmtDate(e.at) + '</span>' +
            '<span><b>' + U.esc(Data.opLabel(e.type)) + (c ? ' · ' + U.esc(c.label) : '') + '</b><small>' + U.esc(U.trunc(e.note || UI.entryText(e) || '', 50)) + '</small></span></button>';
        }).join('') + '</div>';
      }
      if (r.lines && r.lines.length) {
        html += '<div class="search-group"><h4>细胞系</h4>' + r.lines.slice(0, 5).map(function (l) {
          return '<button class="search-row" data-go="#/library/lines"><span class="search-face">' + UI.face(l, 32, 3) + '</span><span><b>' + U.esc(l.name) + '</b><small>' + U.esc([l.species, l.tissue].filter(Boolean).join(' · ')) + '</small></span></button>';
        }).join('') + '</div>';
      }
      results.innerHTML = html || '<div class="empty"><h3>没有找到</h3><p>换个词试试，比如细胞系名、备注里的词。</p></div>';
    }

    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(input.value); }, 120); });
    input.focus();
    defaultView();
    U.on(s.root, 'click', function (e) {
      var c = e.target.closest('[data-go-culture]');
      if (c) { s.close(); location.hash = '#/culture/' + c.getAttribute('data-go-culture'); return; }
      var en = e.target.closest('[data-go-entry]');
      if (en) { var id = en.getAttribute('data-go-entry'); s.close(); setTimeout(function () { Views.openEntry(id); }, 200); return; }
      var go = e.target.closest('[data-go]');
      if (go) { s.close(); location.hash = go.getAttribute('data-go'); }
    });
  }

  /* ────────── 引导 ────────── */
  App.onboard = function (force) {
    if (S.state.settings.onboarded && !force) return;
    var p = S.state.profile;
    var body = '<div class="onboard">' +
      '<div class="onboard-art">' + (window.CC.Art.ui.mascot ? CC.Art.ui.mascot({ size: 126, mood: 'wave' }) : '') + '</div>' +
      '<h2>欢迎来到细胞小屋</h2>' +
      '<p class="onboard-lede">这不是养成游戏，也不是细胞状态预测器。它只是一本手账：记下你做过什么，到时间提醒你该看一眼。</p>' +
      '<div class="onboard-points">' +
      '<div><b>不用设密度</b><span>需要时再记，不填也能用。</span></div>' +
      '<div><b>不预测生长</b><span>只按你上次的操作和间隔提醒。</span></div>' +
      '<div><b>每天一句总结</b><span>自动从记录里生成，可再补手记。</span></div>' +
      '</div>' +
      UI.field({ label: '怎么称呼你', name: 'name', value: p.name, placeholder: '比如 林知遥' }) +
      UI.field({ label: '研究方向（可多选，用顿号分隔）', name: 'fields', value: (p.fields || []).join('、'), placeholder: '肿瘤、神经、类器官、干细胞…' }) +
      UI.field({ label: '每天提醒时间', name: 'time', type: 'time', value: S.state.settings.dailyReminder.time || '09:30' }) +
      '<p class="muted center">之后都能在「我的」里改。</p></div>';
    F.formSheet({
      title: '先认识一下',
      body: body,
      submitLabel: '开始记录',
      full: true,
      onSubmit: function (form) {
        var v = F.data(form);
        p.name = (v.name || '').trim();
        p.fields = String(v.fields || '').split(/[、,，\s]+/).filter(Boolean);
        S.state.settings.onboarded = true;
        S.state.settings.dailyReminder.enabled = true;
        S.state.settings.dailyReminder.time = v.time || '09:30';
        S.save();
        var br = U.bridge();
        if (br && br.requestNotificationPermission) {
          try { br.requestNotificationPermission(); } catch (e) {}
        }
        U.toast('开始吧。第一瓶细胞可以慢慢记', { kind: 'ok', ms: 2600 });
        setTimeout(function () { App.render(); }, 120);
      }
    });
  };

  /* ────────── 通知同步 ────────── */
  var syncTimer = null;
  App.syncReminder = function () {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      var b = U.bridge();
      if (!b) return;
      var d = S.state.settings.dailyReminder;
      if (!d.enabled) {
        try { if (b.setReminderHint) b.setReminderHint(''); } catch (e) {}
        try { if (b.setDailyReminder) b.setDailyReminder(false, 9, 30); } catch (e) {}
        return;
      }
      var due = Data.dueReminders(Date.now());
      var hint;
      if (!due.length) hint = '今天没有到期的提醒。按自己的节奏来。';
      else {
        var names = due.slice(0, 2).map(function (r) { return r.title + (r.cultureLabel ? '（' + r.cultureLabel + '）' : ''); });
        hint = '今天 ' + due.length + ' 件该做：' + names.join('、') + (due.length > 2 ? ' 等' : '');
      }
      try { if (b.setReminderHint) b.setReminderHint(hint); } catch (e) {}
      try {
        if (b.setDailyReminder) b.setDailyReminder(true, Number((d.time || '09:30').split(':')[0]), Number((d.time || '09:30').split(':')[1]));
      } catch (e) {}
    }, 200);
  };
  NB.Sync = { afterSave: function () { App.syncReminder(); } };

  /* ────────── Android 返回键 ────────── */
  NB.handleBack = function () {
    if (UI.hasSheet && UI.hasSheet()) { UI.closeSheet(); return true; }
    var r = parseRoute();
    if (['today', 'room', 'cultures', 'journal', 'stats', 'me'].indexOf(r.name) >= 0) return false;
    location.hash = '#/' + (r.root || 'today');
    return true;
  };

  /* ────────── 启动 ────────── */
  App.init = function () {
    var b = U.bridge();
    var adapter = {
      get: function (k) {
        if (b && k === S.KEY && b.load) {
          try { var v = b.load(); if (v) return v; } catch (e) {}
        }
        if (b && k === S.BACKUP_KEY && b.loadBackup) {
          try { var bv = b.loadBackup(); if (bv) return bv; } catch (e) {}
        }
        return U.storage.get(k);
      },
      set: function (k, v) {
        U.storage.set(k, v);
        if (b && k === S.KEY && b.save) { try { b.save(v); } catch (e) {} }
        if (b && k === S.BACKUP_KEY && b.saveBackup) { try { b.saveBackup(v); } catch (e) {} }
      }
    };
    S.init(adapter);

    var demo = /[?&]demo=1/.test(location.search);
    if (demo) {
      S.preview = true;
      S.state = Data.demoState();
    }

    if (!location.hash) {
      try { history.replaceState(null, '', '#/today'); } catch (e) { location.hash = '#/today'; }
    }
    window.addEventListener('hashchange', function () { App.render(); });
    App.render();
    App.syncReminder();
    if (S.preview) {
      setTimeout(function () { U.toast('预览模式：这里的改动不会保存', { kind: 'warn', ms: 3200 }); }, 700);
    } else if (!S.state.settings.onboarded) {
      setTimeout(function () { App.onboard(false); }, 380);
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) App.render();
    });
  };
})();
