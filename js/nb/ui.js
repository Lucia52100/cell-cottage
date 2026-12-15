/* 细胞小屋 · 手账版 — UI 基础件 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = {};
  var sheetStack = [];

  UI.icon = function (name, size, cls) {
    return '<span class="ico ' + (cls || '') + '">' + U.icon(name, { size: size || 20, stroke: 1.8 }) + '</span>';
  };
  UI.face = function (line, size, seed, mood) {
    return '<span class="face-svg">' + U.face(line, size || 44, seed, mood) + '</span>';
  };
  UI.esc = U.esc;

  UI.pill = function (text, kind) {
    return '<span class="pill' + (kind ? ' pill--' + kind : '') + '">' + U.esc(text) + '</span>';
  };
  UI.tag = function (text, kind) {
    return '<span class="tag' + (kind ? ' tag--' + kind : '') + '">' + U.esc(text) + '</span>';
  };

  UI.empty = function (opts) {
    opts = opts || {};
    return '<div class="empty">' +
      '<div class="empty-art">' + (opts.face || UI.icon(opts.icon || 'dish', 40)) + '</div>' +
      '<h3>' + U.esc(opts.title || '这里还空着') + '</h3>' +
      '<p>' + U.esc(opts.text || '') + '</p>' +
      (opts.action ? '<button class="btn btn--primary" data-go="' + opts.action.href + '">' + U.esc(opts.action.label) + '</button>' : '') +
      '</div>';
  };

  UI.field = function (opts) {
    opts = opts || {};
    var id = opts.id || ('f-' + Math.random().toString(36).slice(2, 8));
    var label = '<label class="field-label" for="' + id + '">' + U.esc(opts.label) + (opts.optional ? '<span class="opt">选填</span>' : '') + '</label>';
    var hint = opts.hint ? '<p class="field-hint">' + U.esc(opts.hint) + '</p>' : '';
    var control = '';
    if (opts.type === 'textarea') {
      control = '<textarea class="input input--area" id="' + id + '" name="' + (opts.name || id) + '" rows="' + (opts.rows || 3) + '" placeholder="' + U.esc(opts.placeholder || '') + '">' + U.esc(opts.value || '') + '</textarea>';
    } else if (opts.type === 'select') {
      control = '<div class="select-wrap"><select class="input" id="' + id + '" name="' + (opts.name || id) + '">' + (opts.options || '') + '</select>' + UI.icon('chevron-down', 16) + '</div>';
    } else {
      control = '<input class="input" id="' + id + '" name="' + (opts.name || id) + '" type="' + (opts.type || 'text') + '"' +
        (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '') +
        (opts.min != null ? ' min="' + opts.min + '"' : '') +
        (opts.max != null ? ' max="' + opts.max + '"' : '') +
        (opts.step != null ? ' step="' + opts.step + '"' : '') +
        ' value="' + U.esc(opts.value == null ? '' : opts.value) + '" placeholder="' + U.esc(opts.placeholder || '') + '"' +
        (opts.autofocus ? ' autofocus' : '') + '>';
    }
    return '<div class="field' + (opts.wide ? ' field--wide' : '') + '">' + label + control + hint + '</div>';
  };

  UI.chips = function (items, opts) {
    opts = opts || {};
    return '<div class="chips' + (opts.wrap ? ' chips--wrap' : '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '>' +
      items.map(function (x) {
        var val = typeof x === 'string' ? x : x.value;
        var label = typeof x === 'string' ? x : x.label;
        var active = opts.value != null && String(opts.value) === String(val);
        return '<button type="button" class="chip' + (active ? ' is-on' : '') + '" data-value="' + U.esc(val) + '"' +
          (x.color ? ' style="--chip:' + x.color + '"' : '') + '>' + U.esc(label) + '</button>';
      }).join('') + '</div>';
  };

  UI.switchRow = function (opts) {
    return '<label class="switch-row"><span><b>' + U.esc(opts.label) + '</b>' +
      (opts.hint ? '<small>' + U.esc(opts.hint) + '</small>' : '') + '</span>' +
      '<input type="checkbox" name="' + (opts.name || '') + '"' + (opts.checked ? ' checked' : '') + '><i class="switch"></i></label>';
  };

  UI.stepper = function (opts) {
    return '<div class="stepper" data-stepper="' + (opts.name || '') + '">' +
      '<button type="button" data-step="-1" aria-label="减少">−</button>' +
      '<input class="input" type="number" name="' + (opts.name || '') + '" value="' + (opts.value == null ? 0 : opts.value) + '"' +
      (opts.min != null ? ' min="' + opts.min + '"' : '') + (opts.max != null ? ' max="' + opts.max + '"' : '') + '>' +
      '<button type="button" data-step="1" aria-label="增加">+</button></div>';
  };

  UI.avatar = function (name, color, size) {
    return '<span class="avatar" style="--av:' + (color || '#2F8F83') + ';width:' + (size || 44) + 'px;height:' + (size || 44) + 'px">' +
      U.esc(U.initial(name)) + '</span>';
  };

  /* ── 记录条目 ── */
  UI.entryText = function (e) {
    var d = e.data || {};
    var parts = [];
    if (e.type === 'feed') {
      if (d.mediumId) parts.push(NB.Data.mediumName(d.mediumId));
      if (d.volumeMl) parts.push(d.volumeMl + ' mL');
    } else if (e.type === 'observe') {
      if (d.confluence != null) parts.push('汇合度 ' + d.confluence + '%');
    } else if (e.type === 'passage') {
      if (d.ratio) parts.push('1:' + d.ratio);
      if (d.vessels) parts.push(d.vessels + ' 瓶');
    } else if (e.type === 'count') {
      if (d.cellCount != null) parts.push(U.fmtCells(d.cellCount) + ' 个');
      if (d.density != null) parts.push(U.fmtDensity(d.density, d.perMl));
      if (d.viability != null) parts.push('活率 ' + d.viability + '%');
    } else if (e.type === 'freeze') {
      if (d.vials) parts.push(d.vials + ' 管');
      if (d.location) parts.push(d.location);
    } else if (e.type === 'thaw') {
      if (d.passage) parts.push('P' + d.passage);
    } else if (e.type === 'treat' || e.type === 'transfect') {
      if (d.name) parts.push(d.name);
      if (d.concentration) parts.push(d.concentration);
      if (d.duration) parts.push(d.duration);
    } else if (e.type === 'myco') {
      if (d.result) parts.push(d.result);
    } else if (e.type === 'stain') {
      if (d.method) parts.push(d.method);
    } else if (e.type === 'discard') {
      if (d.reason) parts.push(d.reason);
    }
    return parts.join(' · ');
  };

  UI.entryRow = function (e, opts) {
    opts = opts || {};
    var op = NB.Data.op(e.type);
    var c = e.cultureId ? NB.Data.culture(e.cultureId) : null;
    var meta = UI.entryText(e);
    return '<button class="entry-row" data-entry="' + e.id + '">' +
      '<span class="entry-icon" style="--c:' + op.color + '">' + UI.icon(op.icon, 17) + '</span>' +
      '<span class="entry-main"><span class="entry-title">' + U.esc(op.label) + (c ? ' · ' + U.esc(c.label) : '') + '</span>' +
      (e.note ? '<span class="entry-note">' + U.esc(U.trunc(e.note, 50)) + '</span>' : (meta ? '<span class="entry-note">' + U.esc(meta) + '</span>' : '')) +
      '</span>' +
      '<span class="entry-time">' + U.fmtClock(e.at) + '</span>' +
      '</button>';
  };

  UI.timeline = function (entries, opts) {
    opts = opts || {};
    if (!entries.length) return '<div class="timeline-empty">还没有记录。</div>';
    var last = null;
    return '<div class="timeline">' + entries.map(function (e) {
      var op = NB.Data.op(e.type);
      var c = e.cultureId ? NB.Data.culture(e.cultureId) : null;
      var key = U.dateKey(e.at);
      var dayHead = '';
      if (opts.groupDays && key !== last) {
        dayHead = '<div class="tl-day">' + U.fmtDate(e.at) + ' · ' + U.weekday(e.at) + '</div>';
        last = key;
      }
      return dayHead + '<button class="tl-item" data-entry="' + e.id + '">' +
        '<span class="tl-time">' + U.fmtClock(e.at) + '</span>' +
        '<span class="tl-rail"><i style="--c:' + op.color + '"></i></span>' +
        '<span class="tl-body"><span class="tl-line"><b>' + U.esc(op.label) + '</b>' +
        (c ? '<span class="tl-cul">' + U.esc(c.label) + '</span>' : '') + '</span>' +
        (e.note ? '<span class="tl-note">' + U.esc(e.note) + '</span>' : '') +
        (UI.entryText(e) ? '<span class="tl-meta">' + U.esc(UI.entryText(e)) + '</span>' : '') +
        '</span></button>';
    }).join('') + '</div>';
  };

  UI.reminderRow = function (r) {
    var status = r.trigger === 'confluence'
      ? UI.tag('汇合度', 'today')
      : (r.status === 'overdue' ? UI.tag('超 ' + r.overdueDays + ' 天', 'late') : (r.status === 'today' ? UI.tag('今天', 'today') : UI.tag(U.fmtRelativeDay(r.dueDay), 'soon')));
    return '<div class="reminder" data-reminder="' + r.id + '">' +
      '<span class="rem-icon" style="--c:' + r.color + '">' + UI.icon(r.icon === 'clock' ? 'clock' : r.icon, 18) + '</span>' +
      '<span class="rem-main"><span class="rem-title">' + U.esc(r.title) + ' ' + status + '</span>' +
      '<span class="rem-sub">' + U.esc(r.cultureLabel || '') + (r.reason ? ' · ' + U.esc(r.reason) : '') + '</span></span>' +
      '<span class="rem-actions">' +
      '<button class="btn btn--tiny" data-rem-do="' + r.id + '">' + (r.kind === 'custom' ? '完成' : '记录') + '</button>' +
      '<button class="icon-btn icon-btn--tiny" data-rem-more="' + r.id + '" aria-label="更多">' + UI.icon('list', 16) + '</button>' +
      '</span></div>';
  };

  /* ── 顶部栏 / 底部导航 ── */
  UI.brandbar = function (opts) {
    opts = opts || {};
    var due = opts.due == null ? 0 : opts.due;
    return '<div class="topbar-in">' +
      '<a class="brand" href="#/today" aria-label="细胞小屋首页">' +
      '<span class="brand-mark">' + UI.icon('dish', 24) + '</span>' +
      '<span class="brand-text"><b>细胞小屋</b><small>细胞培养手账</small></span></a>' +
      '<div class="topbar-actions">' +
      '<button class="icon-btn" data-act="search" aria-label="搜索">' + UI.icon('magnifier', 21) + '</button>' +
      '<button class="icon-btn" data-act="bell" aria-label="提醒">' + UI.icon('clock', 21) +
      (due ? '<span class="dot">' + (due > 9 ? '9+' : due) + '</span>' : '') + '</button>' +
      '</div></div>';
  };
  UI.backbar = function (title, opts) {
    opts = opts || {};
    return '<div class="topbar-in topbar-in--back">' +
      '<button class="icon-btn" data-back aria-label="返回">' + UI.icon('chevron-left', 22) + '</button>' +
      '<h1 class="topbar-title">' + U.esc(title) + '</h1>' +
      '<span class="topbar-right">' + (opts.right || '') + '</span></div>';
  };

  UI.tabbar = function (active) {
    var tabs = [
      { id: 'today', label: '今日', icon: 'home', href: '#/today' },
      { id: 'room', label: '小屋', icon: 'cells', href: '#/room' },
      { id: 'cultures', label: '培养', icon: 'dish', href: '#/cultures' },
      { id: 'journal', label: '记录', icon: 'calendar', href: '#/journal' },
      { id: 'stats', label: '回顾', icon: 'chart', href: '#/stats' },
      { id: 'me', label: '我的', icon: 'gear', href: '#/me' }
    ];
    return '<nav class="tabbar" id="tabbar" aria-label="主导航">' + tabs.map(function (t) {
      return '<a class="tab' + (t.id === active ? ' is-on' : '') + '" href="' + t.href + '"' + (t.id === active ? ' aria-current="page"' : '') + '>' +
        UI.icon(t.icon, 22) + '<span>' + t.label + '</span></a>';
    }).join('') + '</nav>';
  };

  /* ── Sheet ── */
  UI.sheet = function (opts) {
    opts = opts || {};
    var root = U.$('#sheet-root');
    var back = U.el('div', { class: 'sheet-backdrop' + (sheetStack.length ? ' is-stacked' : '') });
    var sheet = U.el('div', { class: 'sheet' + (opts.full ? ' sheet--full' : '') + (opts.tall ? ' sheet--tall' : '') });
    var head = '<div class="sheet-grip"></div><div class="sheet-head"><div><h2>' + U.esc(opts.title || '') + '</h2>' +
      (opts.sub ? '<p>' + U.esc(opts.sub) + '</p>' : '') + '</div>' +
      '<button class="icon-btn" data-sheet-close aria-label="关闭">' + UI.icon('x', 20) + '</button></div>';
    sheet.innerHTML = head + '<div class="sheet-body"></div>' + '<div class="sheet-foot"></div>';
    back.appendChild(sheet);
    root.appendChild(back);
    var body = U.$('.sheet-body', sheet);
    var foot = U.$('.sheet-foot', sheet);
    if (opts.body) {
      if (typeof opts.body === 'string') body.innerHTML = opts.body;
      else body.appendChild(opts.body);
    }
    if (opts.footer) {
      if (typeof opts.footer === 'string') foot.innerHTML = opts.footer;
      else foot.appendChild(opts.footer);
    } else {
      foot.style.display = 'none';
    }
    document.body.classList.add('sheet-open');
    requestAnimationFrame(function () { back.classList.add('in'); });

    var api = {
      root: back, sheet: sheet, body: body, footer: foot,
      close: function () { closeSheet(api, opts.onClose); }
    };
    sheetStack.push(api);
    U.on(back, 'click', function (e) {
      if (e.target === back) api.close();
      var cl = e.target.closest('[data-sheet-close]');
      if (cl) api.close();
    });
    return api;
  };

  function closeSheet(api, cb) {
    var idx = sheetStack.indexOf(api);
    if (idx >= 0) sheetStack.splice(idx, 1);
    api.root.classList.remove('in');
    setTimeout(function () {
      if (api.root.parentNode) api.root.parentNode.removeChild(api.root);
      if (!sheetStack.length) document.body.classList.remove('sheet-open');
      if (cb) cb();
    }, 220);
  }
  UI.hasSheet = function () { return sheetStack.length > 0; };
  UI.closeSheet = function () {
    var top = sheetStack[sheetStack.length - 1];
    if (top) top.close();
  };
  UI.closeAllSheets = function () {
    sheetStack.slice().forEach(function (s) { s.close(); });
  };

  UI.confirm = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var s = UI.sheet({
        title: opts.title || '确认',
        body: '<p class="confirm-text">' + U.esc(opts.text || '') + '</p>',
        footer: '<button class="btn btn--ghost" data-no>' + U.esc(opts.cancel || '取消') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" data-yes>' + U.esc(opts.ok || '确定') + '</button>',
        onClose: function () { resolve(false); }
      });
      U.on(s.root, 'click', function (e) {
        if (e.target.closest('[data-yes]')) { resolve(true); s.close(); }
        else if (e.target.closest('[data-no]')) { resolve(false); s.close(); }
      });
    });
  };

  UI.actions = function (title, items) {
    return new Promise(function (resolve) {
      var body = '<div class="action-list">' + items.map(function (x, i) {
        return '<button class="action-item' + (x.danger ? ' is-danger' : '') + '" data-i="' + i + '">' +
          (x.icon ? UI.icon(x.icon, 20) : '') + '<span>' + U.esc(x.label) + '</span></button>';
      }).join('') + '</div>';
      var s = UI.sheet({ title: title, body: body, onClose: function () { resolve(null); } });
      U.on(s.root, 'click', function (e) {
        var b = e.target.closest('[data-i]');
        if (!b) return;
        var item = items[Number(b.getAttribute('data-i'))];
        resolve(item ? item.value : null);
        s.close();
      });
    });
  };

  /* ── 小组件 ── */
  UI.segmented = function (items, active, attr) {
    return '<div class="segmented" ' + (attr || '') + '>' + items.map(function (x) {
      return '<button class="seg' + (x.value === active ? ' is-on' : '') + '" data-seg="' + U.esc(x.value) + '">' +
        U.esc(x.label) + (x.count != null ? '<small>' + x.count + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  };

  UI.stat = function (value, label, opts) {
    opts = opts || {};
    return '<div class="stat-card' + (opts.accent ? ' stat-card--accent' : '') + '">' +
      '<strong>' + U.esc(value) + '</strong><span>' + U.esc(label) + '</span>' +
      (opts.sub ? '<small>' + U.esc(opts.sub) + '</small>' : '') + '</div>';
  };

  UI.setTopbar = function (html) {
    var tb = U.$('#topbar');
    if (tb) tb.innerHTML = html;
  };

  UI.loading = function () { return '<div class="loading"><i></i><i></i><i></i></div>'; };

  NB.UI = UI;
})();

