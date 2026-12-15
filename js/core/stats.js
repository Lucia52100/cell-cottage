/* 细胞小屋 · 统计与历史
   所有指标都是事件日志与培养物状态的投影 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim;

  var ST = {};
  var SAMPLE_EVERY_H = 2;
  var MAX_POINTS = 200;

  /* ══════════════ 历史采样 ══════════════ */
  ST.sample = function () {
    var st = S.state, now = SIM.now();
    if (!st.series) st.series = {};
    var alive = M.aliveCultures(st);
    var changed = false;
    for (var i = 0; i < alive.length; i++) {
      var c = alive[i];
      var arr = st.series[c.id] || (st.series[c.id] = []);
      var last = arr.length ? arr[arr.length - 1] : null;
      if (!last || (now - last[0]) / U.MS_H >= SAMPLE_EVERY_H) {
        var K = SIM.capacity(c);
        arr.push([now, U.round(c.cells, 0), U.round(c.cells / Math.max(K, 1), 4), U.round(c.nutrition, 3), U.round(c.viability, 1), U.round(SIM.pH(c), 2)]);
        if (arr.length > MAX_POINTS) {
          var ds = [];
          for (var j = 0; j < arr.length; j += 2) ds.push(arr[j]);
          if (ds[ds.length - 1] !== arr[arr.length - 1]) ds.push(arr[arr.length - 1]);
          st.series[c.id] = ds;
        }
        changed = true;
      }
    }
    return changed;
  };

  ST.seriesOf = function (cultureId) {
    var st = S.state;
    var arr = (st.series && st.series[cultureId]) || [];
    if (!arr.length) {
      var c = M.culture(st, cultureId);
      if (c) {
        var K = SIM.capacity(c);
        arr = [[c.seededAt, c.countedCells || c.cells, (c.countedCells || c.cells) / Math.max(K, 1), 1, c.viability]];
      }
    }
    return arr;
  };

  /** 取某条曲线数据（用于画图） */
  ST.curve = function (cultureId, field) {
    var arr = ST.seriesOf(cultureId);
    return arr.map(function (p) {
      var v = field === 'cells' ? p[1] : field === 'confluence' ? p[2]
        : field === 'nutrition' ? p[3] : field === 'ph' ? (p[5] == null ? 7.3 : p[5]) : p[4];
      return { t: p[0], v: v };
    });
  };

  /* ══════════════ 实验室概览 ══════════════ */
  ST.labOverview = function () {
    var st = S.state;
    var ov = SIM.overview();
    var lv = M.level(st);
    var plasticCost = 0, mediumCost = 0;
    st.containers.forEach(function (ct) {
      var vt = CC.Data.vesselById(ct.typeId);
      plasticCost += vt.costUsd || 0;
    });
    st.media.forEach(function (b) {
      var md = CC.Registry.medium(b.mediumId);
      mediumCost += (md.costPerMl || 0.05) * b.volumeMl;
    });
    var incidents = st.incidents.length;
    var days = Math.max(1, (ov.now - st.createdAt) / 86400000);
    return {
      now: ov.now,
      totalCells: ov.totalCells,
      totalVolumeMl: ov.totalVolumeMl,
      aliveCultures: ov.cultures.length,
      vessels: st.containers.length,
      vials: st.vials.length,
      lines: st.lines.length,
      passages: st.counters.passages,
      thaws: st.counters.thaws,
      feeds: st.counters.feeds,
      freezes: st.counters.freezes,
      counts: st.counters.counts,
      discarded: st.counters.discarded,
      myco: st.counters.myco,
      incidents: incidents,
      incidentRate: st.counters.passages > 0 ? incidents / st.counters.passages * 100 : 0,
      level: lv,
      levelTitle: M.levelTitle(lv.level),
      plasticCost: plasticCost,
      mediumCost: mediumCost,
      days: days,
      cellsPerDay: ov.totalCells / days,
      danger: ov.dangerCount, warn: ov.warnCount,
      needPassage: ov.needPassage, needFeed: ov.needFeed, contaminated: ov.contaminated
    };
  };

  /* ══════════════ 按细胞系汇总 ══════════════ */
  ST.perLine = function () {
    var st = S.state, now = SIM.now();
    var ids = U.uniq(st.cultures.map(function (c) { return c.lineId; }).concat(st.vials.map(function (v) { return v.lineId; })));
    return ids.map(function (id) {
      var line = M.line(st, id);
      var cs = st.cultures.filter(function (c) { return c.alive && c.lineId === id; });
      var all = st.cultures.filter(function (c) { return c.lineId === id; });
      var vials = st.vials.filter(function (v) { return v.lineId === id; });
      var ms = cs.map(function (c) { return SIM.metrics(c, now); });
      var maxP = 0, maxPdl = 0;
      all.forEach(function (c) { if (c.passage > maxP) maxP = c.passage; if ((c.pdl || 0) > maxPdl) maxPdl = c.pdl || 0; });
      var lastPass = null;
      for (var i = st.events.length - 1; i >= 0; i--) {
        var e = st.events[i];
        if (e.type === 'passage' && e.data && e.data.lineId === id) { lastPass = e; break; }
      }
      return {
        line: line, id: id,
        cultures: cs, metrics: ms,
        aliveCount: cs.length,
        vesselCount: cs.length,
        vials: vials.length,
        totalCells: U.sum(ms, function (m) { return m.cells; }),
        avgConfluence: ms.length ? U.avg(ms, function (m) { return m.confluence; }) : 0,
        maxPassage: maxP, maxPdl: maxPdl,
        registered: line.registeredAt || null,
        lastPassageAt: lastPass ? lastPass.t : null,
        contamination: ms.filter(function (m) { return !!m.culture.contamination; }).length,
        mycoOverdue: ms.filter(function (m) {
          return m.alerts.some(function (a) { return a.key === 'myco' || a.key === 'myco-pos'; });
        }).length,
        warnCount: ms.filter(function (m) { return m.alertLevel === 'warn' || m.alertLevel === 'danger'; }).length
      };
    });
  };

  /* ══════════════ 待办清单（传代日工作表） ══════════════ */
  ST.todo = function () {
    var st = S.state, now = SIM.now();
    var items = [];
    M.aliveCultures(st).forEach(function (c) {
      var m = SIM.metrics(c, now);
      m.alerts.forEach(function (a) {
        items.push({
          cultureId: c.id, containerId: c.containerId, lineId: c.lineId,
          level: a.level, key: a.key, text: a.text, ico: a.ico,
          label: (m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : ''),
          lineName: m.line.name, lineColor: m.line.color,
          hoursTo85: m.hoursTo85, confluence: m.confluence
        });
      });
    });
    var rank = { danger: 0, warn: 1, info: 2 };
    items.sort(function (a, b) {
      if (rank[a.level] !== rank[b.level]) return rank[a.level] - rank[b.level];
      return (a.hoursTo85 || 999) - (b.hoursTo85 || 999);
    });
    return items;
  };

  /** 需要传代的培养物，按紧迫度排序 */
  ST.passageQueue = function () {
    var st = S.state, now = SIM.now();
    return U.sortBy(M.aliveCultures(st).map(function (c) { return SIM.metrics(c, now); })
      .filter(function (m) { return m.confluence >= 0.7; }),
      function (m) { return m.confluence; }, true);
  };

  /* ══════════════ 长满预测表 ══════════════ */
  ST.forecast = function () {
    var st = S.state, now = SIM.now();
    return U.sortBy(M.aliveCultures(st).map(function (c) { return SIM.metrics(c, now); })
      .filter(function (m) { return m.hoursTo85 > 0 && isFinite(m.hoursTo85); }),
      function (m) { return m.hoursTo85; });
  };

  /* ══════════════ 传代间隔趋势 ══════════════ */
  ST.passageIntervals = function (lineId) {
    var st = S.state;
    var evs = st.events.filter(function (e) {
      return e.type === 'passage' && (!lineId || (e.data && e.data.lineId === lineId));
    });
    var byLine = U.groupBy(evs, function (e) { return e.data && e.data.lineId; });
    var out = [];
    Object.keys(byLine).forEach(function (lid) {
      var arr = U.sortBy(byLine[lid], function (e) { return e.t; });
      var pts = [];
      for (var i = 1; i < arr.length; i++) pts.push({ t: arr[i].t, days: (arr[i].t - arr[i - 1].t) / 86400000, lineId: lid });
      if (pts.length) out = out.concat(pts);
    });
    return U.sortBy(out, function (p) { return p.t; });
  };

  /* ══════════════ 成本 ══════════════ */
  ST.costEstimate = function () {
    var st = S.state;
    var out = { rows: [], total: 0, perMillion: 0 };
    var mediums = {};
    st.media.forEach(function (b) {
      var md = CC.Registry.medium(b.mediumId);
      mediums[b.mediumId] = (mediums[b.mediumId] || 0) + (md.costPerMl || 0.05) * b.volumeMl;
    });
    Object.keys(mediums).forEach(function (k) {
      out.rows.push({ name: CC.Registry.medium(k).name, cost: mediums[k], kind: 'medium' });
      out.total += mediums[k];
    });
    var plastic = {};
    st.containers.forEach(function (ct) {
      var vt = CC.Data.vesselById(ct.typeId);
      plastic[ct.typeId] = (plastic[ct.typeId] || 0) + (vt.costUsd || 0);
    });
    Object.keys(plastic).forEach(function (k) {
      out.rows.push({ name: CC.Data.vesselById(k).name, cost: plastic[k], kind: 'plastic' });
      out.total += plastic[k];
    });
    var cells = U.sum(M.aliveCultures(st), function (c) { return c.cells; });
    out.cells = cells;
    out.perMillion = cells > 0 ? out.total / (cells / 1e6) : 0;
    out.rows.sort(function (a, b) { return b.cost - a.cost; });
    return out;
  };

  /* ══════════════ 器皿占用 ══════════════ */
  ST.occupancy = function () {
    var st = S.state;
    var byUnit = {};
    M.UNITS.forEach(function (u) {
      var caps = u.shelves * u.slots;
      var used = st.containers.filter(function (c) { return c.unitId === u.id; }).length;
      byUnit[u.id] = { unit: u, capacity: caps, used: used, pct: caps ? used / caps : 0, shelves: [] };
      for (var s = 1; s <= u.shelves; s++) {
        byUnit[u.id].shelves.push({
          shelf: s,
          containers: st.containers.filter(function (c) { return c.unitId === u.id && c.shelf === s; })
            .sort(function (a, b) { return a.slot - b.slot; })
        });
      }
    });
    return byUnit;
  };

  /* ══════════════ 谱系树布局 ══════════════ */
  /**
   * 从某条培养物出发，画出它以及所有后代的树
   * 返回 {nodes, edges, width, height}
   */
  ST.lineageTree = function (cultureId) {
    var st = S.state, now = SIM.now();
    var root = M.culture(st, cultureId);
    if (!root) return { nodes: [], edges: [], width: 0, height: 0 };
    root = M.rootOf(st, root);

    var NODE_W = 132, NODE_H = 46, GAP_X = 20, GAP_Y = 72, PAD = 16;

    /* 构建节点树（同一父节点的多个培养物合并为一个"批次"节点，避免 96 孔板爆掉） */
    function build(cu) {
      var kids = M.childrenOf(st, cu.id).filter(function (c) { return !!c.parentCultureId; });
      /* 按父培养物去重：同一 parentCultureId 的多个孔合并 */
      var groups = U.groupBy(kids, function (k) { return k.parentCultureId; });
      var childNodes = [];
      Object.keys(groups).forEach(function (pid) {
        var g = groups[pid];
        childNodes.push(groupNode(g));
      });
      return { cu: cu, children: childNodes };
    }
    function groupNode(group) {
      var first = group[0];
      var kids = M.childrenOf(st, first.id);
      var childNodes = [];
      if (kids.length) {
        var gg = U.groupBy(kids, function (k) { return k.parentCultureId; });
        Object.keys(gg).forEach(function (pid) { childNodes.push(groupNode(gg[pid])); });
      }
      return { group: group, children: childNodes };
    }

    var tree = build(root);
    var depthOf = [];
    function measure(node, depth) {
      node.depth = depth;
      depthOf[depth] = true;
      node.children.forEach(function (k) { measure(k, depth + 1); });
    }
    measure(tree, 0);
    var maxDepth = Math.max(0, Object.keys(depthOf).length - 1);

    /* 叶子排布 */
    var cursor = 0;
    function layout(node) {
      if (!node.children.length) {
        node.x = cursor * (NODE_W + GAP_X);
        cursor++;
      } else {
        node.children.forEach(layout);
        var first = node.children[0], last = node.children[node.children.length - 1];
        node.x = (first.x + last.x) / 2;
      }
      node.y = node.depth * (NODE_H + GAP_Y);
    }
    layout(tree);

    var nodes = [], edges = [];
    function emit(node) {
      var g = node.group || null;
      var cu = node.cu || (g && g[0]);
      var line = M.line(st, cu.lineId);
      var ct = M.container(st, cu.containerId);
      var isGroup = !!g && g.length > 1;
      var cells = g ? U.sum(g, function (x) { return x.cells; }) : cu.cells;
      var alive = g ? g.some(function (x) { return x.alive; }) : cu.alive;
      var conf = isGroup ? 0 : SIM.confluence(cu);
      nodes.push({
        id: isGroup ? 'g-' + g[0].id : cu.id,
        x: node.x + PAD, y: node.y + PAD,
        w: NODE_W, h: NODE_H,
        cultureId: cu.id,
        lineId: cu.lineId, lineName: line.name, color: line.color,
        label: ct ? (ct.label + (cu.wellId && !isGroup ? '·' + cu.wellId : '')) : '已移除',
        sub: isGroup ? (g.length + ' 份培养') : ('P' + cu.passage + ' · ' + U.fmtCells(cells)),
        cells: cells, alive: alive, confluence: conf,
        passage: cu.passage,
        aliveCount: isGroup ? g.filter(function (x) { return x.alive; }).length : (cu.alive ? 1 : 0),
        total: isGroup ? g.length : 1
      });
      node.children.forEach(function (k) {
        edges.push({ x1: node.x + NODE_W / 2 + PAD, y1: node.y + NODE_H + PAD, x2: k.x + NODE_W / 2 + PAD, y2: k.y + PAD, alive: k.group ? k.group.some(function (x) { return x.alive; }) : k.cu.alive });
        emit(k);
      });
    }
    emit(tree);

    var maxX = 0, maxY = 0;
    nodes.forEach(function (n) { maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h); });
    return { nodes: nodes, edges: edges, width: maxX + PAD, height: maxY + PAD, depth: maxDepth + 1 };
  };

  /* ══════════════ 事件筛选 ══════════════ */
  ST.EVENT_META = {
    system: { label: '系统', color: 'grey', ico: 'info' },
    thaw: { label: '复苏', color: 'blue', ico: 'thaw' },
    passage: { label: '传代', color: 'teal', ico: 'passage' },
    feed: { label: '换液', color: 'green', ico: 'media' },
    count: { label: '计数', color: 'purple', ico: 'count' },
    freeze: { label: '冻存', color: 'blue', ico: 'freeze' },
    discard: { label: '丢弃', color: 'grey', ico: 'trash' },
    observe: { label: '观察', color: 'yellow', ico: 'magnifier' },
    myco: { label: '支原体', color: 'orange', ico: 'bug' },
    move: { label: '移动', color: 'grey', ico: 'grid' },
    medium: { label: '培养基', color: 'orange', ico: 'beaker' },
    alert: { label: '警报', color: 'red', ico: 'warning' },
    contamination: { label: '污染', color: 'red', ico: 'bug' },
    death: { label: '死亡', color: 'red', ico: 'warning' }
  };

  ST.filterEvents = function (opts) {
    opts = opts || {};
    var st = S.state;
    var arr = st.events.slice().reverse();
    if (opts.type && opts.type !== 'all') arr = arr.filter(function (e) { return e.type === opts.type; });
    if (opts.q) {
      var q = String(opts.q).toLowerCase();
      arr = arr.filter(function (e) { return (e.text || '').toLowerCase().indexOf(q) >= 0; });
    }
    if (opts.limit) arr = arr.slice(0, opts.limit);
    return arr;
  };

  CC.Stats = ST;
})();
