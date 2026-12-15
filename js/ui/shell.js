/* 细胞小屋 · 应用外壳
   导航 / 路由 / 顶栏时钟 / 时间循环 / 警报中心 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W;

  var Shell = {};
  var current = 'lab';
  var currentParams = {};
  var lastScreenRender = 0;
  var RENDER_EVERY_MS = 2200;

  Shell.NAV = [
    { id: 'lab', name: '实验室', ico: 'home' },
    { id: 'incubator', name: '培养箱', ico: 'incubator' },
    { id: 'lines', name: '细胞系图鉴', ico: 'cells' },
    { id: 'stats', name: '统计', ico: 'stats' },
    { id: 'log', name: '日志', ico: 'log' },
    { id: 'settings', name: '设置', ico: 'settings' }
  ];

  /* ══════════════ 初始化 ══════════════ */
  Shell.init = function () {
    /* 导航 */
    var nav = U.$('#nav-items');
    nav.innerHTML = Shell.NAV.map(function (n) {
      return '<button class="nav-item" data-screen="' + n.id + '" type="button">' +
        '<span class="nav-ico">' + W.art.icon(n.ico, { size: 24 }) + '</span>' +
        '<span class="nav-label">' + n.name + '</span>' +
        '<span class="nav-badge" data-badge="' + n.id + '" hidden></span></button>';
    }).join('');
    U.on(nav, 'click', '[data-screen]', function (e, t) { Shell.go(t.getAttribute('data-screen')); });

    /* 品牌 logo */
    U.$('#nav-logo').innerHTML = W.art.mascot({ size: 38, mood: 'happy' });
    U.$('#nav-help').querySelector('.nav-ico').innerHTML = W.art.icon('book', { size: 19 });
    U.on(U.$('#nav-help'), 'click', function () { Shell.help(); });

    /* 顶栏 */
    Shell.renderSpeeds();
    U.$('#ff-ico').innerHTML = W.art.icon('fast', { size: 18 });
    U.$('#bell-ico').innerHTML = W.art.icon('alert', { size: 18 });
    U.on(U.$('#btn-ff'), 'click', function () {
      var r = SIM.fastForward(6);
      CC.Stats.sample();
      if (r && r.events && r.events.length) S.emit('sim-events', r.events);
      W.toast('快进了 6 小时', 'info', 1800);
      Shell.renderNow();
    });
    U.on(U.$('#btn-bell'), 'click', Shell.bell);

    /* 事件 */
    /* 模拟事件 → 通知。同一类事件合并成一条，避免一次冒出一堆重复通知 */
    var EV_LABEL = {
      'passage-due': '达到传代汇合度', overgrown: '已经长满', hungry: '培养基营养不足',
      contamination: '疑似污染', death: '细胞死亡', alert: '需要注意'
    };
    S.on('sim-events', function (evts) {
      var byType = {};
      evts.forEach(function (e) { if (e && e.text) (byType[e.type || 'alert'] = byType[e.type || 'alert'] || []).push(e); });
      var shown = 0;
      Object.keys(byType).forEach(function (t) {
        if (shown >= 3) return;
        var arr = byType[t];
        var lvl = arr[0].level === 'danger' ? 'bad' : arr[0].level === 'warn' ? 'warn' : 'info';
        if (arr.length === 1) {
          W.toast(U.esc(arr[0].text), lvl);
        } else {
          W.toast('<b>' + arr.length + ' 个培养物</b>' + U.esc(EV_LABEL[t] || '有变化'), lvl, 4200);
        }
        shown++;
      });
    });
    S.on('change', function () { Shell.renderNow(); });
    S.on('save', function (p) { Shell.saveChip(p); });

    /* 键盘 */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (W.hasModal()) { W.closeTopModal(); } }
      if (e.key === ' ' && !W.hasModal() && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault(); SIM.togglePause(); Shell.renderSpeeds(); Shell.renderNow();
      }
    });

    /* 注册表绑定当前存档（自定义培养基 / 试剂目录要靠它解析） */
    if (CC.Registry) { CC.Registry.bind(S.state); S.on('change', function () { CC.Registry.bind(S.state); }); }

    /* 时间循环 */
    setInterval(Shell.tick, 500);
    /* 哈希路由：刷新后停在同一屏，也方便直接链接到某一屏 */
    window.addEventListener('hashchange', function () {
      var r = Shell.parseHash();
      if (r.name && CC.Screens[r.name]) Shell.go(r.name, r.params);
    });
    var init = Shell.parseHash();
    Shell.go(CC.Screens[init.name] ? init.name : 'lab', init.params);
    Shell.saveChip({ status: S.saveStatus, at: Date.now() });
  };

  /* ══════════════ 顶栏 ══════════════ */
  Shell.renderSpeeds = function () {
    var st = S.state;
    var g = U.$('#speed-group');
    g.innerHTML = SIM.SPEEDS.map(function (s) {
      var on = st.settings.paused ? s.v === 0 : s.v === st.settings.speed;
      return '<button type="button" data-speed="' + s.v + '" class="' + (on ? 'on' : '') + '" title="' + s.hint + '">' + s.label + '</button>';
    }).join('');
    U.on(g, 'click', '[data-speed]', function (e, t) {
      var v = parseInt(t.getAttribute('data-speed'), 10);
      SIM.setSpeed(v);
      Shell.renderSpeeds();
      Shell.renderNow();
    });
  };

  Shell.saveChip = function (p) {
    var c = U.$('#save-chip');
    if (!c) return;
    if (p.status === 'memory') { c.className = 'save-chip warn'; c.textContent = '⚠ 浏览器禁用了本地存储，请手动导出'; c.title = '点击导出存档'; c.onclick = Shell.exportSave; }
    else if (p.status === 'error') { c.className = 'save-chip warn'; c.textContent = '⚠ 存档失败'; }
    else { c.className = 'save-chip'; c.textContent = '已保存 ' + U.fmtClock(p.at || Date.now()); c.onclick = null; }
  };

  /* ══════════════ 路由 ══════════════ */
  Shell.go = function (name, params) {
    if (!CC.Screens[name]) name = 'lab';
    current = name; currentParams = params || {};
    U.$$('#nav-items .nav-item').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-screen') === name);
    });
    Shell.renderNow(true);
    var sc = U.$('#screen');
    if (sc) sc.scrollTop = 0;
    var qs = Object.keys(currentParams).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(currentParams[k]);
    }).join('&');
    var want = '#' + name + (qs ? '?' + qs : '');
    if (location.hash !== want) {
      try { history.replaceState(null, '', want); } catch (e) { location.hash = want; }
    }
  };
  /** 解析 #screen?k=v&k2=v2 */
  Shell.parseHash = function () {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var q = h.split('?');
    var params = {};
    (q[1] || '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      if (i < 0) params[decodeURIComponent(kv)] = true;
      else params[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return { name: q[0], params: params };
  };
  Shell.current = function () { return current; };
  Shell.params = function () { return currentParams; };

  Shell.renderNow = function (force) {
    var now = Date.now();
    if (!force && now - lastScreenRender < 260) return;
    lastScreenRender = now;
    var scr = CC.Screens[current];
    if (!scr) return;
    var root = U.$('#screen');
    var keepScroll = root.scrollTop;
    var host = document.createElement('div');
    try {
      host.innerHTML = typeof scr.render === 'function' ? scr.render(currentParams) : '';
      U.clear(root);
      root.appendChild(host);
      if (scr.mount) scr.mount(host, currentParams);
    } catch (e) {
      console.error('[Shell] 渲染 ' + current + ' 失败', e);
      root.innerHTML = '<div class="card"><h3>这一屏渲染出错了</h3><p class="small muted mt8">' + U.esc(String(e && e.message || e)) + '</p>' +
        '<pre class="small" style="white-space:pre-wrap;margin-top:8px">' + U.esc(String(e && e.stack || '').slice(0, 900)) + '</pre></div>';
    }
    if (!force) root.scrollTop = keepScroll;
    Shell.updateBadges();
  };

  Shell.updateBadges = function (ov) {
    ov = ov || SIM.overview();
    var setB = function (id, n, cls) {
      var el = U.$('[data-badge="' + id + '"]');
      if (!el) return;
      if (n > 0) { el.hidden = false; el.textContent = n; el.className = 'nav-badge' + (cls || ''); }
      else el.hidden = true;
    };
    setB('incubator', ov.dangerCount + ov.warnCount);
    setB('lines', M.aliveCultures(S.state).length);
    setB('log', 0);
    var dot = U.$('#bell-dot');
    if (dot) dot.hidden = (ov.dangerCount + ov.warnCount) === 0;
    var bell = U.$('#btn-bell');
    if (bell) bell.title = ov.dangerCount + ' 项紧急 / ' + ov.warnCount + ' 项提醒';
  };

  /* ══════════════ 实验室视图的局部更新 ══════════════
     房间不整体重渲染（否则家具悬停提示会不停闪），只在这里改数字。 */
  var _furnState = {};
  Shell.patchLab = function (ov) {
    if (current !== 'lab' || !CC.UI || !CC.UI.roomItemInfo) return;
    var st = S.state, now = SIM.now();
    (CC.UI.ROOM_ITEMS || []).forEach(function (it) {
      var info = CC.UI.roomItemInfo(it, now);
      var badge = U.$('#screen [data-live-badge="' + info.key + '"]');
      if (badge) {
        if (info.badge > 0) { badge.hidden = false; badge.textContent = info.badge; badge.className = 'ri-badge' + (info.cls ? ' ' + info.cls : ''); }
        else { badge.hidden = true; }
      }
      /* 家具外观只在外观状态真的变了才重画 */
      if (_furnState[info.key] !== info.state) {
        _furnState[info.key] = info.state;
        var art = U.$('#screen [data-furn-art="' + info.key + '"]');
        if (art) {
          var badgeEl = U.$('[data-live-badge]', art);
          var keep = badgeEl ? badgeEl.outerHTML : '';
          art.innerHTML = CC.W.art.furniture(it.key, { width: it.w, state: info.state }) + keep;
        }
      }
    });
    U.$$('#screen [data-live-stat]').forEach(function (el) {
      var k = el.getAttribute('data-live-stat');
      var fmt = el.getAttribute('data-fmt');
      var unit = U.$('small', el);
      var unitHtml = unit ? unit.outerHTML : '';
      var v = k === 'cultures' ? ov.cultures.length
        : k === 'cells' ? U.fmtCells(ov.totalCells)
        : k === 'vessels' ? ov.vesselCount
        : (ov.dangerCount + ov.warnCount);
      el.innerHTML = v + unitHtml;
    });
    U.$$('#screen [data-live-foot]').forEach(function (el) {
      var k = el.getAttribute('data-live-foot');
      if (k === 'cells') el.textContent = '累计传代 ' + st.counters.passages + ' 次';
      else if (k === 'vessels') el.textContent = '冻存管 ' + (st.vials ? st.vials.length : 0) + ' 支';
      else if (k === 'todos') el.textContent = '传代 ' + ov.needPassage + ' · 换液 ' + ov.needFeed;
      else if (k === 'cultures') el.textContent = ov.contaminated ? ov.contaminated + ' 份疑似污染' : '全部健康';
    });
  };

  /* ══════════════ 时间循环 ══════════════ */
  var lastSampleAt = 0;
  Shell.tick = function () {
    var st = S.state;
    var r = SIM.advance();
    if (r.hours > 0) {
      var now = Date.now();
      if (now - lastSampleAt > 3000) { lastSampleAt = now; if (CC.Stats.sample()) S.saveSoon(); }
      if (r.events && r.events.length) S.emit('sim-events', r.events);
    }
    /* 时钟 */
    var t = SIM.now();
    var ct = U.$('#clock-time'), cd = U.$('#clock-date');
    if (ct) ct.textContent = U.fmtClock(t);
    if (cd) {
      var el = (t - st.createdAt) / 86400000;
      cd.textContent = U.fmtDate(t) + ' · 第 ' + (Math.floor(el) + 1) + ' 天';
    }
    /* 屏幕刷新：不跟随定时器的屏幕只做局部更新 */
    var ov = SIM.overview();
    var scr = CC.Screens[current];
    if (scr && scr.live !== false) Shell.renderNow();
    else Shell.patchLab(ov);
    Shell.updateBadges(ov);
  };

  /* ══════════════ 警报中心 ══════════════ */
  Shell.bell = function () {
    var items = CC.Stats.todo();
    var ov = SIM.overview();
    var body;
    if (!items.length) {
      body = W.emptyState('一切安好', '现在没有任何需要处理的培养物。细胞们正在安静地长大。', '');
    } else {
      var danger = items.filter(function (i) { return i.level === 'danger'; });
      var warn = items.filter(function (i) { return i.level === 'warn'; });
      var info = items.filter(function (i) { return i.level === 'info'; });
      var sec = function (title, arr, cls) {
        if (!arr.length) return '';
        return '<div class="mb10"><div class="flex center gap6 mb6" style="font-size:12px;font-weight:800;color:var(--ink-3);letter-spacing:.05em">' +
          title + ' <span class="pill ' + cls + '">' + arr.length + '</span></div>' +
          '<div class="col gap6">' + arr.map(function (i) {
            return '<div class="card tight flex center gap8 pointer" data-goto="' + i.containerId + '" style="cursor:pointer">' +
              '<i style="width:10px;height:10px;border-radius:9px;background:' + i.lineColor + ';flex:0 0 10px;border:1.5px solid #794f27"></i>' +
              '<div class="f1" style="min-width:0"><div style="font-size:12.5px;font-weight:800">' + U.esc(i.label) +
              ' <span class="muted" style="font-weight:600">' + U.esc(i.lineName) + '</span></div>' +
              '<div class="small muted">' + U.esc(i.text) + '</div></div>' +
              (i.key === 'pass' || i.key === 'full' || i.key === 'over'
                ? '<button class="btn xs" data-passage="' + i.containerId + '" type="button">去传代</button>'
                : i.key === 'feed' || i.key === 'nut' || i.key === 'acid'
                  ? '<button class="btn xs ghost" data-feed="' + i.containerId + '" type="button">去换液</button>'
                  : '') +
              '</div>';
          }).join('') + '</div></div>';
      };
      body = sec('需要立刻处理', danger, 'red') + sec('提醒', warn, 'yellow') + sec('提示', info, 'blue');
    }
    var api = W.modal({
      title: '待办与警报', ico: 'alert', body: body, wide: true,
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        '<button class="btn green" data-all-passage type="button">查看传代队列</button>',
      onMount: function (api) {
        U.on(api.el, 'click', '[data-goto]', function (e, t) { api.close(); CC.UI.openDetail(t.getAttribute('data-goto')); });
        U.on(api.el, 'click', '[data-passage]', function (e, t) { e.stopPropagation(); api.close(); CC.Wizards.passage(t.getAttribute('data-passage')); });
        U.on(api.el, 'click', '[data-feed]', function (e, t) { e.stopPropagation(); api.close(); CC.Wizards.feed(t.getAttribute('data-feed')); });
        U.on(api.el, 'click', '[data-all-passage]', function () { api.close(); Shell.go('stats', { tab: 'queue' }); });
      }
    });
  };

  /* ══════════════ 帮助 ══════════════ */
  Shell.help = function () {
    var body =
      '<div class="flex center gap14 wrap mb14">' + W.art.mascot({ size: 120, mood: 'wave' }) +
      '<div class="f1" style="min-width:220px"><h3>欢迎来到你的细胞小屋</h3>' +
      '<p class="small muted mt4">这里把细胞培养室变成一间可爱的小屋。你复苏、传代、换液、冻存；细胞会在培养箱里慢慢长大、变挤、闹脾气。所有数字都被认真记录。</p></div></div>' +
      '<div class="hr"></div>' +
      '<div class="grid g2">' +
      '<div class="card flat tight"><h4 class="mb6">' + W.ico('thaw', 16) + ' 一天的流程</h4>' +
      '<ol class="small" style="padding-left:18px;list-style:decimal;line-height:1.9">' +
      '<li>点左下角<b>培养箱</b>，看看谁需要照顾</li>' +
      '<li>器皿头顶冒气泡 = 它在喊你</li>' +
      '<li>汇合度到 <b>85%</b> 就该传代了</li>' +
      '<li>每 2–3 天换一次液</li>' +
      '<li>长满了按比例分到新器皿里</li></ol></div>' +
      '<div class="card flat tight"><h4 class="mb6">' + W.ico('clock', 16) + ' 时间怎么走</h4>' +
      '<p class="small" style="line-height:1.9">顶栏可以调速度，默认 <b>1 秒 = 1 小时</b>。关掉窗口时间会暂停补算（最多补 96 小时），所以你的细胞不会在你睡觉时饿死。<br>空格键 = 暂停/继续。</p></div>' +
      '<div class="card flat tight"><h4 class="mb6">' + W.ico('passage', 16) + ' 传代比例到底什么意思</h4>' +
      '<p class="small" style="line-height:1.9">真正的"传代比例"是<b>总面积之比</b>：一块 T-75 分到 5 块 T-75 是 1:5；分到 3 块 T-25（总面积还是 75 cm²）稀释倍数其实是 <b>1.0</b> —— 等于没传代。传代向导会自动把这个算给你看。</p></div>' +
      '<div class="card flat tight"><h4 class="mb6">' + W.ico('warning', 16) + ' 别踩这些坑</h4>' +
      '<ul class="small" style="padding-left:18px;list-style:disc;line-height:1.9">' +
      '<li>铺板密度低于 5×10³/cm²，细胞会长不起来</li>' +
      '<li>长到 100% 还不传代，细胞会脱落、老化</li>' +
      '<li>支原体肉眼看不见，要定期检测</li>' +
      '<li>多孔板最外圈有边缘蒸发效应</li></ul></div>' +
      '</div>' +
      '<div class="hr"></div>' +
      '<p class="small muted">所有生物学参数来自 ATCC / Thermo Fisher / Cellosaurus 等公开资料，详见 <b>docs/domain-spec.md</b>。数据存在你自己的浏览器里，可在设置页导出 JSON 备份。</p>';
    W.modal({ title: '使用指南', ico: 'book', body: body, wide: true });
  };

  /* ══════════════ 存档操作 ══════════════ */
  Shell.exportSave = function () {
    var json = S.exportJSON();
    if (U.download(S.exportFilename('json'), json)) W.toast('存档已导出', 'good');
    else W.toast('导出失败，请检查浏览器下载权限', 'bad');
  };

  Shell.importSave = function () {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var r = S.importJSON(String(fr.result));
        if (r.ok) { W.toast('导入成功：' + r.cultures + ' 份培养物', 'good'); Shell.renderSpeeds(); Shell.renderNow(true); }
        else W.toast('导入失败：' + r.error, 'bad');
      };
      fr.readAsText(f);
    };
    inp.click();
  };

  CC.Shell = Shell;
})();
