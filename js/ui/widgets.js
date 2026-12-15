/* 细胞小屋 · 通用组件
   所有对美术模块的调用都走 W.art.*，缺模块时自动降级，保证应用永远能跑 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim;
  var W = {};

  /* ═══════════════════════════════════════════════════════════
     美术访问层（带降级）
     ═══════════════════════════════════════════════════════════ */
  function fallbackBox(label, w, h, color) {
    color = color || '#19c8b9';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
      '<rect x="2" y="2" width="' + (w - 4) + '" height="' + (h - 4) + '" rx="12" fill="' + U.alpha(color, .18) + '" stroke="#794f27" stroke-width="2.5"/>' +
      '<text x="' + (w / 2) + '" y="' + (h / 2 + 5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#794f27">' + U.esc(label) + '</text></svg>';
  }
  W.art = {
    has: function (ns, fn) { return !!(CC.Art && CC.Art[ns] && typeof CC.Art[ns][fn] === 'function'); },
    icon: function (name, opts) {
      opts = opts || {};
      try { if (W.art.has('ui', 'icon')) return CC.Art.ui.icon(name, opts); } catch (e) { console.warn('[icon]', name, e); }
      return fallbackBox('', opts.size || 20, opts.size || 20);
    },
    cell: function (o) {
      try { if (W.art.has('cells', 'character')) return CC.Art.cells.character(o); } catch (e) { console.warn('[cell]', e); }
      return fallbackBox(o && o.label || '细胞', o && o.size || 120, o && o.size || 120, o && o.color);
    },
    /** 别名：早期代码里写作 character() */
    character: function (o) { return W.art.cell(o); },
    face: function (o) {
      try { if (W.art.has('cells', 'face')) return CC.Art.cells.face(o); } catch (e) { }
      return W.art.cell(o);
    },
    population: function (o) {
      try { if (W.art.has('cells', 'population')) return CC.Art.cells.population(o); } catch (e) { console.warn('[population]', e); }
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + o.w + ' ' + o.h + '" width="' + o.w + '" height="' + o.h + '">' +
        '<rect width="' + o.w + '" height="' + o.h + '" rx="' + (o.radius || 12) + '" fill="' + U.alpha(o.color || '#19c8b9', .2 + .5 * (o.confluence || 0)) + '"/></svg>';
    },
    vessel: function (o) {
      try { if (W.art.has('vessels', 'render')) return CC.Art.vessels.render(o); } catch (e) { console.warn('[vessel]', e); }
      return fallbackBox(o.typeId || '器皿', o.width || 200, Math.round((o.width || 200) * 0.78));
    },
    vesselIcon: function (typeId, size) {
      try { if (W.art.has('vessels', 'icon')) return CC.Art.vessels.icon(typeId, size); } catch (e) { }
      return fallbackBox('', size, size);
    },
    plateMap: function (o) {
      try { if (W.art.has('vessels', 'plateMap')) return CC.Art.vessels.plateMap(o); } catch (e) { console.warn('[plateMap]', e); }
      return fallbackBox(o.format || '孔板', o.width || 300, Math.round((o.width || 300) * .72));
    },
    roomBg: function (o) {
      try { if (W.art.has('room', 'labBackground')) return CC.Art.room.labBackground(o); } catch (e) { console.warn('[roomBg]', e); }
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">' +
        '<rect width="1200" height="720" fill="#f8f8f0"/><rect y="470" width="1200" height="250" fill="#e8d9bf"/></svg>';
    },
    furniture: function (key, o) {
      try { if (W.art.has('room', 'furniture')) return CC.Art.room.furniture(key, o); } catch (e) { console.warn('[furniture]', key, e); }
      return fallbackBox(key, o && o.width || 180, o && o.width || 180);
    },
    incubatorInterior: function (o) {
      try { if (W.art.has('room', 'incubatorInterior')) return CC.Art.room.incubatorInterior(o); } catch (e) { }
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 440" width="100%" height="100%" preserveAspectRatio="none"><rect width="760" height="440" fill="#eae4d2"/></svg>';
    },
    deco: function (key, size) {
      try { if (W.art.has('room', 'deco')) return CC.Art.room.deco(key, size); } catch (e) { }
      return '';
    },
    mascot: function (o) {
      try { if (W.art.has('ui', 'mascot')) return CC.Art.ui.mascot(o); } catch (e) { }
      return fallbackBox('细胞小屋', o && o.size || 160, o && o.size || 160);
    },
    meter: function (o) {
      try { if (W.art.has('ui', 'meter')) return CC.Art.ui.meter(o); } catch (e) { }
      return '';
    },
    rating: function (o) {
      try { if (W.art.has('ui', 'rating')) return CC.Art.ui.rating(o); } catch (e) { }
      return '';
    }
  };

  /* ═══════════════════════════════════════════════════════════
     基础片段
     ═══════════════════════════════════════════════════════════ */
  W.ico = function (name, size, cls) {
    return '<span class="' + (cls || '') + '" style="display:inline-flex;width:' + (size || 18) + 'px;height:' + (size || 18) + 'px;flex:0 0 ' + (size || 18) + 'px">' +
      W.art.icon(name, { size: size || 18 }) + '</span>';
  };
  W.pill = function (text, color, ico) {
    return '<span class="pill ' + (color || 'grey') + '">' + (ico ? W.art.icon(ico, { size: 12 }) : '') + U.esc(text) + '</span>';
  };
  W.stat = function (label, value, unit, ico, foot) {
    return '<div class="stat"><div class="s-ico">' + W.art.icon(ico || 'cells', { size: 30 }) + '</div>' +
      '<div class="s-label">' + U.esc(label) + '</div>' +
      '<div class="s-value">' + value + (unit ? '<small>' + U.esc(unit) + '</small>' : '') + '</div>' +
      (foot ? '<div class="s-foot">' + foot + '</div>' : '') + '</div>';
  };
  W.meter = function (value, color, label, big, marker) {
    var pct = U.clamp(value, 0, 1) * 100;
    var mk = (marker != null && isFinite(marker))
      ? '<b class="m-mark" style="left:' + (U.clamp(marker, 0, 1) * 100).toFixed(1) + '%" title="传代线 ' +
        Math.round(marker * 100) + '%"></b>' : '';
    return '<div class="meter' + (big ? ' lg' : '') + '">' + mk +
      '<i style="width:' + pct.toFixed(1) + '%;background:' + color + '"></i>' +
      (label === false ? '' : '<span class="m-cap"><span>' + (label || (pct.toFixed(0) + '%')) + '</span></span>') + '</div>';
  };
  /** 汇合度 → 颜色 */
  W.confluenceColor = function (c, contam) {
    if (contam) return '#8b8b8b';
    if (c >= 1.0) return '#e05a5a';
    if (c >= 0.85) return '#f5c31c';
    if (c >= 0.4) return '#6fba2c';
    if (c >= 0.15) return '#19c8b9';
    return '#7ec8f2';
  };
  W.alertColor = function (level) {
    return level === 'danger' ? 'red' : level === 'warn' ? 'yellow' : level === 'info' ? 'blue' : 'grey';
  };

  /* ═══════════════════════════════════════════════════════════
     器皿卡片
     ═══════════════════════════════════════════════════════════ */
  /**
   * opts = { compact, showActions, selectable, selected, onClick }
   */
  W.vesselCard = function (container, opts) {
    opts = opts || {};
    var st = S.state, now = SIM.now();
    var vt = CC.Data.vesselById(container.typeId);
    var cs = M.culturesIn(st, container.id);
    var selCls = opts.selected ? ' sel' : '';

    if (!cs.length) {
      return '<div class="vessel-card empty' + selCls + '" data-container="' + container.id + '">' +
        '<div class="vc-top"><span class="vc-label">' + U.esc(container.label) + '</span>' +
        '<span class="vc-type">' + U.esc(vt.short) + '</span></div>' +
        '<div class="vc-art">' + W.art.vessel({ typeId: container.typeId, width: opts.compact ? 130 : 168, confluence: 0, showCells: false }) + '</div>' +
        '<div class="vc-meta"><span>空</span><span>' + U.round(vt.areaCm2, 0) + ' cm²</span></div>' +
        '</div>';
    }

    /* 取代表培养物（孔板取第一个，但汇总显示） */
    var ms = cs.map(function (c) { return SIM.metrics(c, now); });
    var first = ms[0];
    var totalCells = U.sum(ms, function (m) { return m.cells; });
    var avgConf = U.avg(ms, function (m) { return m.confluence; });
    var worst = ms.slice().sort(function (a, b) {
      var r = { danger: 0, warn: 1, info: 2, none: 3 };
      return r[a.alertLevel] - r[b.alertLevel];
    })[0];
    var level = worst.alertLevel;
    var cls = level === 'danger' ? ' danger' : (level === 'warn' ? ' alert' : '');
    var line = first.line;

    /* 孔板用孔位图，其它用器皿图 */
    var art;
    if (vt.kind === 'plate' && cs.length > 0) {
      var wells = {};
      ms.forEach(function (m) {
        wells[m.culture.wellId] = {
          /* 孔很小，按真实汇合度上色会淡到看不清，所以给一个可视下限。
             颜色取每一孔自己的细胞系 —— 一块板可以混多个细胞系。 */
          color: m.line.color, confluence: Math.max(0.32, m.confluence), mediumColor: m.mediumColor,
          empty: false, sick: !!m.culture.contamination, label: m.culture.wellId
        };
      });
      art = W.art.plateMap({ format: container.typeId, width: opts.compact ? 150 : 190, wells: wells, showLabels: cs.length > 2, cellMorphology: line.morphology, seed: first.seed });
    } else {
      art = W.art.vessel({
        typeId: container.typeId, width: opts.compact ? 132 : 172,
        confluence: avgConf, color: line.color, accent: line.accent,
        morphology: line.morphology, mood: first.mood, seed: first.seed,
        mediumColor: first.mediumColor, sick: !!first.culture.contamination,
        label: null, capColor: line.color
      });
    }

    var bubble = '';
    if (level !== 'none' && level !== 'info') {
      bubble = '<div class="vc-bubble" title="' + U.esc(worst.alerts[0] ? worst.alerts[0].text : '') + '">' +
        '<div style="background:' + (level === 'danger' ? '#e05a5a' : '#f5c31c') + ';color:' + (level === 'danger' ? '#fff' : '#794f27') +
        ';border:2px solid #794f27;border-radius:14px;padding:1px 8px;font-size:11px;font-weight:900;box-shadow:0 2px 0 rgba(61,52,40,.25);white-space:nowrap">' +
        (level === 'danger' ? '⚠ ' : '! ') + U.esc(shortAlert(worst.alerts[0])) + '</div></div>';
    } else if (level === 'info' && worst.alerts[0]) {
      bubble = '<div class="vc-bubble" title="' + U.esc(worst.alerts[0].text) + '">' +
        '<div style="background:#7ec8f2;color:#1c3f52;border:2px solid #794f27;border-radius:14px;padding:1px 8px;font-size:10.5px;font-weight:900;box-shadow:0 2px 0 rgba(61,52,40,.2);white-space:nowrap">' +
        U.esc(shortAlert(worst.alerts[0])) + '</div></div>';
    }

    var meta = vt.kind === 'plate' && cs.length
      ? '<span>' + cs.length + '/' + vt.wellCount + ' 孔</span><span>' + U.fmtCells(totalCells) + '</span>'
      : '<span>' + U.fmtPct(avgConf) + '</span><span>' + U.fmtCells(totalCells) + '</span>';

    var acts = '';
    if (opts.showActions !== false) {
      acts = '<div class="vc-actions">' +
        '<button class="btn xs" data-act="passage" data-id="' + container.id + '">传代</button>' +
        '<button class="btn xs ghost" data-act="feed" data-id="' + container.id + '">换液</button>' +
        '<button class="btn xs ghost" data-act="detail" data-id="' + container.id + '">详情</button>' +
        '</div>';
    }

    return '<div class="vessel-card' + cls + selCls + '" data-container="' + container.id + '">' +
      bubble +
      '<div class="vc-top"><span class="vc-label">' + U.esc(container.label) + '</span>' +
      '<span class="vc-type">' + U.esc(vt.short) + '</span></div>' +
      '<div class="vc-art">' + art + '</div>' +
      vcLineHtml(ms) +
      W.meter(avgConf, W.confluenceColor(avgConf, !!first.culture.contamination)) +
      '<div class="vc-meta">' + meta + '</div>' +
      acts +
      '</div>';
  };

  /** 器皿卡片上的细胞系行：一块板混了多个系时要都显示出来 */
  function vcLineHtml(ms) {
    var seen = {}, out = [];
    ms.forEach(function (m) {
      if (seen[m.line.id]) { seen[m.line.id].n++; return; }
      seen[m.line.id] = { n: 1, line: m.line, passage: m.culture.passage };
      out.push(seen[m.line.id]);
    });
    var locked = ms.some(function (m) { return m.culture.locked; });
    var mixed = out.length > 1;
    return '<div class="vc-line" style="flex-wrap:wrap">' +
      out.map(function (x) {
        return '<i class="lc-dot" style="background:' + x.line.color + '"></i>' +
          U.esc(x.line.name) + '<span class="muted">· P' + x.passage + (x.n > 1 ? '×' + x.n : '') + '</span>';
      }).join(mixed ? '<span class="muted">＋</span>' : '') +
      (mixed ? W.pill('多系', 'purple') : '') +
      (locked ? W.pill('实测', 'purple') : '') + '</div>';
  }

  function shortAlert(a) {
    if (!a) return '';
    var map = {
      contam: '污染', dead: '濒死', viab: '活力低', over: '过挤', acid: '变酸',
      out: '离箱', pass: '该传代', full: '长满', feed: '该换液', nut: '缺营养',
      alk: '偏碱', 'pass-cap': '代次超限', 'myco-pos': '支原体+', myco: '需检测', forecast: '预测'
    };
    return map[a.key] || '注意';
  }
  W.shortAlert = shortAlert;

  /* ═══════════════════════════════════════════════════════════
     模态框
     ═══════════════════════════════════════════════════════════ */
  var modalStack = [];
  W.modal = function (o) {
    o = o || {};
    var root = U.$('#modal-root');
    var veil = U.el('div', { class: 'veil' });
    var m = U.el('div', { class: 'modal' + (o.wide ? ' wide' : '') + (o.narrow ? ' narrow' : '') });
    var head = '<div class="modal-h"><h2>' + (o.ico ? W.art.icon(o.ico, { size: 22 }) : '') + U.esc(o.title || '') + '</h2>' +
      '<button class="icon-btn" data-close="1" type="button" title="关闭">' + W.art.icon('x', { size: 18 }) + '</button></div>';
    var foot = o.footer === null ? '' : '<div class="modal-f">' + (o.footer || '<button class="btn ghost" data-close="1" type="button">关闭</button>') + '</div>';
    /* 分开插入：正文里万一漏了一个闭合标签，也不会把标题栏/底部按钮一起吞进去 */
    m.innerHTML = head;
    var bodyEl = document.createElement('div');
    bodyEl.className = 'modal-b';
    bodyEl.innerHTML = o.body || '';
    m.appendChild(bodyEl);
    if (foot) {
      var footWrap = document.createElement('div');
      footWrap.innerHTML = foot;
      while (footWrap.firstChild) m.appendChild(footWrap.firstChild);
    }
    veil.appendChild(m);
    root.appendChild(veil);

    var api = {
      el: m, body: U.$('.modal-b', m), veil: veil,
      close: function () {
        var i = modalStack.indexOf(api);
        if (i >= 0) modalStack.splice(i, 1);
        if (veil.parentNode) veil.parentNode.removeChild(veil);
        if (o.onClose) o.onClose();
      },
      setBody: function (html) { U.$('.modal-b', m).innerHTML = html; },
      setFooter: function (html) { var f = U.$('.modal-f', m); if (f) f.innerHTML = html; }
    };
    U.on(veil, 'click', '[data-close]', function () { api.close(); });
    veil.addEventListener('mousedown', function (e) { if (e.target === veil && o.dismissable !== false) api.close(); });
    modalStack.push(api);
    if (o.onMount) { try { o.onMount(api); } catch (e) { console.error('[modal onMount]', e); } }
    return api;
  };
  W.closeTopModal = function () { if (modalStack.length) modalStack[modalStack.length - 1].close(); };
  W.closeAllModals = function () { modalStack.slice().forEach(function (m) { m.close(); }); };
  W.hasModal = function () { return modalStack.length > 0; };

  W.confirm = function (o) {
    return new Promise(function (resolve) {
      var api = W.modal({
        title: o.title || '确认', ico: o.ico || 'warning', narrow: true,
        body: '<p style="font-size:14px;line-height:1.7">' + o.body + '</p>' +
          (o.extra || ''),
        footer: '<button class="btn ghost" data-no type="button">' + U.esc(o.cancelText || '取消') + '</button>' +
          '<button class="btn ' + (o.danger ? 'red' : '') + '" data-yes type="button">' + U.esc(o.okText || '确定') + '</button>',
        onClose: function () { resolve(false); },
        onMount: function (api) {
          U.on(api.el, 'click', '[data-yes]', function () { resolve(true); api.close(); });
          U.on(api.el, 'click', '[data-no]', function () { resolve(false); api.close(); });
        }
      });
    });
  };

  /* ═══════════════════════════════════════════════════════════
     通知
     ═══════════════════════════════════════════════════════════ */
  W.toast = function (msg, kind, ms) {
    kind = kind || 'info';
    var icoName = kind === 'good' ? 'check' : kind === 'bad' ? 'warning' : kind === 'warn' ? 'alert' : 'info';
    var node = U.h('<div class="toast ' + kind + '">' + W.art.icon(icoName, { size: 19 }) + '<span>' + msg + '</span></div>');
    U.$('#toasts').appendChild(node);
    setTimeout(function () {
      node.classList.add('out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 320);
    }, ms || 3400);
    return node;
  };

  /** 在某个元素上飘出文字 */
  W.floatText = function (anchorEl, text, color) {
    if (!anchorEl) return;
    var r = anchorEl.getBoundingClientRect();
    var d = U.h('<div class="float-up" style="color:' + (color || '#19c8b9') + ';left:' + (r.left + r.width / 2 - 30) + 'px;top:' + (r.top + 10) + 'px">' + U.esc(text) + '</div>');
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1150);
  };

  /* ═══════════════════════════════════════════════════════════
     折线图（Canvas 自绘，零依赖）
     ═══════════════════════════════════════════════════════════ */
  /**
   * W.chart(canvas, {
   *   series: [{ points:[{t,v}], color, label, fill:true, dashed:false }],
   *   yMin, yMax, yFmt, xFmt, nowT, height, yTicks, gridColor, showNow
   * })
   */
  W.chart = function (canvas, o) {
    if (!canvas) return;
    o = o || {};
    var dpr = window.devicePixelRatio || 1;
    var W0 = canvas.clientWidth || 480, H0 = o.height || 190;
    canvas.width = W0 * dpr; canvas.height = H0 * dpr;
    canvas.style.height = H0 + 'px';
    var g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W0, H0);

    var series = (o.series || []).filter(function (s) { return s && s.points && s.points.length; });
    var padL = 60, padR = 22, padT = 12, padB = 26;   // 左边留够科学计数法标签的宽度
    var pw = W0 - padL - padR, ph = H0 - padT - padB;
    if (pw <= 10 || ph <= 10) return;

    /* 范围 */
    var allT = [], allV = [];
    series.forEach(function (s) { s.points.forEach(function (p) { allT.push(p.t); allV.push(p.v); }); });
    if (o.nowT) { allT.push(o.nowT); }
    if (!allT.length) { allT = [0, 1]; allV = [0, 1]; }
    var tMin = Math.min.apply(null, allT), tMax = Math.max.apply(null, allT);
    if (tMax - tMin < 60000) tMax = tMin + 3600000;
    var vMin = o.yMin != null ? o.yMin : Math.min.apply(null, allV);
    var vMax = o.yMax != null ? o.yMax : Math.max.apply(null, allV);
    if (vMax - vMin < 1e-9) { vMax = vMin + 1; }
    if (o.yMin == null) vMin = Math.max(0, vMin - (vMax - vMin) * 0.12);
    if (o.yMax == null) vMax = vMax + (vMax - vMin) * 0.12;

    var X = function (t) { return padL + (t - tMin) / (tMax - tMin) * pw; };
    var Y = function (v) { return padT + ph - (U.clamp(v, vMin, vMax) - vMin) / (vMax - vMin) * ph; };

    /* 网格 */
    g.strokeStyle = o.gridColor || 'rgba(121,79,39,.14)';
    g.lineWidth = 1;
    var yTicks = o.yTicks || 4;
    g.font = '600 10px ' + getComputedStyle(document.body).fontFamily;
    g.fillStyle = 'rgba(114,93,66,.85)';
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (var i = 0; i <= yTicks; i++) {
      var v = vMin + (vMax - vMin) * i / yTicks;
      var y = Math.round(Y(v)) + .5;
      g.beginPath(); g.moveTo(padL, y); g.lineTo(padL + pw, y); g.stroke();
      g.fillText(o.yFmt ? o.yFmt(v) : U.fmtNum(v, vMax < 10 ? 1 : 0), padL - 6, y);
    }
    /* X 轴刻度 */
    g.textAlign = 'center'; g.textBaseline = 'top';
    var xt = o.xTicks || 4;
    for (var k = 0; k <= xt; k++) {
      var t = tMin + (tMax - tMin) * k / xt;
      var x = X(t);
      g.fillText(o.xFmt ? o.xFmt(t) : U.fmtDateFull(t).slice(5), x, padT + ph + 6);
    }

    /* 参考线（例如传代线 85%） */
    (o.hLines || []).forEach(function (hl) {
      if (hl.v < vMin || hl.v > vMax) return;
      var hy = Math.round(Y(hl.v)) + .5;
      g.save();
      g.setLineDash([5, 4]);
      g.strokeStyle = hl.color || '#e0a52c';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(padL, hy); g.lineTo(padL + pw, hy); g.stroke();
      g.restore();
      if (hl.label) {
        g.textAlign = 'right'; g.textBaseline = 'bottom';
        g.fillStyle = hl.color || '#e0a52c';
        g.fillText(hl.label, padL + pw - 4, hy - 2);
      }
    });

    /* 系列 */
    series.forEach(function (s) {
      var pts = U.sortBy(s.points, function (p) { return p.t; });
      if (s.fill) {
        g.beginPath();
        g.moveTo(X(pts[0].t), padT + ph);
        pts.forEach(function (p) { g.lineTo(X(p.t), Y(p.v)); });
        g.lineTo(X(pts[pts.length - 1].t), padT + ph);
        g.closePath();
        var grad = g.createLinearGradient(0, padT, 0, padT + ph);
        grad.addColorStop(0, U.alpha(s.color, .30));
        grad.addColorStop(1, U.alpha(s.color, .02));
        g.fillStyle = grad; g.fill();
      }
      g.beginPath();
      pts.forEach(function (p, idx) { var x = X(p.t), y = Y(p.v); if (idx === 0) g.moveTo(x, y); else g.lineTo(x, y); });
      g.strokeStyle = s.color; g.lineWidth = s.width || 2.4;
      g.lineJoin = 'round'; g.lineCap = 'round';
      if (s.dashed) g.setLineDash([5, 4]);
      g.stroke();
      g.setLineDash([]);
      if (s.points.length === 1 || o.dots) {
        g.fillStyle = s.color;
        pts.forEach(function (p) { g.beginPath(); g.arc(X(p.t), Y(p.v), 2.6, 0, 6.284); g.fill(); });
      }
      /* 末点 */
      var last = pts[pts.length - 1];
      g.beginPath(); g.arc(X(last.t), Y(last.v), 4, 0, 6.284);
      g.fillStyle = s.color; g.fill();
      g.strokeStyle = '#fffdf3'; g.lineWidth = 2; g.stroke();
    });

    /* 当前时刻 */
    if (o.showNow && o.nowT) {
      var xn = Math.round(X(o.nowT)) + .5;
      g.strokeStyle = 'rgba(224,90,90,.6)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(xn, padT); g.lineTo(xn, padT + ph); g.stroke(); g.setLineDash([]);
    }

    /* 悬停提示 */
    canvas._ccChart = { X: X, Y: Y, series: series, padT: padT, ph: ph, W: W0, H: H0, o: o };
  };

  W.bindChartHover = function (canvas, tipEl) {
    if (!canvas || canvas._ccHover) return;
    canvas._ccHover = true;
    var hide = U.debounce(function () { if (tipEl) tipEl.hidden = true; }, 120);
    canvas.addEventListener('mousemove', function (e) {
      var c = canvas._ccChart; if (!c || !tipEl) return;
      var r = canvas.getBoundingClientRect();
      var mx = e.clientX - r.left;
      var out = [];
      c.series.forEach(function (s) {
        var best = null, bd = 1e9;
        s.points.forEach(function (p) { var d = Math.abs(c.X(p.t) - mx); if (d < bd) { bd = d; best = p; } });
        if (best && bd < 60) out.push({ s: s, p: best, d: bd });
      });
      if (!out.length) { tipEl.hidden = true; return; }
      out.sort(function (a, b) { return a.d - b.d; });
      var p0 = out[0].p;
      var html = '<div style="font-size:10.5px;color:#a89377">' + U.fmtDateTime(p0.t) + '</div>';
      out.forEach(function (x) {
        html += '<div style="display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800">' +
          '<i style="width:9px;height:9px;border-radius:9px;background:' + x.s.color + '"></i>' +
          (x.s.label || '') + ' <b style="margin-left:auto">' + (c.o.yFmt ? c.o.yFmt(x.p.v) : U.fmtNum(x.p.v, 2)) + '</b></div>';
      });
      tipEl.innerHTML = html;
      tipEl.hidden = false;
      var tw = tipEl.offsetWidth || 130;
      tipEl.style.left = Math.min(window.innerWidth - tw - 12, Math.max(8, e.clientX + 14)) + 'px';
      tipEl.style.top = Math.max(8, e.clientY - 10 - tipEl.offsetHeight) + 'px';
      hide.cancel && hide.cancel();
    });
    canvas.addEventListener('mouseleave', function () { if (tipEl) tipEl.hidden = true; });
  };

  /* ═══════════════════════════════════════════════════════════
     其它小组件
     ═══════════════════════════════════════════════════════════ */
  W.emptyState = function (title, desc, btnHtml, artKey) {
    return '<div class="empty-state">' +
      '<div class="es-art">' + W.art.mascot({ size: 130, mood: 'think' }) + '</div>' +
      '<h3>' + U.esc(title) + '</h3><p>' + U.esc(desc) + '</p>' +
      (btnHtml ? '<div class="btn-row mt8">' + btnHtml + '</div>' : '') + '</div>';
  };

  /** 选择器：器皿类型 */
  /**
   * 器皿选择器。opts.selected 会被高亮，并在上方显示"已选"摘要 ——
   * 之前选中项没有任何视觉反馈，用户不知道到底选了哪个。
   */
  W.vesselPicker = function (opts) {
    opts = opts || {};
    var sel = opts.selected;
    var html = '';

    if (sel) {
      var sv = CC.Data.vesselById(sel);
      html += '<div class="card flat tight mb10 flex center gap8" style="border-color:var(--teal);background:' + U.alpha('#19c8b9', .10) + '">' +
        '<span style="width:38px;height:38px;flex:0 0 38px">' + W.art.vesselIcon(sel, 38) + '</span>' +
        '<div class="f1"><div style="font-size:13px;font-weight:800">已选：' + U.esc(sv.name) + '</div>' +
        '<div class="small muted">' + (sv.areaCm2 ? U.round(sv.areaCm2, 1) + ' cm² 生长面积' : '悬浮培养') +
        ' · ' + sv.volumeMl + ' mL 培养基' + (sv.wellCount > 1 ? ' · ' + sv.wellCount + ' 孔' : '') + '</div></div>' +
        '<span class="pill teal">✓</span></div>';
    }

    CC.Data.VESSEL_GROUPS.forEach(function (g) {
      if (opts.kinds && opts.kinds.indexOf(g.id) < 0) return;
      var visible = g.ids.filter(function (id) { return !opts.filter || opts.filter(CC.Data.vesselById(id)); });
      if (!visible.length) return;
      html += '<div class="mb6" style="font-size:11.5px;font-weight:800;color:var(--ink-3);letter-spacing:.05em">' + U.esc(g.name) + '</div>' +
        '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:9px;margin-bottom:14px">';
      visible.forEach(function (id) {
        var vt = CC.Data.vesselById(id);
        var on = id === sel;
        html += '<button type="button" class="pick' + (on ? ' on' : '') + '" data-vessel="' + id + '"' +
          (on ? ' aria-pressed="true"' : '') + '>' +
          (on ? '<span class="p-count" style="background:var(--teal);border-color:var(--teal-d)">✓</span>' : '') +
          '<div class="p-art">' + W.art.vesselIcon(id, 48) + '</div>' +
          '<div class="p-name">' + U.esc(vt.short) + '</div>' +
          '<div class="p-meta">' + (vt.areaCm2 ? U.round(vt.areaCm2, 1) + ' cm²' : '悬浮') +
          (vt.wellCount > 1 ? ' ×' + vt.wellCount : '') + '</div>' +
          '</button>';
      });
      html += '</div>';
    });
    return html;
  };

  /** 培养基下拉框：内建 + 我的配方 + 库存成品，按组显示 */
  W.mediaSelect = function (selectedId, opts) {
    opts = opts || {};
    var groups = CC.Registry.mediumOptions();
    var found = false;
    var html = '<select class="input" data-role="medium"' + (opts.extra || '') + '>';
    groups.forEach(function (g) {
      html += '<optgroup label="' + U.esc(g.group) + '">';
      g.items.forEach(function (it) {
        if (it.id === selectedId) found = true;
        html += '<option value="' + U.esc(it.id) + '"' + (it.id === selectedId ? ' selected' : '') + '>' +
          U.esc(it.name) + (it.sub ? ' ｜ ' + U.esc(it.sub) : '') + '</option>';
      });
      html += '</optgroup>';
    });
    /* 选中的培养基已经不在列表里（比如配方被删了）也要显示出来，不能静默变成别的 */
    if (!found && selectedId) {
      var m = CC.Registry.medium(selectedId);
      html += '<optgroup label="当前使用"><option value="' + U.esc(selectedId) + '" selected>' +
        U.esc(m.name) + '（已不在列表中）</option></optgroup>';
    }
    html += '</select>';
    return html;
  };
  /** 培养基选择 + 新建配方 / 试剂目录 入口 */
  W.mediumPickerRow = function (selectedId) {
    return '<div class="flex gap6 center" style="align-items:flex-end">' +
      '<div class="f1" style="min-width:0">' + W.mediaSelect(selectedId) + '</div>' +
      '<button class="btn sm ghost" data-newformula type="button" title="自己写一个培养基配方">' + W.ico('plus', 16) + '配方</button>' +
      (CC.Registry.hasReagentCatalog() ? '<button class="btn sm ghost" data-reagents type="button" title="从试剂目录（真实货号）里挑">' + W.ico('beaker', 16) + '试剂</button>' : '') +
      '</div>';
  };

  W.mediumStockLine = function (mediumId) {
    var stock = CC.Actions.mediumStock(S.state, mediumId);
    var color = stock > 200 ? 'green' : stock > 50 ? 'yellow' : 'red';
    return W.pill('库存 ' + U.round(stock, 0) + ' mL', color, 'beaker');
  };

  /** 细胞系下拉框：分支按母系分组缩进，自建的标出来 */
  W.lineSelect = function (selectedId, filter) {
    var st = S.state;
    var all = U.uniq(CC.Data.LINE_LIST.concat(st.lines.map(function (l) { return l.id; })));
    var opt = function (id, prefix) {
      var l = M.line(st, id);
      return '<option value="' + U.esc(id) + '"' + (id === selectedId ? ' selected' : '') + '>' +
        prefix + U.esc(l.name) + (l.alias ? '（' + U.esc(l.alias) + '）' : '') +
        (M.isCustomLine(st, id) ? ' ★' : '') + '</option>';
    };
    var roots = all.filter(function (id) { var l = M.line(st, id); return !l.parentLineId; });
    var html = '<select class="input" data-role="line">';
    var emitted = {};
    roots.forEach(function (id) {
      var l = M.line(st, id);
      if (filter && !filter(l)) return;
      var kids = st.lines.filter(function (x) { return x.parentLineId === id; });
      if (!kids.length) { html += opt(id, ''); emitted[id] = 1; return; }
      html += '<optgroup label="' + U.esc(l.name) + '">';
      html += opt(id, '');
      emitted[id] = 1;
      kids.forEach(function (k) { html += opt(k.id, '　↳ '); emitted[k.id] = 1; });
      html += '</optgroup>';
    });
    /* 母系不在列表里的孤立分支，以及选中项，都要能显示出来 */
    all.forEach(function (id) {
      if (emitted[id]) return;
      var l = M.line(st, id);
      if (filter && !filter(l)) return;
      html += opt(id, '　↳ ');
    });
    html += '</select>';
    return html;
  };

  /** 器皿选择（用于传代去向 / 移动位置） */
  W.slotSelect = function (unitId, shelf, slot) {
    var u = M.unitById(unitId);
    var html = '<select class="input" data-role="unit" style="max-width:150px">';
    M.UNITS.forEach(function (x) { html += '<option value="' + x.id + '"' + (x.id === u.id ? ' selected' : '') + '>' + U.esc(x.name) + '</option>'; });
    html += '</select> <select class="input" data-role="shelf" style="max-width:110px">';
    for (var s = 1; s <= u.shelves; s++) html += '<option value="' + s + '"' + (s === shelf ? ' selected' : '') + '>第 ' + s + ' 层</option>';
    html += '</select> <select class="input" data-role="slot" style="max-width:110px">';
    for (var k = 0; k < u.slots; k++) html += '<option value="' + k + '"' + (k === slot ? ' selected' : '') + '>第 ' + (k + 1) + ' 位</option>';
    html += '</select>';
    return html;
  };

  W.pctBarRow = function (label, value, max, color, right) {
    var pct = max > 0 ? U.clamp(value / max, 0, 1) : 0;
    return '<div class="flex between center gap8" style="margin-bottom:6px">' +
      '<span style="font-size:12px;font-weight:700;min-width:96px">' + U.esc(label) + '</span>' +
      '<div class="f1">' + W.meter(pct, color, false) + '</div>' +
      '<span class="mono small" style="min-width:64px;text-align:right">' + (right || U.fmtNum(value, 0)) + '</span></div>';
  };

  /** 难度/参数条 */
  W.kv = function (rows) {
    return '<div class="tbl-wrap"><table class="tbl"><tbody>' + rows.map(function (r) {
      return '<tr><td style="color:var(--ink-3);font-size:11.5px;font-weight:700;width:42%">' + U.esc(r[0]) + '</td><td>' + r[1] + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  };

  W.warnList = function (list) {
    if (!list || !list.length) return '';
    return '<div class="col gap6 mt8">' + list.map(function (w) {
      var lv = w.level || 'info';
      var c = lv === 'danger' ? '#e05a5a' : lv === 'warn' ? '#c99a09' : '#55a4d4';
      var bg = lv === 'danger' ? 'rgba(224,90,90,.10)' : lv === 'warn' ? 'rgba(245,195,28,.16)' : 'rgba(126,200,242,.14)';
      return '<div style="display:flex;gap:8px;align-items:flex-start;background:' + bg + ';border:2px solid ' + U.alpha(c, .45) +
        ';border-radius:12px;padding:7px 10px;font-size:12px;font-weight:600;line-height:1.5">' +
        '<span style="flex:0 0 16px;margin-top:1px">' + W.art.icon(lv === 'info' ? 'info' : 'warning', { size: 15 }) + '</span>' +
        '<span>' + U.esc(w.text) + '</span></div>';
    }).join('') + '</div>';
  };

  CC.W = W;
})();
