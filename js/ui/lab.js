/* 细胞小屋 · 实验室房间视图 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W;
  var UI = CC.UI = CC.UI || {};

  /* 房间里的家具：位置是百分比（bottom-center 锚点） */
  var ROOM_ITEMS = [
    { key: 'shelf', name: '试剂架', left: 8, top: 44, w: 138, act: 'shelf' },
    { key: 'cabinet', name: '耗材柜', left: 92, top: 38, w: 128, act: 'cabinet' },
    { key: 'freezer', name: '-80°C 冰箱', left: 8, top: 70, w: 126, act: 'freezer' },
    { key: 'incubator', name: '培养箱 A', left: 26, top: 72, w: 152, unit: 'inc-a', act: 'unit' },
    { key: 'incubator', name: '培养箱 B', left: 44, top: 72, w: 134, unit: 'inc-b', act: 'unit' },
    { key: 'bench', name: '工作台', left: 64, top: 84, w: 200, act: 'bench' },
    { key: 'tank', name: '液氮罐 A', left: 87, top: 88, w: 112, act: 'tank' },
    { key: 'waste', name: '废液桶', left: 75, top: 94, w: 70, act: 'waste' }
  ];

  UI.ROOM_ITEMS = ROOM_ITEMS;   // 供 Shell.patchLab 局部更新时复用
  CC.Screens = CC.Screens || {};

  CC.Screens.lab = {
    render: function () {
      var st = S.state, now = SIM.now();
      var ov = SIM.overview();
      var lv = M.level(st);
      var todo = CC.Stats.todo();
      var quests = M.QUESTS;
      var doneQ = quests.filter(function (q) { return M.questDone(st, q.id); }).length;

      /* ── 顶部 ── */
      var head = '<div class="page-head">' +
        '<div><h1 class="page-title">' + W.ico('home', 30) + U.esc(st.settings.labName) + '</h1>' +
        '<div class="page-sub">' + U.esc(lv.levelTitle) + ' · Lv.' + lv.level + ' · 第 ' + (Math.floor((now - st.createdAt) / 86400000) + 1) + ' 天' +
        ' · 共 ' + U.fmtCells(ov.totalCells) + ' 个细胞正在你的培养箱里生活</div></div>' +
        '<div class="btn-row">' +
        '<button class="btn green" data-act="thaw" type="button">' + W.ico('thaw', 18) + '复苏细胞</button>' +
        '<button class="btn ghost" data-act="passage-pick" type="button">' + W.ico('passage', 18) + '传代</button>' +
        '</div></div>';

      /* ── 房间 ── */
      var items = ROOM_ITEMS.map(function (it) {
        var info = UI.roomItemInfo(it, now);
        var badge = info.badge, cls = info.cls, state = info.state;
        var hover = '';
        if (it.act === 'unit') {
          var cs2 = st.containers.filter(function (c) { return c.unitId === it.unit; });
          hover = cs2.length + ' 个器皿 · ' + M.unitById(it.unit).temp.toFixed(1) + '°C · ' + M.unitById(it.unit).co2.toFixed(1) + '% CO₂';
        } else if (it.act === 'tank') hover = st.vials.length + ' 管冻存细胞 · 液氮气相 −180°C';
        else if (it.act === 'shelf') hover = st.media.length + ' 批培养基';
        else if (it.act === 'cabinet') hover = '器皿与耗材清单';
        else if (it.act === 'bench') hover = '操作台 · 放在这里的细胞不在培养箱里';
        else if (it.act === 'waste') hover = st.cultures.filter(function (c) { return !c.alive; }).length + ' 条已结束的培养记录';
        else if (it.act === 'freezer') hover = '冻存管暂存 · 长期保存请放液氮罐';

        return '<button class="room-item" type="button" data-room="' + it.act + '"' +
          (it.unit ? ' data-unit="' + it.unit + '"' : '') + ' style="left:' + it.left + '%;top:' + it.top + '%;width:' + it.w + 'px">' +
          '<div class="room-hover">' + U.esc(hover) + '</div>' +
          '<div class="ri-art" data-furn-art="' + info.key + '">' + W.art.furniture(it.key, { width: it.w, state: state }) +
          '<span class="ri-badge' + (cls ? ' ' + cls : '') + '" data-live-badge="' + info.key + '"' +
          (badge > 0 ? '' : ' hidden') + '>' + (badge > 0 ? badge : '') + '</span></div>' +
          '<span class="ri-name">' + U.esc(it.name) + '</span></button>';
      }).join('');

      var room = '<div class="room-wrap"><div class="room-bg">' + W.art.roomBg({ theme: st.settings.theme }) + '</div>' +
        '<div class="room-layer">' + items + '</div></div>';

      /* ── 概览 ── */
      var stats = '<div class="grid g4 mt16">' +
        UI.statLive('活跃培养物', ov.cultures.length, '份', 'cells', ov.contaminated ? ov.contaminated + ' 份疑似污染' : '全部健康', 'cultures', 'num') +
        UI.statLive('细胞总数', U.fmtCells(ov.totalCells), '', 'dna', '累计传代 ' + st.counters.passages + ' 次', 'cells', 'cells') +
        UI.statLive('占用器皿', ov.vesselCount, '个', 'flask', '冻存管 ' + ov.vialCount + ' 支', 'vessels', 'num') +
        UI.statLive('待处理', ov.dangerCount + ov.warnCount, '项', 'alert',
          '传代 ' + ov.needPassage + ' · 换液 ' + ov.needFeed, 'todos', 'num') +
        '</div>';

      /* ── 待办 ── */
      var todoCard = '<div class="card mt16"><div class="card-h"><h3>' + W.ico('check', 19) + '今日待办</h3>' +
        '<span class="card-sub">' + (todo.length ? todo.length + ' 项' : '全部完成') + '</span></div>';
      if (!todo.length) {
        todoCard += '<p class="small muted">细胞们都很安静，暂时没有需要处理的事。去 <b>培养箱</b> 看看它们吧。</p>';
      } else {
        todoCard += '<div class="col gap6">' + todo.slice(0, 8).map(function (i) {
          var c = i.level === 'danger' ? 'red' : i.level === 'warn' ? 'yellow' : 'blue';
          return '<div class="flex center gap8" style="padding:5px 0;border-bottom:1px dashed var(--line)">' +
            '<i style="width:10px;height:10px;border-radius:9px;background:' + i.lineColor + ';flex:0 0 10px;border:1.5px solid #794f27"></i>' +
            '<b style="font-size:12.5px;min-width:110px">' + U.esc(i.label) + '</b>' +
            '<span class="pill ' + c + '">' + U.esc(W.shortAlert(i)) + '</span>' +
            '<span class="f1 small muted clamp2">' + U.esc(i.text) + '</span>' +
            '<button class="btn xs ghost" data-goto="' + i.containerId + '" type="button">查看</button></div>';
        }).join('') + '</div>';
        if (todo.length > 8) todoCard += '<p class="small muted mt8">还有 ' + (todo.length - 8) + ' 项，点右上角铃铛看全部。</p>';
      }
      todoCard += '</div>';

      /* ── 任务 ── */
      var questCard = '<div class="card mt16"><div class="card-h"><h3>' + W.ico('star', 19) + '培养日志 · 小目标</h3>' +
        '<span class="card-sub">' + doneQ + '/' + quests.length + ' · Lv.' + lv.level + ' ' + U.esc(lv.levelTitle) + '</span></div>' +
        '<div class="mb10">' + W.meter(lv.xp / lv.need, '#f5c31c', 'Lv.' + lv.level + ' · ' + lv.xp + '/' + lv.need + ' XP', false) + '</div>' +
        '<div class="grid g2">' + quests.map(function (q) {
          var done = M.questDone(st, q.id);
          return '<div class="flex center gap8" style="opacity:' + (done ? .55 : 1) + ';padding:4px 0">' +
            '<span style="width:22px;height:22px;flex:0 0 22px;display:grid;place-items:center;border-radius:99px;border:2px solid ' +
            (done ? 'var(--green-d)' : 'var(--line-2)') + ';background:' + (done ? 'var(--green)' : 'transparent') + '">' +
            (done ? '<span style="color:#fff;display:block;width:14px;height:14px">' + W.art.icon('check', { size: 14 }) + '</span>' : '') + '</span>' +
            '<div class="f1" style="min-width:0"><div style="font-size:12.5px;font-weight:' + (done ? 600 : 800) + ';' +
            (done ? 'text-decoration:line-through' : '') + '">' + U.esc(q.title) + '</div>' +
            '<div class="small muted">' + U.esc(q.desc) + '</div></div></div>';
        }).join('') + '</div></div>';

      /* ── 两栏 ── */
      var cols = '<div class="grid g2 mt16">' + todoCard + questCard + '</div>';

      /* ── 快速入口 ── */
      var quick = '<div class="card mt16"><div class="card-h"><h3>' + W.ico('grid', 19) + '快捷操作</h3></div>' +
        '<div class="btn-row">' +
        '<button class="btn sm green" data-act="thaw" type="button">' + W.ico('thaw', 16) + '复苏</button>' +
        '<button class="btn sm" data-act="passage-pick" type="button">' + W.ico('passage', 16) + '传代</button>' +
        '<button class="btn sm ghost" data-act="feed-pick" type="button">' + W.ico('media', 16) + '换液</button>' +
        '<button class="btn sm ghost" data-act="count-pick" type="button">' + W.ico('count', 16) + '计数</button>' +
        '<button class="btn sm ghost" data-act="freeze-pick" type="button">' + W.ico('freeze', 16) + '冻存</button>' +
        '<button class="btn sm ghost" data-act="myco-pick" type="button">' + W.ico('bug', 16) + '支原体检测</button>' +
        '<button class="btn sm ghost" data-act="plate" type="button">' + W.ico('plate', 16) + '孔板编排</button>' +
        '<button class="btn sm ghost" data-act="medium" type="button">' + W.ico('beaker', 16) + '培养基与配方</button>' +
        '</div></div>';

      return head + room + stats + cols + quick;
    },

    mount: function (root) {
      U.on(root, 'click', '[data-room]', function (e, t) {
        var act = t.getAttribute('data-room');
        var unit = t.getAttribute('data-unit');
        if (act === 'unit') CC.Shell.go('incubator', { unit: unit });
        else if (act === 'bench') CC.Shell.go('incubator', { unit: 'bench' });
        else if (act === 'tank') UI.freezerModal();
        else if (act === 'freezer') UI.freezerModal();
        else if (act === 'shelf') UI.mediumModal();
        else if (act === 'cabinet') UI.cabinetModal();
        else if (act === 'waste') UI.wasteModal();
      });
      U.on(root, 'click', '[data-act]', function (e, t) {
        var a = t.getAttribute('data-act');
        if (a === 'thaw') CC.Wizards.thaw();
        else if (a === 'passage-pick') CC.Wizards.passagePicker();
        else if (a === 'feed-pick') CC.Wizards.feedPicker();
        else if (a === 'count-pick') CC.Wizards.countPicker();
        else if (a === 'freeze-pick') CC.Wizards.freezePicker();
        else if (a === 'myco-pick') CC.Wizards.mycoPicker();
        else if (a === 'medium') CC.UI.mediumModal();
        else if (a === 'plate') CC.Wizards.plateEditor();
      });
      U.on(root, 'click', '[data-goto]', function (e, t) {
        e.stopPropagation();
        UI.openDetail(t.getAttribute('data-goto'));
      });
    },
    /* 房间视图不整体重渲染 —— 否则鼠标悬停在家具上时提示会不停闪。
       数字变化由 Shell.patchLab() 局部更新。 */
    live: false
  };

  /* ── 房间家具的状态与徽标（渲染与局部更新共用同一份逻辑） ── */
  UI.roomItemInfo = function (it, nowMs) {
    var st = S.state, now = nowMs == null ? SIM.now() : nowMs;
    var out = { key: it.act + (it.unit ? ':' + it.unit : ''), badge: 0, cls: '', state: 'idle' };
    if (it.act === 'unit') {
      var cs = st.containers.filter(function (c) { return c.unitId === it.unit; });
      out.badge = cs.length;
      var al = 0;
      cs.forEach(function (c) {
        M.culturesIn(st, c.id).forEach(function (cu) {
          var m = SIM.metrics(cu, now);
          if (m.alertLevel === 'danger') al += 2; else if (m.alertLevel === 'warn') al += 1;
        });
      });
      if (al >= 2) { out.cls = 'alert'; out.state = 'alert'; }
      else if (al === 1) { out.cls = 'warn'; out.state = 'active'; }
    } else if (it.act === 'tank') out.badge = st.vials.length;
    else if (it.act === 'shelf') out.badge = st.media.filter(function (b) { return b.volumeMl > 5; }).length;
    else if (it.act === 'bench') {
      var bcs = st.containers.filter(function (c) { return c.unitId === 'bench'; });
      out.badge = bcs.length;
      if (bcs.length) out.cls = 'warn';
    } else if (it.act === 'waste') out.badge = st.cultures.filter(function (c) { return !c.alive; }).length;
    return out;
  };

  /** 带 data 钩子的概览卡片，tick 时只改数字，不重建 DOM */
  UI.statLive = function (label, value, unit, ico, foot, key, fmt) {
    return '<div class="stat"><div class="s-ico">' + W.art.icon(ico || 'cells', { size: 30 }) + '</div>' +
      '<div class="s-label">' + U.esc(label) + '</div>' +
      '<div class="s-value" data-live-stat="' + key + '" data-fmt="' + fmt + '">' + value +
      (unit ? '<small>' + U.esc(unit) + '</small>' : '') + '</div>' +
      (foot ? '<div class="s-foot" data-live-foot="' + key + '">' + foot + '</div>' : '') + '</div>';
  };

  /* ═══════════════════════════════════════════════════════════
     房间家具对应的弹窗
     ═══════════════════════════════════════════════════════════ */

  /** 液氮罐 / 冻存库存 */
  UI.freezerModal = function () {
    var st = S.state, now = SIM.now();
    var t = M.TANKS[0];
    var byLine = U.groupBy(st.vials, function (v) { return v.lineId; });
    var body = '<div class="flex center gap8 mb10">' + W.pill('液氮气相 −180°C', 'blue', 'snowflake') +
      W.pill(st.vials.length + ' 管', 'teal', 'freeze') +
      W.pill('罐 ' + t.name, 'grey', 'tank') + '</div>';
    if (!st.vials.length) {
      body += '<p class="small muted">液氮罐是空的。把长好的细胞冻存起来，就能保住一整个工作库。</p>';
    } else {
      body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>细胞系</th><th>代次</th><th class="num">每管细胞</th>' +
        '<th class="num">活力</th><th>位置</th><th>冻存日期</th><th></th></tr></thead><tbody>';
      U.sortBy(st.vials, function (v) { return v.frozenAt; }, true).forEach(function (v) {
        var line = M.line(st, v.lineId);
        var overdue = (now - v.frozenAt) / 86400000 > 365 * 3;
        body += '<tr><td><span class="flex center gap6"><i class="lc-dot" style="width:10px;height:10px;border-radius:9px;background:' +
          line.color + ';border:1.5px solid #794f27;display:inline-block"></i><b>' + U.esc(line.name) + '</b></span></td>' +
          '<td class="mono">P' + v.passage + '</td>' +
          '<td class="num">' + U.fmtCells(v.cellsPerVial) + '</td>' +
          '<td class="num">' + Math.round(v.viability) + '%</td>' +
          '<td class="mono small">' + U.esc(v.location.rack + '/' + v.location.box + '/' + v.location.pos) + '</td>' +
          '<td class="small muted">' + U.fmtDateFull(v.frozenAt) + '</td>' +
          '<td><button class="btn xs" data-thaw="' + v.id + '" type="button">复苏</button></td></tr>';
      });
      body += '</tbody></table></div>';
      body += '<p class="small muted mt10">复苏前把管子放 37°C 水浴快速解冻，转移到预温培养基里，离心去 DMSO 后铺板。系统会自动扣掉这一管。</p>';
    }
    W.modal({
      title: '液氮罐 · 冻存库存', ico: 'tank', body: body, wide: true,
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        '<button class="btn" data-newthaw type="button">复苏一管</button>',
      onMount: function (api) {
        U.on(api.el, 'click', '[data-thaw]', function (e, t2) { api.close(); CC.Wizards.thaw(t2.getAttribute('data-thaw')); });
        U.on(api.el, 'click', '[data-newthaw]', function () { api.close(); CC.Wizards.thaw(); });
      }
    });
  };

  /** 培养基库存 */
  UI.mediumModal = function () {
    var st = S.state, now = SIM.now();
    var R = CC.Registry;
    var body = '';

    body += '<div class="btn-row mb10">' +
      '<button class="btn sm green" data-batch type="button">' + W.ico('plus', 16) + '入库一批培养基</button>' +
      '<button class="btn sm ghost" data-formula type="button">' + W.ico('edit', 16) + '新建配方</button>' +
      (R.hasReagentCatalog() ? '<button class="btn sm ghost" data-reagents type="button">' + W.ico('beaker', 16) + '试剂目录（真实货号）</button>' : '') +
      '</div>';

    /* ── 我的配方 ── */
    var cm = R.customMedia();
    body += '<div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('beaker', 15) + ' 我的配方（' + cm.length + '）</div>';
    if (!cm.length) {
      body += '<p class="small muted mb10">还没有自己写过配方。点「新建配方」可以把基础培养基、血清和添加剂配起来，' +
        '写好的配方会出现在所有「选择培养基」的下拉框里。</p>';
    } else {
      body += '<div class="col gap6 mb14">' + cm.map(function (c) {
        var m = R.asMedium(c);
        var used = R.customMediaUsage(c.id);
        return '<div class="card tight flex center gap8">' +
          '<i style="width:11px;height:11px;border-radius:9px;background:' + (m.color || '#e8734a') + ';flex:0 0 11px;border:1.5px solid #794f27"></i>' +
          '<div class="f1" style="min-width:0"><div style="font-size:12.5px;font-weight:800">' + U.esc(c.name) + '</div>' +
          '<div class="small muted">' + U.esc(m.composition) + '</div>' +
          '<div class="small muted">$' + U.round(m.costPerMl, 4) + '/mL · ' + (used ? used + ' 处在用' : '未使用') + '</div></div>' +
          '<button class="btn xs ghost" data-editformula="' + U.esc(c.id) + '" type="button">编辑</button>' +
          '</div>';
      }).join('') + '</div>';
    }

    /* ── 库存批次 ── */
    body += '<div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('beaker', 15) + ' 库存批次（' + st.media.length + '）</div>';
    if (!st.media.length) body += '<p class="small muted">还没有配任何培养基。</p>';
    else {
      body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>培养基</th><th>批次</th><th class="num">剩余</th>' +
        '<th>配制日期</th><th>状态</th><th></th></tr></thead><tbody>';
      st.media.forEach(function (b) {
        var md = R.medium(b.mediumId);
        var days = (now - b.preparedAt) / 86400000;
        var expired = days > b.expiresDays;
        var low = b.volumeMl < 50;
        body += '<tr><td><b>' + U.esc(md.name) + '</b><div class="small muted">' + U.esc(md.composition || (md.glucose + ' · ' + md.co2Pct + '% CO₂')) + '</div></td>' +
          '<td class="mono small">' + U.esc(b.lot) + '</td>' +
          '<td class="num">' + U.round(b.volumeMl, 0) + ' mL</td>' +
          '<td class="small muted">' + U.fmtDateFull(b.preparedAt) + '<div class="small">已 ' + Math.round(days) + ' 天</div></td>' +
          '<td>' + (expired ? W.pill('已过期', 'red') : low ? W.pill('快用完了', 'yellow') : W.pill('可用', 'green')) + '</td>' +
          '<td class="nowrap"><button class="btn xs ghost" data-refill="' + U.esc(b.mediumId) + '" type="button">再入一批</button> ' +
          '<button class="btn xs ghost" data-del="' + b.id + '" type="button">丢弃</button></td></tr>';
      });
      body += '</tbody></table></div>';
    }
    body += '<p class="small muted mt10">完全培养基 4°C 避光存放，建议 2–4 周内用完；L-谷氨酰胺在 37°C 下 2–3 天就会降解掉 10–20%。</p>';

    W.modal({
      title: '试剂架 · 培养基与配方', ico: 'beaker', body: body, wide: true,
      onMount: function (api) {
        U.on(api.el, 'click', '[data-batch]', function () { api.close(); CC.Wizards.mediumBatchForm(); });
        U.on(api.el, 'click', '[data-formula]', function () { api.close(); CC.Wizards.mediumForm(); });
        U.on(api.el, 'click', '[data-reagents]', function () { api.close(); CC.Wizards.reagentBrowser(); });
        U.on(api.el, 'click', '[data-editformula]', function (e, t) {
          api.close(); CC.Wizards.mediumForm(t.getAttribute('data-editformula'));
        });
        U.on(api.el, 'click', '[data-refill]', function (e, t) {
          api.close(); CC.Wizards.mediumBatchForm(t.getAttribute('data-refill'));
        });
        U.on(api.el, 'click', '[data-del]', function (e, t) {
          var id = t.getAttribute('data-del');
          W.confirm({ title: '丢弃这批培养基？', body: '这会从库存里移除这批培养基。', danger: true, okText: '丢弃' }).then(function (ok) {
            if (ok) { CC.Actions.removeMediumBatch(id); api.close(); UI.mediumModal(); }
          });
        });
      }
    });
  };

  /** 耗材柜：器皿清单 */
  UI.cabinetModal = function () {
    var st = S.state;
    var byType = U.groupBy(st.containers, function (c) { return c.typeId; });
    var body = '<p class="small muted mb10">你现在用着 ' + st.containers.length + ' 个器皿。点击可以查看它们在哪一层。</p>';
    var rows = CC.Data.VESSEL_LIST.filter(function (id) { return byType[id]; }).map(function (id) {
      var vt = CC.Data.vesselById(id);
      var arr = byType[id];
      var withCells = arr.filter(function (c) { return M.culturesIn(st, c.id).length > 0; }).length;
      return '<div class="flex center gap8" style="padding:6px 0;border-bottom:1px dashed var(--line)">' +
        '<span style="width:34px;height:34px;flex:0 0 34px">' + W.art.vesselIcon(id, 34) + '</span>' +
        '<b class="f1" style="font-size:13px">' + U.esc(vt.name) + '</b>' +
        '<span class="pill grey">' + arr.length + ' 个</span>' +
        '<span class="pill ' + (withCells ? 'green' : 'grey') + '">' + withCells + ' 在用</span>' +
        '<button class="btn xs ghost" data-find="' + id + '" type="button">定位</button></div>';
    }).join('');
    body += rows || '<p class="small muted">还没有任何器皿。</p>';
    W.modal({
      title: '耗材柜 · 器皿清单', ico: 'flask', body: body,
      onMount: function (api) {
        U.on(api.el, 'click', '[data-find]', function (e, t) {
          api.close(); CC.Shell.go('incubator', {});
        });
      }
    });
  };

  /** 废弃记录 */
  UI.wasteModal = function () {
    var st = S.state;
    var dead = U.sortBy(st.cultures.filter(function (c) { return !c.alive; }), function (c) { return c.discardedAt || 0; }, true);
    var body = '';
    if (!dead.length) body = '<p class="small muted">还没有丢过任何培养物。保持下去。</p>';
    else {
      body = '<p class="small muted mb10">共 ' + dead.length + ' 条已结束的培养记录。这些数据不会被删除，统计里还能看到。</p>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>细胞系</th><th>代次</th><th>结束时间</th><th>原因</th></tr></thead><tbody>' +
        dead.slice(0, 120).map(function (c) {
          var line = M.line(st, c.lineId);
          return '<tr><td><b>' + U.esc(line.name) + '</b></td><td class="mono">P' + c.passage + '</td>' +
            '<td class="small muted">' + U.fmtDateTime(c.discardedAt) + '</td>' +
            '<td class="small">' + U.esc(c.discardReason || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    W.modal({ title: '废液桶 · 已结束的培养', ico: 'trash', body: body, wide: true });
  };

  /* ═══════════════════════════════════════════════════════════
     器皿详情抽屉（培养箱与房间共用）
     ═══════════════════════════════════════════════════════════ */
  UI.openDetail = function (containerId) {
    var st = S.state, now = SIM.now();
    var ct = M.container(st, containerId);
    if (!ct) { W.toast('这个器皿已经不在培养箱里了', 'warn'); return; }
    var vt = CC.Data.vesselById(ct.typeId);
    var cs = M.culturesIn(st, ct.id);

    var body = '';
    /* 位置 */
    var u = M.unitById(ct.unitId);
    body += '<div class="flex center gap8 wrap mb10">' +
      W.pill(u.name + ' · 第 ' + ct.shelf + ' 层 · 第 ' + (ct.slot + 1) + ' 位', 'grey', 'incubator') +
      W.pill(vt.name, 'teal', 'flask') +
      (vt.areaCm2 ? W.pill(U.round(vt.areaCm2, 1) + ' cm²', 'blue', 'grid') : W.pill('悬浮培养', 'blue', 'spinner')) +
      '</div>';

    if (cs.length && vt.kind === 'plate') {
      var byLine = {};
      cs.forEach(function (x) { byLine[x.lineId] = (byLine[x.lineId] || 0) + 1; });
      var ids = Object.keys(byLine);
      body += '<div class="card flat tight mb10 flex center gap8 wrap">' +
        '<b class="small">板上分布</b>' +
        ids.map(function (lid) {
          var l = M.line(st, lid);
          return '<span class="flex center gap6 small"><i style="width:11px;height:11px;border-radius:9px;background:' + l.color + ';border:1.5px solid #794f27"></i>' +
            U.esc(l.name) + ' × ' + byLine[lid] + ' 孔</span>';
        }).join('') +
        (ids.length > 1 ? W.pill('混合细胞系', 'purple') : '') +
        '<span class="muted small">共 ' + cs.length + '/' + vt.wellCount + ' 孔</span>' +
        '</div>';
    }
    if (!cs.length) {
      body += '<div class="empty-state">' + W.art.vessel({ typeId: ct.typeId, width: 220, confluence: 0, showCells: false }) +
        '<h3>这个器皿是空的</h3><p>' + (vt.kind === 'plate'
          ? '可以一块一块地铺 —— 不同的孔放不同的细胞系也没问题。'
          : '可以用复苏向导把细胞铺进来，或者把它收起来。') + '</p>' +
        '<div class="btn-row">' + (vt.kind === 'plate'
          ? '<button class="btn sm green" data-a="plate">编排孔板</button>' : '') +
        '<button class="btn sm green" data-a="thaw">铺细胞进去</button>' +
        '<button class="btn sm ghost" data-a="remove">收起器皿</button></div></div>';
    } else {
      cs.forEach(function (c, idx) {
        var m = SIM.metrics(c, now);
        var line = m.line;
        body += '<div class="card mb10" data-culture="' + c.id + '">' +
          '<div class="flex center gap10 wrap mb10">' +
          '<div style="width:74px;flex:0 0 74px">' + W.art.face({ morphology: line.morphology, color: line.color, accent: line.accent, mood: m.mood, size: 74, accessory: line.accessory, seed: c.seed }) + '</div>' +
          '<div class="f1" style="min-width:150px">' +
          '<div style="font-size:16px;font-weight:800">' + U.esc(line.name) + (c.wellId ? ' <span class="pill teal">' + c.wellId + '</span>' : '') + '</div>' +
          '<div class="small muted">' + U.esc(line.alias || '') + ' · ' + U.esc(line.species) + ' · ' + U.esc(line.tissue) + '</div>' +
          '<div class="flex gap4 wrap mt4">' + W.pill(m.condition.label, m.condition.color) +
          W.pill('P' + c.passage, 'purple') + W.pill('PDL ' + U.round(m.pdlNow, 1), 'grey') +
          (c.contamination ? W.pill('污染', 'red', 'bug') : '') +
          (c.myco.result === 'positive' ? W.pill('支原体+', 'red', 'bug') : '') + '</div></div></div>';

        /* 汇合度 */
        body += '<div class="mb10"><div class="flex between small" style="font-weight:800"><span>汇合度</span>' +
          '<span class="mono">' + U.fmtPct(m.confluence, 1) + ' · ' + U.fmtCells(m.cells) + ' 个细胞</span></div>' +
          W.meter(m.confluence, W.confluenceColor(m.confluence, !!c.contamination), false, true, 0.85) +
          '<div class="meter-labels" style="position:relative"><span>0%</span><span>100%</span>' +
          '<b class="m-line-label" style="left:85%">传代线 85%</b></div></div>';

        /* 关键数字 */
        body += '<div class="grid g4" style="gap:9px">' +
          W.stat('培养密度', U.fmtDensity(m.density, m.suspension), '', 'cells') +
          W.stat('活力', U.round(c.viability, 0), '%', 'heart') +
          W.stat('培养基营养', U.fmtPct(c.nutrition), '', 'drop', 'pH ' + m.ph.toFixed(2) + ' · ' + m.phInfo.label) +
          W.stat('距上次换液', U.fmtDurShort(m.sinceFedH), '', 'clock', '体积 ' + U.round(c.volumeMl, 1) + ' mL') +
          '</div>';

        /* 生长曲线 */
        body += '<div class="mt12"><div class="flex between center mb6"><b style="font-size:12.5px">' + W.ico('chart', 15) + ' 生长曲线</b>' +
          '<span class="small muted">' + W.art.rating({ value: m.viability > 90 ? 5 : m.viability > 75 ? 4 : m.viability > 55 ? 3 : 2, max: 5, size: 12 }) + '</span></div>' +
          '<canvas class="cc-chart" data-chart="' + c.id + '" style="width:100%;display:block"></canvas></div>';

        /* 预测 */
        if (isFinite(m.hoursTo85) && m.hoursTo85 > 0) {
          body += '<div class="mt8 small" style="background:rgba(25,200,185,.10);border:2px solid rgba(25,200,185,.4);border-radius:12px;padding:7px 10px">' +
            W.ico('clock', 14) + ' 按当前速度，预计 <b>' + U.fmtDur(m.hoursTo85) + '</b> 后达到传代汇合度（' + U.fmtDateTime(now + m.hoursTo85 * U.MS_H) + '）</div>';
        }

        /* 警报 */
        /* forecast 那条已经在上面用横幅写过了，不重复列一遍 */
        body += W.warnList(m.alerts.filter(function (a) { return a.key !== 'forecast'; }));

        /* 谱系 */
        body += '<div class="mt10 small muted">来源：' + (c.parentLabel ? U.esc(c.parentLabel) : (c.origin === 'thaw' ? '复苏自冻存管' : '—')) +
          (c.splitRatio ? ' · 名义比例 1:' + c.splitRatio : '') +
          (c.splitDilution ? ' · 有效稀释 1:' + U.round(c.splitDilution, 1) : '') +
          ' · 接种于 ' + U.fmtDateTime(c.seededAt) + '</div>';

        /* 操作 */
        /* 管理真实培养时，最高频的两个动作放最前面 */
        body += '<div class="btn-row mt10">' +
          '<button class="btn sm yellow" data-a="observe" data-c="' + c.id + '" type="button">' + W.ico('magnifier', 15) + '记录观察</button>' +
          '<button class="btn sm purple" data-a="edit" data-c="' + c.id + '" type="button">' + W.ico('edit', 15) + '修正实测值</button>' +
          (vt.kind === 'plate' ? '<button class="btn sm blue" data-a="plate" type="button">' + W.ico('plate', 15) + '编排孔板</button>' : '') +
          '<button class="btn sm" data-a="passage" data-c="' + c.id + '" type="button">传代</button>' +
          '<button class="btn sm ghost" data-a="feed" data-c="' + c.id + '" type="button">换液</button>' +
          '<button class="btn sm ghost" data-a="count" data-c="' + c.id + '" type="button">计数</button>' +
          '<button class="btn sm ghost" data-a="freeze" data-c="' + c.id + '" type="button">冻存</button>' +
          '<button class="btn sm ghost" data-a="myco" data-c="' + c.id + '" type="button">支原体</button>' +
          '<button class="btn sm ghost" data-a="lineage" data-c="' + c.id + '" type="button">谱系</button>' +
          '<button class="btn sm ghost" data-a="move" data-c="' + c.id + '" type="button">移动</button>' +
          '<button class="btn sm red" data-a="discard" data-c="' + c.id + '" type="button">丢弃</button>' +
          '</div>';
        if (c.locked) body += '<div class="small mt6">' + W.pill('已锁定为实测值', 'purple', 'lock') +
          '<span class="muted" style="margin-left:6px">不会模拟生长，只按你记录的数字和提醒走</span></div>';
        if (c.lastEditedAt) body += '<div class="small muted mt4">上次手动修正：' + U.fmtDateTime(c.lastEditedAt) + '</div>';
        body += '<div class="field mt10 mb0"><label>观察备注</label>' +
          '<textarea class="input" data-note="' + c.id + '" placeholder="例如：形态正常，无碎片；或者 发现少量漂浮细胞…">' + U.esc(c.notes || '') + '</textarea>' +
          '<button class="btn xs ghost mt4" data-a="savenote" data-c="' + c.id + '" type="button">保存备注</button></div></div>';
        if (idx < cs.length - 1) body += '<div class="hr"></div>';
      });
    }

    var api = W.modal({
      title: ct.label, ico: 'flask', body: body, wide: true,
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        (cs.length ? '<button class="btn" data-a="passage" data-c="' + cs[0].id + '" type="button">' + W.ico('passage', 16) + '传代</button>' : ''),
      onMount: function (api2) {
        /* 画曲线 */
        U.$$('canvas[data-chart]', api2.el).forEach(function (cv) {
          var cid = cv.getAttribute('data-chart');
          var c = M.culture(st, cid);
          if (!c) return;
          var pts = CC.Stats.curve(cid, 'confluence').map(function (p) { return { t: p.t, v: p.v }; });
          var K = SIM.capacity(c);
          pts.push({ t: SIM.now(), v: c.cells / Math.max(K, 1) });
          var spanMs = pts.length ? pts[pts.length - 1].t - pts[0].t : 0;
          var shortSpan = spanMs < 5 * 24 * U.MS_H;
          W.chart(cv, {
            series: [{ points: pts, color: (M.line(st, c.lineId).color), fill: true, label: '汇合度' }],
            yMin: 0, yMax: 1, yTicks: 5, height: 150, nowT: SIM.now(), showNow: true,
            yFmt: function (v) { return Math.round(v * 100) + '%'; },
            hLines: [{ v: 0.85, color: '#e0a52c', label: '传代线 85%' }],
            xFmt: function (t) {
              var d = U.fmtDateFull(t).slice(5);
              if (!shortSpan) return d;
              var hh = new Date(t).getHours();
              return d + ' ' + (hh < 10 ? '0' : '') + hh + '时';
            }
          });
        });
        U.on(api2.el, 'click', '[data-a]', function (e, t) {
          var a = t.getAttribute('data-a'), cid = t.getAttribute('data-c');
          if (a === 'passage') { api2.close(); CC.Wizards.passage(cid); }
          else if (a === 'feed') { api2.close(); CC.Wizards.feed(cid); }
          else if (a === 'count') { api2.close(); CC.Wizards.count(cid); }
          else if (a === 'freeze') { api2.close(); CC.Wizards.freeze(cid); }
          else if (a === 'myco') { api2.close(); CC.Wizards.mycoplasma([cid]); }
          else if (a === 'observe') { api2.close(); CC.Wizards.observeQuick(cid); }
          else if (a === 'edit') { api2.close(); CC.Wizards.editCulture(cid); }
          else if (a === 'plate') { api2.close(); CC.Wizards.plateEditor(ct.id); }
          else if (a === 'lineage') { api2.close(); UI.lineageModal(cid); }
          else if (a === 'move') { api2.close(); CC.Wizards.moveContainer(ct.id); }
          else if (a === 'discard') { api2.close(); CC.Wizards.discard([cid]); }
          else if (a === 'thaw') { api2.close(); CC.Wizards.thaw(); }
          else if (a === 'remove') {
            var r = CC.Actions.removeContainer(ct.id);
            if (r.ok) { api2.close(); W.toast('器皿已收起', 'good'); } else W.toast(r.error, 'bad');
          }
          else if (a === 'savenote') {
            var ta = U.$('[data-note="' + cid + '"]', api2.el);
            CC.Actions.observe(cid, ta ? ta.value : '');
            W.toast('备注已保存', 'good');
          }
        });
      }
    });
    return api;
  };

  /* ═══════════════════════════════════════════════════════════
     谱系树
     ═══════════════════════════════════════════════════════════ */
  UI.lineageModal = function (cultureId) {
    var st = S.state;
    var c = M.culture(st, cultureId);
    if (!c) return;
    var tree = CC.Stats.lineageTree(cultureId);
    var line = M.line(st, c.lineId);
    var body = '<p class="small muted mb10">从最初复苏到现在，' + U.esc(line.name) + ' 一共传了 ' +
      (tree.nodes.length - 1) + ' 批。灰色的表示已经结束的培养。</p>';
    if (tree.width > 0) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + tree.width + '" height="' + tree.height + '" viewBox="0 0 ' + tree.width + ' ' + tree.height + '">';
      tree.edges.forEach(function (e) {
        var mx = (e.x1 + e.x2) / 2;
        svg += '<path d="M' + e.x1 + ' ' + e.y1 + ' C' + e.x1 + ' ' + (e.y1 + 26) + ' ' + e.x2 + ' ' + (e.y2 - 26) + ' ' + e.x2 + ' ' + e.y2 + '" fill="none" stroke="' +
          (e.alive ? '#a89377' : '#cfc6b0') + '" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="' + (e.alive ? '0' : '5 4') + '"/>';
      });
      tree.nodes.forEach(function (n) {
        var fill = n.alive ? '#fffdf3' : '#f0ead6';
        svg += '<g class="lg-node" data-culture="' + n.cultureId + '">' +
          '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="14" fill="' + fill + '" stroke="' +
          (n.alive ? '#794f27' : '#cfc6b0') + '" stroke-width="2.2"/>' +
          '<rect x="' + n.x + '" y="' + n.y + '" width="7" height="' + n.h + '" rx="3.5" fill="' + n.color + '" opacity="' + (n.alive ? 1 : .4) + '"/>' +
          '<text x="' + (n.x + 15) + '" y="' + (n.y + 19) + '" font-size="11.5" font-weight="800" fill="#794f27">' + U.esc(n.label) + '</text>' +
          '<text x="' + (n.x + 15) + '" y="' + (n.y + 34) + '" font-size="10.5" fill="#a89377">' + U.esc(n.sub) + '</text>' +
          '</g>';
      });
      svg += '</svg>';
      body += '<div class="lineage">' + svg + '</div>';
    } else body += '<p class="small muted">这条培养还没有后代。</p>';
    var api = W.modal({
      title: '传代谱系', ico: 'lineage', body: body, wide: true,
      onMount: function (a) {
        U.on(a.el, 'click', '.lg-node', function (e, t) {
          var cid = t.getAttribute('data-culture');
          a.close();
          UI.openDetail((M.culture(S.state, cid) || {}).containerId);
        });
      }
    });
    return api;
  };
})();
