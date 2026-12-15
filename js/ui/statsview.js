/* 细胞小屋 · 统计面板 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W, ST = CC.Stats;

  var TABS = [
    { id: 'overview', name: '总览', ico: 'stats' },
    { id: 'curves', name: '生长曲线', ico: 'chart' },
    { id: 'passage', name: '传代分析', ico: 'passage' },
    { id: 'queue', name: '队列与预测', ico: 'clock' },
    { id: 'stock', name: '库存', ico: 'freeze' },
    { id: 'cost', name: '成本', ico: 'beaker' }
  ];

  CC.Screens.stats = {
    render: function (params) {
      var tab = params.tab || 'overview';
      var st = S.state, now = SIM.now();
      var o = ST.labOverview();

      var head = '<div class="page-head"><div><h1 class="page-title">' + W.ico('stats', 30) + '统计</h1>' +
        '<div class="page-sub">所有指标都是从你的操作记录里算出来的 · 已记录 ' + st.events.length + ' 条事件</div></div>' +
        '<div class="btn-row"><button class="btn ghost" data-act="exportcsv" type="button">' + W.ico('download', 18) + '导出 CSV</button></div></div>';

      var tabs = '<div class="chips mb16">' + TABS.map(function (t) {
        return '<button class="chip' + (t.id === tab ? ' on' : '') + '" data-tab="' + t.id + '" type="button">' +
          W.art.icon(t.ico, { size: 15 }) + t.name + '</button>';
      }).join('') + '</div>';

      var content = '';
      if (tab === 'overview') content = renderOverview(o);
      else if (tab === 'curves') content = renderCurves(params);
      else if (tab === 'passage') content = renderPassage();
      else if (tab === 'queue') content = renderQueue();
      else if (tab === 'stock') content = renderStock();
      else content = renderCost();

      return head + tabs + content;
    },
    mount: function (root, params) {
      U.on(root, 'click', '[data-tab]', function (e, t) { CC.Shell.go('stats', { tab: t.getAttribute('data-tab') }); });
      U.on(root, 'click', '[data-act="exportcsv"]', function () { exportCSV(); });
      U.on(root, 'click', '[data-open]', function (e, t) { CC.UI.openDetail(t.getAttribute('data-open')); });
      U.on(root, 'click', '[data-pass]', function (e, t) { CC.Wizards.passage(t.getAttribute('data-pass')); });
      U.on(root, 'click', '[data-line]', function (e, t) { CC.UI.lineDetail(t.getAttribute('data-line')); });
      U.on(root, 'click', '[data-curve]', function (e, t) {
        var ids = currentCurveIds.slice();
        var id = t.getAttribute('data-curve');
        var i = ids.indexOf(id);
        if (i >= 0) { if (ids.length > 1) ids.splice(i, 1); } else ids.push(id);
        currentCurveIds = ids;
        CC.Shell.renderNow(true);
      });
      /* 画图 */
      drawCharts(root);
    }
  };

  /* ══════════════ 总览 ══════════════ */
  function renderOverview(o) {
    var st = S.state, now = SIM.now();
    var perLine = ST.perLine();
    var occ = ST.occupancy();

    var stats = '<div class="grid g4">' +
      W.stat('活跃培养物', o.aliveCultures, '份', 'cells', o.vessels + ' 个器皿在用') +
      W.stat('细胞总数', U.fmtCells(o.totalCells), '', 'dna', '培养基 ' + U.round(o.totalVolumeMl, 0) + ' mL') +
      W.stat('累计传代', o.passages, '次', 'passage', '复苏 ' + o.thaws + ' · 冻存 ' + o.freezes) +
      W.stat('累计培养', U.round(o.days, 1), '天', 'clock', '平均每天 ' + U.fmtCells(o.cellsPerDay) + ' 细胞') +
      W.stat('换液次数', o.feeds, '次', 'media', '计数 ' + o.counts + ' 次') +
      W.stat('事故数', o.incidents, '次', 'bug', o.passages ? '每百次传代 ' + U.round(o.incidentRate, 1) + ' 次' : '暂无数据') +
      W.stat('等级', 'Lv.' + o.level.level, '', 'star', o.levelTitle + ' · ' + o.level.xp + '/' + o.level.need + ' XP') +
      W.stat('冻存库存', o.vials, '管', 'freeze', o.lines + ' 个细胞系') +
      '</div>';

    /* 每系表 */
    var rows = U.sortBy(perLine, function (x) { return x.totalCells; }, true).map(function (x) {
      var warnPct = x.line.maxPassage ? Math.min(1, x.maxPassage / x.line.maxPassage) : 0;
      return '<tr class="pointer" data-line="' + x.id + '">' +
        '<td><span class="flex center gap6"><i style="width:11px;height:11px;border-radius:9px;background:' + x.line.color + ';border:1.5px solid #794f27"></i>' +
        '<b>' + U.esc(x.line.name) + '</b></span></td>' +
        '<td class="num">' + x.aliveCount + '</td>' +
        '<td class="num">' + U.fmtCells(x.totalCells) + '</td>' +
        '<td class="num">' + (x.aliveCount ? U.fmtPct(x.avgConfluence) : '—') + '</td>' +
        '<td class="num">' + (x.maxPassage ? 'P' + x.maxPassage : '—') + '</td>' +
        '<td class="num">' + U.round(x.maxPdl, 1) + '</td>' +
        '<td class="num">' + x.vials + '</td>' +
        '<td>' + (x.contamination ? W.pill(x.contamination + ' 污染', 'red') : '') +
        (x.mycoOverdue ? W.pill('需检测', 'orange') : '') +
        (x.warnCount ? W.pill(x.warnCount + ' 项提醒', 'yellow') : '') +
        (!x.warnCount && !x.contamination ? W.pill('正常', 'green') : '') + '</td></tr>';
    }).join('');

    var lineTable = '<div class="card mt16"><div class="card-h"><h3>' + W.ico('cells', 19) + '各细胞系状况</h3>' +
      '<span class="card-sub">点一行看档案</span></div>' +
      (perLine.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>细胞系</th><th class="num">在养</th>' +
        '<th class="num">细胞数</th><th class="num">平均汇合</th><th class="num">最高代次</th><th class="num">PDL</th>' +
        '<th class="num">库存</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="small muted">还没有培养任何细胞。</p>') + '</div>';

    /* 占用 */
    var occBars = Object.keys(occ).map(function (k) {
      var u = occ[k];
      return W.pctBarRow(u.unit.name, u.used, u.capacity, u.pct > 0.85 ? '#e05a5a' : '#19c8b9', u.used + ' / ' + u.capacity);
    }).join('');
    var occCard = '<div class="card"><div class="card-h"><h3>' + W.ico('incubator', 19) + '培养箱占用</h3></div>' + occBars +
      '<div class="hr"></div><div class="small muted">培养箱别塞太满 —— 挡住风道会影响温度和 CO₂ 的均匀性。建议留出 20% 空位。</div></div>';

    /* 状态分布 */
    var condCount = {};
    SIM.overview().cultures.forEach(function (m) {
      condCount[m.condition.key] = condCount[m.condition.key] || { n: 0, c: m.condition };
    });
    var condBars = Object.keys(condCount).map(function (k) {
      var x = condCount[k];
      var col = { green: '#6fba2c', teal: '#19c8b9', yellow: '#f5c31c', red: '#e05a5a', orange: '#ffb56b', purple: '#a98cf0', blue: '#7ec8f2', grey: '#a89377' }[x.c.color] || '#19c8b9';
      return W.pctBarRow(x.c.label, x.n, SIM.overview().cultures.length, col, x.n + ' 份');
    }).join('');
    var condCard = '<div class="card"><div class="card-h"><h3>' + W.ico('heart', 19) + '培养物状态分布</h3></div>' +
      (condBars || '<p class="small muted">暂无数据</p>') + '</div>';

    return stats + lineTable + '<div class="grid g2 mt16">' + occCard + condCard + '</div>';
  }

  /* ══════════════ 生长曲线 ══════════════ */
  var currentCurveIds = [];
  function renderCurves(params) {
    var st = S.state, now = SIM.now();
    var alive = M.aliveCultures(st);
    if (!alive.length) return W.emptyState('还没有培养物', '先去复苏一管细胞，这里就会出现它的生长曲线。', '');

    if (!currentCurveIds.length) currentCurveIds = alive.slice(0, Math.min(4, alive.length)).map(function (c) { return c.id; });
    currentCurveIds = currentCurveIds.filter(function (id) { return !!M.culture(st, id); });
    if (!currentCurveIds.length) currentCurveIds = [alive[0].id];

    var picker = '<div class="card mb14"><div class="card-h"><h3>' + W.ico('chart', 19) + '选择要对比的培养物</h3>' +
      '<span class="card-sub">最多建议 6 条</span></div><div class="chips">' +
      alive.slice(0, 40).map(function (c) {
        var m = SIM.metrics(c, now);
        var on = currentCurveIds.indexOf(c.id) >= 0;
        return '<button class="chip' + (on ? ' on' : '') + '" data-curve="' + c.id + '" type="button">' +
          '<i class="c-swatch" style="background:' + m.line.color + '"></i>' +
          U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + ' <span style="opacity:.7">' + U.esc(m.line.name) + '</span></button>';
      }).join('') + '</div></div>';

    var legend = '<div class="card tight mb14"><div class="flex center gap10 wrap" style="font-size:11.5px;font-weight:700">' +
      currentCurveIds.map(function (cid) {
        var c = M.culture(st, cid);
        if (!c) return '';
        var m = SIM.metrics(c, now);
        return '<span class="flex center gap6"><i style="width:11px;height:11px;border-radius:9px;background:' + m.line.color + ';border:1.5px solid #794f27"></i>' +
          U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + ' <span class="muted">' + U.esc(m.line.name) + ' P' + c.passage + '</span></span>';
      }).join('') + '</div></div>';

    var charts = '<div class="grid g2">' +
      chartCard('汇合度', 'confluence', 'y-pct', '传代线 85%') +
      chartCard('细胞数', 'cells', 'y-cells', '') +
      chartCard('培养基营养', 'nutrition', 'y-pct', '低于 35% 就要换液') +
      chartCard('活力', 'viability', 'y-viab', '低于 50% 该丢弃') +
      chartCard('pH', 'ph', 'y-ph', '7.2–7.4 为最佳') +
      '</div>';
    return picker + legend + charts;
  }
  function chartCard(title, field, cls, hint) {
    return '<div class="card"><div class="card-h"><h3>' + W.ico('chart', 19) + title + '</h3>' +
      (hint ? '<span class="card-sub">' + U.esc(hint) + '</span>' : '') + '</div>' +
      '<canvas class="cc-chart" data-field="' + field + '" style="width:100%;display:block"></canvas>' +
      '<div class="small muted mt4" data-pts="' + field + '"></div></div>';
  }

  /* ══════════════ 传代分析 ══════════════ */
  function renderPassage() {
    var st = S.state, now = SIM.now();
    var intervals = ST.passageIntervals();
    var body = '';
    body += '<div class="card mb14"><div class="card-h"><h3>' + W.ico('chart', 19) + '传代间隔趋势</h3>' +
      '<span class="card-sub">间隔变长 = 细胞在变慢，可能老化或营养不足</span></div>' +
      '<canvas class="cc-chart" data-field="interval" style="width:100%;display:block"></canvas>' +
      (intervals.length < 2 ? '<p class="small muted mt8">传代次数还不够，多传几次就能看出趋势了。</p>' : '') + '</div>';

    var byLine = U.groupBy(st.events.filter(function (e) { return e.type === 'passage'; }), function (e) { return e.data && e.data.lineId; });
    var rows = Object.keys(byLine).map(function (lid) {
      var arr = byLine[lid];
      var line = M.line(st, lid);
      var dil = U.avg(arr.filter(function (e) { return e.data.dilution; }), function (e) { return e.data.dilution; });
      var last = U.maxBy(arr, function (e) { return e.t; });
      return '<tr><td><span class="flex center gap6"><i style="width:11px;height:11px;border-radius:9px;background:' + line.color + ';border:1.5px solid #794f27"></i><b>' + U.esc(line.name) + '</b></span></td>' +
        '<td class="num">' + arr.length + '</td>' +
        '<td class="num">' + (dil ? '1:' + U.round(dil, 1) : '—') + '</td>' +
        '<td class="num">' + (dil ? U.round(Math.log2(dil), 2) : '—') + '</td>' +
        '<td class="small muted">' + (last ? U.fmtDateTime(last.t) : '—') + '</td></tr>';
    }).join('');
    body += '<div class="card"><div class="card-h"><h3>' + W.ico('passage', 19) + '传代统计</h3></div>' +
      (rows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>细胞系</th><th class="num">传代次数</th>' +
        '<th class="num">平均稀释</th><th class="num">平均 PDL/次</th><th>最近一次</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="small muted">还没有传代记录。</p>') + '</div>';
    return body;
  }

  /* ══════════════ 队列与预测 ══════════════ */
  function renderQueue() {
    var st = S.state, now = SIM.now();
    var q = ST.passageQueue();
    var fc = ST.forecast();
    var body = '';
    body += '<div class="card mb14"><div class="card-h"><h3>' + W.ico('passage', 19) + '现在就该传代的</h3>' +
      '<span class="card-sub">汇合度 ≥ 70%</span></div>';
    if (!q.length) body += '<p class="small muted">目前没有需要传代的培养物。</p>';
    else {
      body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>器皿</th><th>细胞系</th><th class="num">代次</th>' +
        '<th class="num">汇合度</th><th class="num">细胞数</th><th class="num">距上次换液</th><th>建议</th><th></th></tr></thead><tbody>' +
        q.map(function (m) {
          var c = m.culture;
          return '<tr><td><b class="pointer" data-open="' + c.containerId + '">' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + '</b></td>' +
            '<td><span class="flex center gap6"><i style="width:10px;height:10px;border-radius:9px;background:' + m.line.color + ';border:1.5px solid #794f27"></i>' + U.esc(m.line.name) + '</span></td>' +
            '<td class="mono">P' + c.passage + '</td>' +
            '<td class="num" style="color:' + W.confluenceColor(m.confluence) + ';font-weight:900">' + U.fmtPct(m.confluence) + '</td>' +
            '<td class="num">' + U.fmtCells(m.cells) + '</td>' +
            '<td class="num">' + U.fmtDurShort(m.sinceFedH) + '</td>' +
            '<td>' + (m.confluence >= 1 ? W.pill('立刻传代', 'red') : m.confluence >= 0.85 ? W.pill('可以传了', 'yellow') : W.pill(U.fmtDurShort(m.hoursTo85) + '后', 'blue')) + '</td>' +
            '<td><button class="btn xs" data-pass="' + c.id + '" type="button">传代</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    body += '</div>';

    body += '<div class="card"><div class="card-h"><h3>' + W.ico('clock', 19) + '长满时间预测</h3>' +
      '<span class="card-sub">按当前速度和铺板密度推算</span></div>';
    if (!fc.length) body += '<p class="small muted">暂无可预测的培养物。</p>';
    else {
      var maxH = Math.max.apply(null, fc.map(function (m) { return m.hoursTo85; }));
      body += '<div class="col gap6">' + fc.slice(0, 24).map(function (m) {
        var c = m.culture;
        var when = now + m.hoursTo85 * U.MS_H;
        return '<div class="flex center gap8" style="padding:4px 0;border-bottom:1px dashed var(--line)">' +
          '<i style="width:10px;height:10px;border-radius:9px;background:' + m.line.color + ';flex:0 0 10px;border:1.5px solid #794f27"></i>' +
          '<b style="font-size:12.5px;min-width:120px">' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + '</b>' +
          '<span class="small muted" style="min-width:96px">' + U.esc(m.line.name) + '</span>' +
          '<div class="f1">' + W.meter(1 - m.hoursTo85 / Math.max(maxH, 1), m.line.color, false) + '</div>' +
          '<span class="mono small" style="min-width:74px;text-align:right">' + U.fmtDurShort(m.hoursTo85) + '</span>' +
          '<span class="small muted nowrap" style="min-width:104px;text-align:right">' + U.fmtDateFull(when) + '</span>' +
          '</div>';
      }).join('') + '</div>';
    }
    body += '</div>';
    return body;
  }

  /* ══════════════ 库存 ══════════════ */
  function renderStock() {
    var st = S.state, now = SIM.now();
    var body = '';

    /* 冻存管 */
    var vByLine = U.groupBy(st.vials, function (v) { return v.lineId; });
    var vRows = Object.keys(vByLine).map(function (lid) {
      var line = M.line(st, lid);
      var arr = vByLine[lid];
      var total = U.sum(arr, function (v) { return v.cellsPerVial; });
      var low = arr.length < 2;
      return '<tr><td><span class="flex center gap6"><i style="width:11px;height:11px;border-radius:9px;background:' + line.color + ';border:1.5px solid #794f27"></i><b>' + U.esc(line.name) + '</b></span></td>' +
        '<td class="num">' + arr.length + '</td>' +
        '<td class="num">' + U.fmtCells(total) + '</td>' +
        '<td class="num">' + U.round(U.avg(arr, function (v) { return v.viability; }), 0) + '%</td>' +
        '<td class="num">' + U.round(U.avg(arr, function (v) { return (now - v.frozenAt) / 86400000; }), 0) + ' 天</td>' +
        '<td>' + (low ? W.pill('库存不足', 'red') : W.pill('充足', 'green')) + '</td></tr>';
    }).join('');
    body += '<div class="card mb14"><div class="card-h"><h3>' + W.ico('freeze', 19) + '冻存库存</h3>' +
      '<span class="card-sub">共 ' + st.vials.length + ' 管 · 液氮气相 −180°C</span></div>' +
      (vRows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>细胞系</th><th class="num">管数</th>' +
        '<th class="num">细胞总量</th><th class="num">平均活力</th><th class="num">平均存放</th><th>状态</th></tr></thead><tbody>' + vRows + '</tbody></table></div>'
        : '<p class="small muted">液氮罐是空的。</p>') + '</div>';

    /* 培养基 */
    var mRows = st.media.map(function (b) {
      var md = CC.Registry.medium(b.mediumId);
      var days = (now - b.preparedAt) / 86400000;
      return '<tr><td><b>' + U.esc(md.name) + '</b> <span class="muted small">' + U.esc(b.lot) + '</span></td>' +
        '<td class="num">' + U.round(b.volumeMl, 0) + ' mL</td>' +
        '<td class="num">' + U.round(days, 0) + ' 天</td>' +
        '<td>' + (days > b.expiresDays ? W.pill('过期', 'red') : b.volumeMl < 50 ? W.pill('快用完', 'yellow') : W.pill('可用', 'green')) + '</td></tr>';
    }).join('');
    body += '<div class="card mb14"><div class="card-h"><h3>' + W.ico('beaker', 19) + '培养基库存</h3></div>' +
      (mRows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>培养基</th><th class="num">剩余</th><th class="num">已配</th><th>状态</th></tr></thead><tbody>' + mRows + '</tbody></table></div>'
        : '<p class="small muted">还没有配培养基。</p>') + '</div>';

    /* 器皿 */
    var occ = ST.occupancy();
    var shelfRows = Object.keys(occ).map(function (k) {
      var u = occ[k];
      return '<div class="mb10"><div class="flex between small" style="font-weight:800"><span>' + U.esc(u.unit.name) + '</span>' +
        '<span class="mono">' + u.used + ' / ' + u.capacity + '</span></div>' +
        u.shelves.map(function (sh) {
          return '<div class="flex center gap6" style="margin:3px 0"><span class="small muted" style="min-width:52px">第 ' + sh.shelf + ' 层</span>' +
            '<div class="f1 flex gap4 wrap">' + (sh.containers.length
              ? sh.containers.map(function (c) {
                var cs = M.culturesIn(st, c.id);
                var m = cs.length ? SIM.metrics(cs[0], now) : null;
                return '<span class="pill ' + (m ? W.alertColor(m.alertLevel) : 'grey') + '" title="' + U.esc(c.label) + '" style="cursor:pointer" data-open="' + c.id + '">' +
                  U.esc(c.label) + '</span>';
              }).join('')
              : '<span class="small muted">空</span>') + '</div></div>';
        }).join('') + '</div>';
    }).join('');
    body += '<div class="card"><div class="card-h"><h3>' + W.ico('incubator', 19) + '器皿分布</h3></div>' + shelfRows + '</div>';

    return body;
  }

  /* ══════════════ 成本 ══════════════ */
  function renderCost() {
    var c = ST.costEstimate();
    var st = S.state;
    var body = '<div class="grid g3 mb14">' +
      W.stat('耗材累计', '$' + U.round(c.total, 1), '', 'beaker', '培养基 + 塑料器皿') +
      W.stat('每百万细胞', '$' + U.round(c.perMillion, 2), '', 'cells', '当前在养的 ' + U.fmtCells(c.cells) + ' 细胞') +
      W.stat('单次传代均价', '$' + U.round(c.total / Math.max(1, st.counters.passages), 2), '', 'passage', st.counters.passages + ' 次传代') +
      '</div>';
    body += '<div class="card"><div class="card-h"><h3>' + W.ico('beaker', 19) + '开销明细</h3>' +
      '<span class="card-sub">按目录价估算，仅供参考</span></div>' +
      (c.rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>项目</th><th>类别</th><th class="num">金额</th><th class="num">占比</th></tr></thead><tbody>' +
        c.rows.map(function (r) {
          return '<tr><td><b>' + U.esc(r.name) + '</b></td>' +
            '<td>' + W.pill(r.kind === 'medium' ? '培养基' : '耗材', r.kind === 'medium' ? 'orange' : 'blue') + '</td>' +
            '<td class="num">$' + U.round(r.cost, 2) + '</td>' +
            '<td class="num">' + U.fmtPct(r.cost / Math.max(c.total, 0.01)) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<p class="small muted">还没有开销。</p>') + '</div>';
    body += '<p class="small muted mt10">参考量级：一次 T-75 传代约 $5–10（15 mL 培养基 + 1.5 mL FBS + 3 mL 胰酶 + 瓶子）。' +
      'FBS 通常是最大的一笔开销。</p>';
    return body;
  }

  /* ══════════════ 画图 ══════════════ */
  function drawCharts(root) {
    var st = S.state, now = SIM.now();
    var tip = U.$('#tip');
    U.$$('canvas.cc-chart', root).forEach(function (cv) {
      var field = cv.getAttribute('data-field');
      var series = [], opts = { height: 210, nowT: now, showNow: true };

      if (field === 'interval') {
        var iv = ST.passageIntervals();
        if (iv.length) {
          series = [{ points: iv.map(function (p, i) { return { t: p.t, v: p.days }; }), color: '#19c8b9', fill: true, label: '间隔(天)' }];
          opts.yFmt = function (v) { return U.round(v, 1) + 'd'; };
        }
      } else {
        currentCurveIds.forEach(function (cid, i) {
          var c = M.culture(st, cid);
          if (!c) return;
          var m = SIM.metrics(c, now);
          var pts = ST.curve(cid, field).map(function (p) { return { t: p.t, v: p.v }; });
          var lastV = field === 'cells' ? c.cells : field === 'confluence' ? m.confluence
            : field === 'nutrition' ? c.nutrition : field === 'ph' ? m.ph : c.viability;
          pts.push({ t: now, v: lastV });
          series.push({
            points: pts, color: m.line.color, fill: currentCurveIds.length <= 3,
            label: (m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + ' ' + m.line.name
          });
        });
        if (field === 'confluence') {
          opts.yMin = 0; opts.yMax = 1; opts.yTicks = 5;
          opts.yFmt = function (v) { return Math.round(v * 100) + '%'; };
          opts.hLines = [{ v: 0.85, color: '#e0a52c', label: '传代线 85%' }];
        } else if (field === 'nutrition') {
          opts.yMin = 0; opts.yMax = 1; opts.yTicks = 5;
          opts.yFmt = function (v) { return Math.round(v * 100) + '%'; };
        }
        else if (field === 'viability') { opts.yMin = 0; opts.yMax = 100; opts.yFmt = function (v) { return Math.round(v) + '%'; }; }
        else if (field === 'ph') { opts.yMin = 6.2; opts.yMax = 8.2; opts.yFmt = function (v) { return v.toFixed(1); }; }
        else opts.yFmt = function (v) { return U.fmtCells(v); };
      }
      var ptsLabel = U.$('[data-pts="' + field + '"]', root);
      if (!series.length) {
        var g = cv.getContext('2d');
        cv.style.height = '210px';
        g.clearRect(0, 0, cv.width, cv.height);
        g.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
        g.fillStyle = 'rgba(168,147,119,.9)';
        g.fillText('暂无数据 —— 需要先培养一段时间才会形成曲线', 20, 30);
        if (ptsLabel) ptsLabel.textContent = '暂无采样数据';
        return;
      }
      opts.series = series;          // ← 少了这一行，图就只画得出坐标轴，画不出曲线
      /* 跨度短的时候只写月-日会连着好几个相同刻度，所以短跨度补上小时 */
      var spanMs = 0;
      series.forEach(function (s2) {
        var a = s2.points[0].t, b = s2.points[s2.points.length - 1].t;
        spanMs = Math.max(spanMs, b - a);
      });
      var shortSpan = spanMs < 5 * 24 * U.MS_H;
      opts.xFmt = function (t) {
        var d = U.fmtDateFull(t).slice(5);
        if (!shortSpan) return d;
        var hh = new Date(t).getHours();
        return d + ' ' + (hh < 10 ? '0' : '') + hh + '时';
      };
      W.chart(cv, opts);
      if (ptsLabel) {
        var npts = series.reduce(function (a, s2) { return a + s2.points.length; }, 0);
        var span = 0;
        series.forEach(function (s2) {
          var a = s2.points[0].t, b = s2.points[s2.points.length - 1].t;
          span = Math.max(span, b - a);
        });
        ptsLabel.textContent = series.length + ' 条曲线 · 共 ' + npts + ' 个采样点 · 时间跨度 ' +
          U.fmtDur(span / U.MS_H) + ' · 每 2 模拟小时记一个点';
      }
      W.bindChartHover(cv, tip);
    });
  }

  /* ══════════════ CSV 导出 ══════════════ */
  function exportCSV() {
    var st = S.state, now = SIM.now();
    var lines = [];
    lines.push('type,id,label,line,passage,pdl,cells,confluence,nutrition,viability,pH,seeded_at,last_fed_at,origin');
    M.aliveCultures(st).forEach(function (c) {
      var m = SIM.metrics(c, now);
      lines.push([
        'culture', c.id, (m.container ? m.container.label : '') + (c.wellId ? ':' + c.wellId : ''), m.line.name,
        c.passage, U.round(m.pdlNow, 3), Math.round(c.cells), U.round(m.confluence, 4),
        U.round(c.nutrition, 4), U.round(c.viability, 1), U.round(m.ph, 2),
        new Date(c.seededAt).toISOString(), new Date(c.lastFedAt).toISOString(), c.origin
      ].join(','));
    });
    lines.push('');
    lines.push('event_time,type,text');
    st.events.forEach(function (e) {
      lines.push([new Date(e.t).toISOString(), e.type, '"' + String(e.text).replace(/"/g, '""') + '"'].join(','));
    });
    if (U.download(S.exportFilename('csv'), '\ufeff' + lines.join('\n'), 'text/csv;charset=utf-8')) W.toast('CSV 已导出', 'good');
    else W.toast('导出失败', 'bad');
  }
})();
