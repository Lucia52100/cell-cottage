/* 细胞小屋 · 数据模型
   存档结构、工厂函数、位置系统、任务系统 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util;

  var M = {};

  M.VERSION = 3;
  M.SAVE_KEY = 'cell-cottage.save.v3';

  /* ══════════════ 实验室单元（培养箱 / 工作台） ══════════════ */
  M.UNITS = [
    { id: 'inc-a', name: '培养箱 A', kind: 'incubator', shelves: 4, slots: 8, temp: 37.0, co2: 5.0, humidity: 95 },
    { id: 'inc-b', name: '培养箱 B', kind: 'incubator', shelves: 3, slots: 6, temp: 37.0, co2: 5.0, humidity: 95 },
    { id: 'bench', name: '工作台', kind: 'bench', shelves: 1, slots: 10, temp: 22.0, co2: 0.4, humidity: 45 }
  ];
  M.unitById = function (id) {
    for (var i = 0; i < M.UNITS.length; i++) if (M.UNITS[i].id === id) return M.UNITS[i];
    return M.UNITS[2];
  };
  M.isIncubator = function (id) { return M.unitById(id).kind === 'incubator'; };

  /* ══════════════ 液氮罐 ══════════════ */
  M.TANKS = [{ id: 'ln2-a', name: '液氮罐 A', racks: 3, boxes: 4, rows: 8, cols: 10 }];
  M.tankById = function (id) { for (var i = 0; i < M.TANKS.length; i++) if (M.TANKS[i].id === id) return M.TANKS[i]; return M.TANKS[0]; };
  M.rackIds = function (t) { var a = [], i; for (i = 1; i <= t.racks; i++) a.push('R' + i); return a; };
  M.boxIds = function (t) { var a = [], i; for (i = 1; i <= t.boxes; i++) a.push('B' + i); return a; };
  M.posIds = function (t) {
    var a = [], r, c, L = 'ABCDEFGHIJKLMNOP';
    for (r = 0; r < t.rows; r++) for (c = 1; c <= t.cols; c++) a.push(L[r] + c);
    return a;
  };
  /** 找第一个空位（液氮罐） */
  M.findFreeVialSlot = function (state) {
    var t = M.TANKS[0], used = {};
    state.vials.forEach(function (v) { if (v.location) used[v.location.tank + '|' + v.location.rack + '|' + v.location.box + '|' + v.location.pos] = 1; });
    var racks = M.rackIds(t), boxes = M.boxIds(t), poss = M.posIds(t);
    for (var i = 0; i < racks.length; i++) for (var j = 0; j < boxes.length; j++) for (var k = 0; k < poss.length; k++) {
      var key = t.id + '|' + racks[i] + '|' + boxes[j] + '|' + poss[k];
      if (!used[key]) return { tank: t.id, rack: racks[i], box: boxes[j], pos: poss[k] };
    }
    return { tank: t.id, rack: 'R1', box: 'B1', pos: 'A1' };
  };

  /* ══════════════ 器皿位置 ══════════════ */
  M.slotKey = function (c) { return c.unitId + '|' + c.shelf + '|' + c.slot; };
  M.findFreeSlot = function (state, unitId, preferShelf) {
    var u = M.unitById(unitId), used = {};
    state.containers.forEach(function (c) { if (c.unitId === u.id) used[M.slotKey(c)] = 1; });
    var order = [];
    for (var s = 1; s <= u.shelves; s++) order.push(s);
    if (preferShelf && order.indexOf(preferShelf) > 0) { order.splice(order.indexOf(preferShelf), 1); order.unshift(preferShelf); }
    for (var i = 0; i < order.length; i++) for (var k = 0; k < u.slots; k++) {
      if (!used[u.id + '|' + order[i] + '|' + k]) return { unitId: u.id, shelf: order[i], slot: k };
    }
    return { unitId: u.id, shelf: 1, slot: 0 };
  };
  M.slotOccupied = function (state, unitId, shelf, slot, exceptId) {
    for (var i = 0; i < state.containers.length; i++) {
      var c = state.containers[i];
      if (c.id !== exceptId && c.unitId === unitId && c.shelf === shelf && c.slot === slot) return c;
    }
    return null;
  };

  /* ══════════════ 工厂 ══════════════ */
  M.newContainer = function (state, typeId, opts) {
    opts = opts || {};
    var vt = CC.Data.vesselById(typeId);
    var loc = opts.location || M.findFreeSlot(state, opts.unitId || 'inc-a');
    /* 编号用单调递增计数器，不用"当前数量" —— 否则删掉一个器皿后编号会重复 */
    if (!state.counters) state.counters = {};
    if (!state.counters.byType) state.counters.byType = {};
    var n = (state.counters.byType[typeId] || 0) + 1;
    state.counters.byType[typeId] = n;
    return {
      id: U.uid('ct'),
      typeId: typeId,
      kind: vt.kind,
      label: opts.label || (vt.short + ' #' + n),
      unitId: loc.unitId, shelf: loc.shelf, slot: loc.slot,
      createdAt: opts.createdAt || Date.now(),
      note: opts.note || ''
    };
  };

  M.newCulture = function (state, o) {
    return {
      id: U.uid('cu'),
      containerId: o.containerId,
      wellId: o.wellId || null,
      lineId: o.lineId,
      passage: o.passage == null ? 0 : o.passage,
      pdl: o.pdl == null ? 0 : o.pdl,
      cells: o.cells,
      volumeMl: o.volumeMl,
      mediumId: o.mediumId,
      seededAt: o.seededAt,
      lastFedAt: o.lastFedAt == null ? o.seededAt : o.lastFedAt,
      lastCountAt: o.seededAt,
      countedCells: o.cells,
      viability: o.viability == null ? 95 : o.viability,
      nutrition: 1,
      contamination: null,
      myco: { lastTestAt: o.mycoAt || null, result: 'untested' },
      parentCultureId: o.parentCultureId || null,
      parentLabel: o.parentLabel || null,
      splitRatio: o.splitRatio || null,
      splitDilution: o.splitDilution || null,
      origin: o.origin || 'thaw',
      operator: o.operator || '',
      notes: o.notes || '',
      locked: !!o.locked,        // true = 锁定为实测值，不模拟生长
      lastEditedAt: null,        // 上次手动修正的时间
      alive: true,
      discardedAt: null,
      discardReason: '',
      outOfIncubatorMs: 0,
      flags: {},
      seed: U.hashStr(o.containerId + '|' + (o.wellId || '') + '|' + o.lineId + '|' + (o.seededAt || 0))
    };
  };

  M.newVial = function (state, o) {
    return {
      id: U.uid('vl'),
      lineId: o.lineId,
      passage: o.passage,
      pdl: o.pdl || 0,
      cellsPerVial: o.cellsPerVial,
      volumeMl: o.volumeMl || 1,
      frozenAt: o.frozenAt || Date.now(),
      viability: o.viability == null ? 90 : o.viability,
      cryo: o.cryo || '10% DMSO + 90% FBS',
      location: o.location || M.findFreeVialSlot(state),
      sourceCultureId: o.sourceCultureId || null,
      note: o.note || ''
    };
  };

  /* ══════════════ 细胞系登记（图鉴） ══════════════ */
  /** 取细胞系记录：优先用户存档，其次内建预设，最后通用兜底 */
  M.line = function (state, id) {
    for (var i = 0; i < state.lines.length; i++) if (state.lines[i].id === id) return state.lines[i];
    var p = CC.Data.lineById(id);
    return p;
  };
  /** 首次使用某细胞系时登记进图鉴 */
  M.ensureLine = function (state, id, atMs) {
    for (var i = 0; i < state.lines.length; i++) if (state.lines[i].id === id) return state.lines[i];
    var p = CC.Data.lineById(id);
    var rec = U.clone(p);
    rec.registeredAt = atMs || Date.now();
    rec.pdl = 0;
    rec.notes = '';
    rec.custom = !!p.custom;
    if (p.parentLineId) rec.parentLineId = p.parentLineId;
    state.lines.push(rec);
    return rec;
  };
  /** 该细胞系在图鉴里是否有活培养物 */
  M.liveCulturesOfLine = function (state, lineId) {
    return state.cultures.filter(function (c) { return c.alive && c.lineId === lineId; });
  };
  M.vialsOfLine = function (state, lineId) {
    return state.vials.filter(function (v) { return v.lineId === lineId; });
  };

  /* ══════════════ 查询 ══════════════ */
  M.container = function (state, id) { for (var i = 0; i < state.containers.length; i++) if (state.containers[i].id === id) return state.containers[i]; return null; };
  M.culture = function (state, id) { for (var i = 0; i < state.cultures.length; i++) if (state.cultures[i].id === id) return state.cultures[i]; return null; };
  M.vial = function (state, id) { for (var i = 0; i < state.vials.length; i++) if (state.vials[i].id === id) return state.vials[i]; return null; };
  M.aliveCultures = function (state) { return state.cultures.filter(function (c) { return c.alive; }); };
  M.culturesIn = function (state, containerId) { return state.cultures.filter(function (c) { return c.alive && c.containerId === containerId; }); };
  M.cultureAt = function (state, containerId, wellId) {
    for (var i = 0; i < state.cultures.length; i++) {
      var c = state.cultures[i];
      if (c.alive && c.containerId === containerId && (c.wellId || null) === (wellId || null)) return c;
    }
    return null;
  };
  M.childrenOf = function (state, cultureId) {
    return state.cultures.filter(function (c) { return c.parentCultureId === cultureId; });
  };
  M.rootOf = function (state, culture) {
    var seen = {}, cur = culture, guard = 0;
    while (cur && cur.parentCultureId && !seen[cur.id] && guard++ < 200) {
      seen[cur.id] = 1;
      var p = M.culture(state, cur.parentCultureId);
      if (!p) break;
      cur = p;
    }
    return cur;
  };
  M.descendantsOf = function (state, cultureId) {
    var out = [], queue = [cultureId], guard = 0;
    while (queue.length && guard++ < 3000) {
      var id = queue.shift();
      state.cultures.forEach(function (c) { if (c.parentCultureId === id) { out.push(c); queue.push(c.id); } });
    }
    return out;
  };

  /** 培养物所在器皿 + 器皿类型 + 面积 */
  M.areaOf = function (state, culture) {
    var ct = M.container(state, culture.containerId);
    if (!ct) return 0;
    var vt = CC.Data.vesselById(ct.typeId);
    return vt.areaCm2;
  };
  M.vesselTypeOf = function (state, culture) {
    var ct = M.container(state, culture.containerId);
    return ct ? CC.Data.vesselById(ct.typeId) : CC.Data.vesselById('flask-t25');
  };
  /** 一个器皿上所有培养物合计面积 */
  M.containerUsedArea = function (state, containerId) {
    var cs = M.culturesIn(state, containerId), ct = M.container(state, containerId);
    if (!ct) return 0;
    var vt = CC.Data.vesselById(ct.typeId);
    return cs.length * vt.areaCm2;
  };

  /* ══════════════ 任务（新手引导） ══════════════ */
  M.QUESTS = [
    { id: 'thaw', title: '复苏第一管细胞', desc: '从液氮罐取一管细胞，铺到培养瓶里', ico: 'thaw', xp: 10 },
    { id: 'observe', title: '观察一次细胞', desc: '点开一个器皿，看看它的详细状态', ico: 'magnifier', xp: 5 },
    { id: 'feed', title: '做一次换液', desc: '细胞饿了要给它们换新鲜培养基', ico: 'media', xp: 10 },
    { id: 'count', title: '做一次细胞计数', desc: '用血球计数板数一数有多少细胞', ico: 'count', xp: 10 },
    { id: 'passage', title: '完成第一次传代', desc: '把长满的细胞分到新的器皿里', ico: 'passage', xp: 20 },
    { id: 'plate', title: '传到多孔板', desc: '用传代向导把细胞分到一块多孔板的指定孔位', ico: 'plate', xp: 15 },
    { id: 'freeze', title: '冻存一管细胞', desc: '把多余的细胞存进液氮罐，以备将来', ico: 'freeze', xp: 20 },
    { id: 'myco', title: '做一次支原体检测', desc: '支原体肉眼看不见，必须定期检测', ico: 'bug', xp: 15 },
    { id: 'stats', title: '打开统计面板', desc: '看看你的培养历史和曲线', ico: 'stats', xp: 5 }
  ];
  M.questDone = function (state, id) { return !!state.quests[id]; };
  M.completeQuest = function (state, id) {
    if (state.quests[id]) return false;
    var q = null;
    M.QUESTS.forEach(function (x) { if (x.id === id) q = x; });
    state.quests[id] = { at: CC.Sim ? CC.Sim.now() : Date.now() };
    state.xp = (state.xp || 0) + (q ? q.xp : 5);
    return true;
  };
  M.level = function (state) {
    var xp = state.xp || 0;
    var lv = 1, need = 30;
    while (xp >= need) { xp -= need; lv++; need = 30 + (lv - 1) * 25; }
    return { level: lv, xp: xp, need: need, total: state.xp || 0 };
  };
  M.levelTitle = function (lv) {
    var t = ['实习生', '培养助理', '细胞护理员', '传代熟练工', '培养室主管', '细胞驯养师', '培养箱大管家', '细胞小屋主人', '传代宗师', '细胞之神'];
    return t[Math.min(lv - 1, t.length - 1)];
  };

  /* ══════════════ 初始存档 ══════════════ */
  M.defaultSettings = function () {
    return {
      theme: 'day',
      speed: 1,                  // 默认 1×，与现实时间同步
      paused: false,
      contamination: 'off',      // 污染模拟：off / low / realistic / high（管理真实培养时保持 off）
      simulateGrowth: true,      // 是否模拟生长；关掉就是纯记录模式
      mycoplasmaIntervalDays: 56,
      passageCapDefault: 30,
      thawCountsAsPassage: false,
      operator: '',
      labName: '我的细胞小屋',
      autoBackup: true,
      mediumChangeDays: 3
    };
  };

  M.blankState = function () {
    var now = Date.now();
    var st = {
      version: M.VERSION,
      seed: Math.floor(Math.random() * 1e9),
      createdAt: now,
      rngState: 2463534242,
      settings: M.defaultSettings(),
      clock: { epochSimMs: now, epochRealMs: now, speed: 1, paused: false },
      lastTick: now,
      lines: [],
      customMedia: [],
      media: [],
      containers: [],
      cultures: [],
      vials: [],
      events: [],
      incidents: [],
      quests: {},
      xp: 0,
      counters: { passages: 0, thaws: 0, feeds: 0, freezes: 0, counts: 0, discarded: 0, myco: 0 }
    };

    /* 起始培养基 */
    ['emem', 'dmem-hg', 'rpmi1640'].forEach(function (mid, i) {
      st.media.push({
        id: U.uid('md'), mediumId: mid, lot: 'L' + (2400 + i * 7),
        preparedAt: now - i * 86400000, volumeMl: 500, expiresDays: 28, note: ''
      });
    });

    /* 起始冻存管：三种不同生长方式的细胞，让用户第一眼看到差异 */
    var starters = [
      { lineId: 'hela', passage: 5, pdl: 12.4, cellsPerVial: 2.0e6, n: 2 },
      { lineId: 'a549', passage: 8, pdl: 18.1, cellsPerVial: 1.5e6, n: 1 },
      { lineId: 'jurkat', passage: 14, pdl: 26.0, cellsPerVial: 3.0e6, n: 1 }
    ];
    starters.forEach(function (s) {
      for (var i = 0; i < s.n; i++) {
        st.vials.push(M.newVial(st, {
          lineId: s.lineId, passage: s.passage, pdl: s.pdl,
          cellsPerVial: s.cellsPerVial, volumeMl: 1,
          frozenAt: now - (7 + i * 3) * 86400000, viability: 88 + i * 3,
          note: i === 0 ? '主工作库' : ''
        }));
      }
    });

    return st;
  };

  /** 存档迁移 */
  M.migrate = function (st) {
    if (!st || typeof st !== 'object') return M.blankState();
    if (!st.version) st.version = 1;
    // v1 -> v2: 引入 quests / xp
    if (!st.quests) st.quests = {};
    if (st.xp == null) st.xp = 0;
    if (!st.incidents) st.incidents = [];
    if (!st.customMedia) st.customMedia = [];
    if (!st.rngState) st.rngState = ((st.seed || 1) >>> 0) || 2463534242;
    if (!st.counters) st.counters = { passages: 0, thaws: 0, feeds: 0, freezes: 0, counts: 0, discarded: 0, myco: 0 };
    /* 旧存档没有 byType 计数器：从已有器皿的编号里推出一个安全起点，避免编号撞车 */
    if (!st.counters.byType) {
      st.counters.byType = {};
      (st.containers || []).forEach(function (c) {
        var m = /#(\d+)\s*$/.exec(c.label || '');
        var n = m ? parseInt(m[1], 10) : 0;
        if (!st.counters.byType[c.typeId] || st.counters.byType[c.typeId] < n) st.counters.byType[c.typeId] = n;
      });
    }
    // v2 -> v3: 培养物增加 outOfIncubatorMs / seed
    (st.cultures || []).forEach(function (c) {
      if (c.outOfIncubatorMs == null) c.outOfIncubatorMs = 0;
      if (c.nutrition == null) c.nutrition = 1;
      if (c.locked == null) c.locked = false;
      if (c.flags == null) c.flags = {};
      if (c.seed == null) c.seed = U.hashStr(c.containerId + '|' + (c.wellId || '') + '|' + c.lineId);
      if (c.myco == null) c.myco = { lastTestAt: null, result: 'untested' };
    });
    var d = M.defaultSettings();
    for (var k in d) if (st.settings[k] === undefined) st.settings[k] = d[k];
    st.version = M.VERSION;
    return st;
  };

  /* ═══════════════════════════════════════════════════════════
     自定义细胞系与分支
     一个"细胞系"可以是从内建目录里选的，也可以完全自己建；
     自己建的还能挂在某个母系下面成为分支（比如 iPSC → T-iPSC / M6-iPSC）。
     ═══════════════════════════════════════════════════════════ */

  /** 新建一个细胞系（或分支）并登记进图鉴。def 里没给的字段用兜底值补全。 */
  M.createLine = function (state, def) {
    def = def || {};
    var base = CC.Data.makeCustomLine
      ? CC.Data.makeCustomLine({ name: def.name || '自定义细胞系' })
      : null;
    if (!base) base = U.clone(CC.Data.lineById('hela'));
    var rec = U.clone(base);
    for (var k in def) if (def[k] !== undefined && def[k] !== null) rec[k] = def[k];
    rec.id = def.id || base.id;
    rec.name = String(def.name || base.name || '自定义细胞系').slice(0, 40);
    rec.custom = true;
    rec.registeredAt = CC.Sim ? CC.Sim.now() : Date.now();
    rec.pdl = def.pdl || 0;
    rec.notes = def.notes || '';
    rec.parentLineId = def.parentLineId || null;
    /* 保证数值字段合法，别让一个手滑的输入把整个模拟带崩 */
    rec.doublingTimeH = U.clamp(Number(rec.doublingTimeH) || 24, 4, 400);
    rec.rhoMax = rec.growthMode === 'suspension' ? null : U.clamp(Number(rec.rhoMax) || 1e5, 1e3, 1e6);
    rec.seedDensity = U.clamp(Number(rec.seedDensity) || (rec.growthMode === 'suspension' ? 2e5 : 1.5e4), 100, 5e6);
    rec.splitMin = U.clamp(Math.round(Number(rec.splitMin) || 2), 1, 100);
    rec.splitMax = U.clamp(Math.round(Number(rec.splitMax) || 10), rec.splitMin + 1, 200);
    rec.maxPassage = U.clamp(Math.round(Number(rec.maxPassage) || 30), 1, 500);
    rec.bsl = Number(rec.bsl) === 2 ? 2 : 1;
    rec.serumPct = U.clamp(Number(rec.serumPct) || 0, 0, 50);
    rec.mediumChangePerWeek = U.clamp(Math.round(Number(rec.mediumChangePerWeek) || 3), 1, 14);
    rec.cryoDensity = Number(rec.cryoDensity) || 2e6;
    rec.thawViability = U.clamp(Number(rec.thawViability) || 80, 5, 99);
    if (state.lines.some(function (l) { return l.id === rec.id; })) {
      rec.id = rec.id + '-' + Math.floor(Math.random() * 9000 + 1000);
    }
    state.lines.push(rec);
    return rec;
  };

  M.updateLine = function (state, id, def) {
    var rec = null;
    for (var i = 0; i < state.lines.length; i++) if (state.lines[i].id === id) rec = state.lines[i];
    if (!rec) return null;
    for (var k in def) if (def[k] !== undefined) rec[k] = def[k];
    return rec;
  };

  /** 删掉一个自己建的细胞系（有培养物或冻存管在用时拒绝） */
  M.deleteLine = function (state, id) {
    var live = state.cultures.filter(function (c) { return c.lineId === id && c.alive; }).length;
    var vials = state.vials.filter(function (v) { return v.lineId === id; }).length;
    if (live || vials) {
      return { ok: false, error: '还有 ' + live + ' 份培养物 / ' + vials + ' 支冻存管在用这个细胞系，先把它们处理掉' };
    }
    var kids = state.lines.filter(function (l) { return l.parentLineId === id; });
    if (kids.length) {
      return { ok: false, error: '它下面还有 ' + kids.length + ' 个分支，先删分支' };
    }
    state.lines = state.lines.filter(function (l) { return l.id !== id; });
    return { ok: true };
  };

  /** 某个细胞系是不是自己建的（内建目录里的不能删） */
  M.isCustomLine = function (state, id) {
    return state.lines.some(function (l) { return l.id === id && l.custom; });
  };
  /** 分支数量 */
  M.branchCount = function (state, id) {
    return state.lines.filter(function (l) { return l.parentLineId === id; }).length;
  };
  CC.Model = M;
})();
