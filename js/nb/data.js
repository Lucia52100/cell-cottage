/* 细胞小屋 · 手账版 — 领域逻辑
   不做生长预测：只根据「上次做了什么 + 用户设定的间隔」提醒。 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var S = NB.Store;
  var Data = {};

  var DAY = U.DAY;
  var CD = window.CC.Data;

  /* ── 操作类型 ── */
  var OPS = {
    observe:  { label: '观察',     icon: 'magnifier', color: '#2F8F83', verb: '观察了', group: 'routine', fields: ['confluence'] },
    feed:     { label: '换液',     icon: 'drop',      color: '#4A7FA5', verb: '给', group: 'routine', fields: ['medium'] },
    passage:  { label: '传代',     icon: 'spinner',   color: '#D99A2B', verb: '传代了', group: 'routine', fields: ['passage'] },
    count:    { label: '计数',     icon: 'count',     color: '#7C6BB0', verb: '计数了', group: 'routine', fields: ['count'] },
    treat:    { label: '加药 / 处理', icon: 'syringe', color: '#E0715B', verb: '处理了', group: 'assay', fields: ['treat'] },
    transfect:{ label: '转染',     icon: 'dna',       color: '#7C6BB0', verb: '转染了', group: 'assay', fields: ['treat'] },
    stain:    { label: '染色 / 成像', icon: 'dish',   color: '#C26A9E', verb: '染色成像了', group: 'assay', fields: [] },
    harvest:  { label: '收样',     icon: 'flask',     color: '#8A6A4F', verb: '收了', group: 'assay', fields: [] },
    myco:     { label: '支原体检测', icon: 'bug',      color: '#C25B4A', verb: '检测了', group: 'assay', fields: ['myco'] },
    thaw:     { label: '复苏',     icon: 'thaw',      color: '#5B9E6A', verb: '复苏了', group: 'stock', fields: ['thaw'] },
    freeze:   { label: '冻存',     icon: 'freeze',    color: '#5B86B5', verb: '冻存了', group: 'stock', fields: ['freeze'] },
    note:     { label: '随手记',   icon: 'book',      color: '#6B6156', verb: '记下', group: 'other', fields: [] },
    discard:  { label: '结束培养', icon: 'x',         color: '#8A7F70', verb: '结束了', group: 'other', fields: [] },
    check:    { label: '提醒打卡', icon: 'check',     color: '#5B9E6A', verb: '完成提醒', group: 'other', fields: [] }
  };
  var OP_ORDER = ['observe', 'feed', 'passage', 'count', 'treat', 'transfect', 'stain', 'harvest', 'myco', 'thaw', 'freeze', 'note', 'discard'];
  var OP_GROUPS = [
    { id: 'routine', name: '日常' },
    { id: 'assay', name: '实验 / 处理' },
    { id: 'stock', name: '冻存 / 复苏' },
    { id: 'other', name: '其它' }
  ];

  Data.OPS = OPS;
  Data.OP_ORDER = OP_ORDER;
  Data.OP_GROUPS = OP_GROUPS;
  Data.op = function (type) { return OPS[type] || OPS.note; };
  Data.opLabel = function (type) { return Data.op(type).label; };

  /* ── 细胞系 ── */
  Data.lines = function () {
    var out = [];
    var seen = {};
    var ids = (CD && CD.LINE_LIST) || Object.keys((CD && CD.LINES) || {});
    ids.forEach(function (id) {
      var l = CD.LINES[id];
      if (!l || seen[id]) return;
      seen[id] = 1;
      out.push(Object.assign({}, l, { builtin: true }));
    });
    S.state.lines.forEach(function (l) {
      if (!l || seen[l.id]) return;
      seen[l.id] = 1;
      out.push(Object.assign({}, l, { builtin: false }));
    });
    return out;
  };
  Data.line = function (id) {
    if (!id) return null;
    var custom = S.state.lines.filter(function (l) { return l.id === id; })[0];
    if (custom) return Object.assign({}, custom, { builtin: false });
    if (CD && CD.LINES && CD.LINES[id]) return Object.assign({}, CD.LINES[id], { builtin: true });
    return null;
  };
  Data.lineName = function (id) {
    var l = Data.line(id);
    return l ? l.name : (id || '未指定细胞');
  };
  Data.lineGroups = function () {
    var all = Data.lines();
    var byId = {};
    all.forEach(function (l) { byId[l.id] = l; });
    var groups = [];
    var used = {};
    ((CD && CD.LINE_GROUPS) || []).forEach(function (g) {
      var ids = (g.ids || []).filter(function (id) { return byId[id] && !used[id]; });
      if (!ids.length) return;
      ids.forEach(function (id) { used[id] = 1; });
      groups.push({ id: g.id, name: g.name, lines: ids.map(function (id) { return byId[id]; }) });
    });
    var custom = all.filter(function (l) { return !l.builtin; });
    if (custom.length) groups.push({ id: 'custom', name: '我添加的', lines: custom });
    var rest = all.filter(function (l) { return !used[l.id] && l.builtin; });
    if (rest.length) groups.push({ id: 'more', name: '更多', lines: rest });
    return groups;
  };
  Data.recentLines = function (n) {
    var seen = {}, out = [];
    S.state.cultures.slice().sort(function (a, b) { return b.seededAt - a.seededAt; }).forEach(function (c) {
      if (!c.lineId || seen[c.lineId]) return;
      seen[c.lineId] = 1;
      var l = Data.line(c.lineId);
      if (l) out.push(l);
    });
    return out.slice(0, n || 6);
  };

  /* ── 器皿 / 培养基 ── */
  Data.vessels = function () {
    var out = [];
    Object.keys(CD.VESSELS).forEach(function (id) { out.push(CD.VESSELS[id]); });
    return out;
  };
  Data.vessel = function (id) {
    if (CD && CD.vesselById) {
      var v = CD.vesselById(id);
      if (v) return v;
    }
    return { id: id || 'flask-t25', name: 'T-25 培养瓶', short: 'T-25', areaCm2: 25, totalAreaCm2: 25, wellCount: 1, volumeMl: 5, volumePerWellMl: 5, growthMode: 'adherent' };
  };
  Data.media = function () {
    var out = [];
    Object.keys(CD.MEDIA).forEach(function (id) { out.push(CD.MEDIA[id]); });
    return out;
  };
  Data.medium = function (id) { return (CD.MEDIA && CD.MEDIA[id]) || null; };
  Data.mediumName = function (id) { var m = Data.medium(id); return m ? m.short : (id || '培养基'); };
  Data.vesselName = function (id) { var v = Data.vessel(id); return v ? (v.short || v.name) : (id || '培养器皿'); };
  Data.mediaBatches = function (mediumId) {
    return S.state.mediaBatches.filter(function (m) { return !mediumId || m.mediumId === mediumId; })
      .sort(function (a, b) { return b.preparedAt - a.preparedAt; });
  };

  /* ── 项目 ── */
  Data.projects = function (includeArchived) {
    return S.state.projects.filter(function (p) { return includeArchived || !p.archived; });
  };
  Data.project = function (id) {
    return S.state.projects.filter(function (p) { return p.id === id; })[0] || null;
  };
  Data.projectName = function (id) { var p = Data.project(id); return p ? p.name : ''; };

  /* ── 培养物 ── */
  Data.culture = function (id) {
    for (var i = 0; i < S.state.cultures.length; i++) if (S.state.cultures[i].id === id) return S.state.cultures[i];
    return null;
  };
  Data.activeCultures = function () {
    return S.state.cultures.filter(function (c) { return c.status === 'active'; });
  };
  Data.vial = function (id) {
    for (var i = 0; i < S.state.vials.length; i++) if (S.state.vials[i].id === id) return S.state.vials[i];
    return null;
  };
  Data.availableVials = function (lineId) {
    return S.state.vials.filter(function (v) {
      return !v.usedUp && v.count > 0 && (!lineId || v.lineId === lineId);
    }).sort(function (a, b) { return (b.frozenAt || 0) - (a.frozenAt || 0); });
  };
  Data.nextLabel = function (lineId, vesselId, wells) {
    var line = Data.line(lineId);
    var vessel = Data.vessel(vesselId);
    var base = (line ? line.name : '细胞') + ' · ' + vessel.short;
    if (wells && wells.length) base += ' · ' + wells.join('/');
    var n = 0;
    S.state.cultures.forEach(function (c) { if (c.status === 'active' && c.label.indexOf(base) === 0) n++; });
    return n ? base + ' #' + (n + 1) : base + ' #1';
  };
  Data.defaultSchedule = function (line) {
    line = line || {};
    return {
      feedDays: U.clamp(Math.round(7 / (line.mediumChangePerWeek || 3)), 1, 14),
      observeDays: 1,
      passageCheckDays: U.clamp(Math.round((line.doublingTimeH || 24) * 3 / 24), 2, 14)
    };
  };
  Data.newCulture = function (opts) {
    opts = opts || {};
    var line = Data.line(opts.lineId) || Data.line('hela');
    var vessel = Data.vessel(opts.vesselId || S.state.settings.defaultVessel);
    var seededAt = opts.seededAt == null ? Date.now() : Number(opts.seededAt);
    var wells = Array.isArray(opts.wells) ? opts.wells.map(String) : [];
    var sch = Object.assign(Data.defaultSchedule(line), opts.schedule || {});
    var vol = opts.volumeMl == null
      ? (vessel.wellCount > 1 ? Number(vessel.volumePerWellMl || vessel.volumeMl || 2) * Math.max(1, wells.length) : Number(vessel.volumeMl || 5))
      : Number(opts.volumeMl);
    var rec = {
      id: opts.id || U.uid('cul'),
      label: opts.label || Data.nextLabel(line.id, vessel.id, wells),
      lineId: line.id,
      projectId: opts.projectId || '',
      vesselId: vessel.id,
      vesselCount: Math.max(1, Number(opts.vesselCount || 1)),
      wells: wells,
      passage: Math.max(0, Number(opts.passage == null ? 1 : opts.passage)),
      seededAt: seededAt,
      lastFedAt: opts.lastFedAt == null ? seededAt : Number(opts.lastFedAt),
      lastObservedAt: opts.lastObservedAt == null ? 0 : Number(opts.lastObservedAt),
      lastConfluenceAt: opts.lastConfluenceAt == null ? (opts.confluence == null ? 0 : Number(opts.lastObservedAt || seededAt)) : Number(opts.lastConfluenceAt),
      lastPassageAt: opts.lastPassageAt == null ? seededAt : Number(opts.lastPassageAt),
      lastCountAt: opts.lastCountAt == null ? 0 : Number(opts.lastCountAt),
      lastTreatedAt: 0,
      mediumId: opts.mediumId || line.mediumId || 'dmem-hg',
      mediumBatch: opts.mediumBatch || '',
      volumeMl: vol,
      confluence: opts.confluence == null ? null : U.clamp(Number(opts.confluence), 0, 100),
      cellCount: opts.cellCount == null ? null : Number(opts.cellCount),
      viability: opts.viability == null ? null : Number(opts.viability),
      density: opts.density == null ? null : Number(opts.density),
      densityPerMl: !!opts.densityPerMl,
      status: opts.status || 'active',
      endedAt: opts.endedAt || null,
      endReason: opts.endReason || '',
      schedule: {
        feedDays: Math.max(1, Number(sch.feedDays) || 3),
        observeDays: Math.max(0, Number(sch.observeDays == null ? 1 : sch.observeDays)),
        passageCheckDays: Math.max(1, Number(sch.passageCheckDays) || 5)
      },
      snoozed: {},
      myco: opts.myco || '',
      note: opts.note || '',
      source: opts.source || '',
      serumLot: opts.serumLot || '',
      mycoDate: opts.mycoDate || 0,
      mycoResult: opts.mycoResult || '',
      dataPath: opts.dataPath || '',
      deviation: opts.deviation || '',
      tags: opts.tags || [],
      parentCultureId: opts.parentCultureId || '',
      location: opts.location || '',
      demo: !!opts.demo,
      createdAt: opts.createdAt || Date.now()
    };
    return rec;
  };
  Data.createCulture = function (opts) {
    var rec = Data.newCulture(opts);
    S.state.cultures.push(rec);
    return rec;
  };
  Data.endCulture = function (id, reason, at) {
    var c = Data.culture(id);
    if (!c) return false;
    c.status = 'ended';
    c.endedAt = at || Date.now();
    c.endReason = reason || '手动结束';
    return true;
  };
  Data.statusText = function (c) {
    if (c.status === 'ended') return '已结束';
    if (c.status === 'contaminated') return '污染';
    if (c.status === 'frozen') return '已冻存';
    return '在养';
  };
  Data.scheduleText = function (c) {
    return '换液每 ' + c.schedule.feedDays + ' 天 · 观察每 ' + (c.schedule.observeDays || 0) + ' 天 · 传代检查每 ' + c.schedule.passageCheckDays + ' 天';
  };

  /* ── 记录 ── */
  Data.entries = function () { return S.state.entries; };
  Data.entry = function (id) { return S.state.entries.filter(function (e) { return e.id === id; })[0] || null; };
  Data.entriesOf = function (cultureId) {
    return S.state.entries.filter(function (e) { return e.cultureId === cultureId; }).sort(function (a, b) { return b.at - a.at; });
  };
  Data.entriesOn = function (key) {
    return S.state.entries.filter(function (e) { return U.dateKey(e.at) === key; }).sort(function (a, b) { return a.at - b.at; });
  };
  Data.entriesBetween = function (from, to) {
    return S.state.entries.filter(function (e) { return e.at >= from && e.at <= to; }).sort(function (a, b) { return b.at - a.at; });
  };

  Data._createEntry = function (draft) {
    var at = draft.at == null ? Date.now() : Number(draft.at);
    if (!isFinite(at)) at = Date.now();
    var c = draft.cultureId ? Data.culture(draft.cultureId) : null;
    var e = {
      id: draft.id || U.uid('ev'),
      at: at,
      type: draft.type || 'note',
      cultureId: c ? c.id : (draft.cultureId || ''),
      lineId: c ? c.lineId : (draft.lineId || ''),
      projectId: c ? c.projectId : (draft.projectId || ''),
      title: draft.title || '',
      note: draft.note || '',
      data: U.clone(draft.data || {}),
      fromReminder: draft.fromReminder || '',
      demo: !!draft.demo,
      createdAt: Date.now()
    };
    S.state.entries.push(e);
    S.state.entries.sort(function (a, b) { return a.at - b.at; });
    return e;
  };

  Data.addEntry = function (draft, opts) {
    opts = opts || {};
    var e = Data._createEntry(draft);
    Data.apply(e, opts);
    if (!opts.silent) S.save();
    return e;
  };

  Data.apply = function (e, opts) {
    opts = opts || {};
    var c = e.cultureId ? Data.culture(e.cultureId) : null;
    var at = e.at;
    var d = e.data || {};
    if (e.type === 'thaw') {
      var line = Data.line(d.lineId || e.lineId);
      if (d.createCulture !== false) {
        var nc = Data.createCulture({
          lineId: (line && line.id) || e.lineId || 'hela',
          projectId: e.projectId || d.projectId,
          vesselId: d.vesselId || 'flask-t25',
          passage: d.passage || 1,
          seededAt: at,
          mediumId: d.mediumId || (line && line.mediumId),
          volumeMl: d.volumeMl,
          note: d.note || '',
          demo: e.demo
        });
        e.cultureId = nc.id;
        e.lineId = nc.lineId;
        e.projectId = nc.projectId;
        c = nc;
      }
      if (d.vialId) {
        var vial = Data.vial(d.vialId);
        if (vial && vial.count > 0) {
          vial.count -= 1;
          vial.lastUsedAt = at;
          if (vial.count <= 0) vial.usedUp = true;
          e.data.vialId = vial.id;
          e.data.vialLocation = vial.location || '';
        }
      }
      e.data.cultureId = e.cultureId;
    }
    if (!c) return;
    if (e.type === 'feed') {
      c.lastFedAt = at;
      if (d.mediumId) c.mediumId = d.mediumId;
      if (d.mediumBatch) c.mediumBatch = d.mediumBatch;
      if (d.volumeMl != null && isFinite(Number(d.volumeMl))) c.volumeMl = Number(d.volumeMl);
      c.snoozed.feed = 0;
      if (d.confluence != null) {
        c.confluence = U.clamp(Number(d.confluence), 0, 100);
        c.lastObservedAt = at;
        c.lastConfluenceAt = at;
      }
    } else if (e.type === 'observe') {
      c.lastObservedAt = at;
      if (d.confluence != null) {
        c.confluence = U.clamp(Number(d.confluence), 0, 100);
        c.lastConfluenceAt = at;
      }
      c.snoozed.observe = 0;
      if (d.morphology) c.morphologyNote = d.morphology;
    } else if (e.type === 'passage') {
      c.lastPassageAt = at;
      c.lastFedAt = at;
      c.confluence = null;
      c.lastConfluenceAt = 0;
      c.snoozed.passage = 0;
      c.snoozed.feed = 0;
      c.snoozed.observe = 0;
      c.snoozed.conf = 0;
      var kids = [];
      var n = Math.max(1, Number(d.vessels || 1));
      for (var i = 0; i < n; i++) {
        var kid = Data.createCulture({
          lineId: c.lineId,
          projectId: c.projectId,
          vesselId: d.vesselId || c.vesselId,
          passage: c.passage + 1,
          seededAt: at,
          mediumId: d.mediumId || c.mediumId,
          volumeMl: d.volumeMl,
          wells: d.wells || [],
          parentCultureId: c.id,
          demo: e.demo
        });
        if (n > 1) kid.label = kid.label.replace(/ #\d+$/, '') + ' #' + (i + 1);
        kids.push(kid.id);
      }
      e.data.childIds = kids;
      if (d.keepParent === false) {
        c.status = 'ended';
        c.endedAt = at;
        c.endReason = '传代';
      }
    } else if (e.type === 'count') {
      c.lastCountAt = at;
      c.lastObservedAt = at;
      if (d.cellCount != null) c.cellCount = Number(d.cellCount);
      if (d.viability != null) c.viability = Number(d.viability);
      if (d.density != null) { c.density = Number(d.density); c.densityPerMl = !!d.perMl; }
      if (d.confluence != null) c.confluence = U.clamp(Number(d.confluence), 0, 100);
    } else if (e.type === 'freeze') {
      var vn = Math.max(1, Number(d.vials || 1));
      var loc = d.location || '';
      for (var j = 0; j < vn; j++) {
        S.state.vials.push({
          id: U.uid('vial'),
          lineId: c.lineId,
          passage: c.passage,
          count: 1,
          cellsPerVial: Number(d.cellsPerVial || 0) || null,
          location: loc,
          frozenAt: at,
          medium: d.cryo || '90% FBS + 10% DMSO',
          note: d.note || '',
          cultureId: c.id,
          demo: e.demo
        });
      }
      e.data.vialCount = vn;
      if (d.endCulture) {
        c.status = 'frozen';
        c.endedAt = at;
        c.endReason = '冻存';
      }
    } else if (e.type === 'myco') {
      c.myco = d.result || '';
      c.mycoResult = d.result || '';
      c.mycoDate = at;
      c.lastMycoAt = at;
      if (d.result === '阳性') {
        c.snoozed = c.snoozed || {};
        var hold = U.endOfDay(U.addDays(at, 7));
        c.snoozed.feed = hold;
        c.snoozed.observe = hold;
        c.snoozed.passage = hold;
      }
    } else if (e.type === 'discard') {
      c.status = 'ended';
      c.endedAt = at;
      c.endReason = d.reason || '结束培养';
    } else if (e.type === 'treat' || e.type === 'transfect') {
      c.lastTreatedAt = at;
    }
  };

  Data.deleteEntry = function (id) {
    var idx = -1;
    S.state.entries.forEach(function (e, i) { if (e.id === id) idx = i; });
    if (idx < 0) return false;
    S.state.entries.splice(idx, 1);
    S.save();
    return true;
  };

  /* ── 提醒 ── */
  Data._dueDate = function (base, days) {
    return U.startOfDay(U.addDays(base || Date.now(), Math.max(0, days)));
  };
  Data._status = function (dueDay, now) {
    var today = U.startOfDay(now);
    if (dueDay < today) return { status: 'overdue', overdueDays: Math.round((today - dueDay) / DAY) };
    if (dueDay === today) return { status: 'today', overdueDays: 0 };
    return { status: 'upcoming', overdueDays: 0 };
  };
  Data._reminder = function (c, kind, dueDay, now, extra) {
    var st = Data._status(dueDay, now);
    var label = c.label;
    var title = kind === 'feed' ? '该换液了' : (kind === 'observe' ? '该观察了' : '该做传代检查了');
    var action = kind === 'feed' ? 'feed' : (kind === 'observe' ? 'observe' : 'passage');
    var reason = '';
    if (extra && extra.trigger === 'confluence') {
      var observedAt = extra.observedAt || dueDay;
      var ageDays = Math.max(0, Math.round((U.startOfDay(now) - U.startOfDay(observedAt)) / DAY));
      title = '汇合度已到 ' + Math.round(c.confluence) + '%';
      reason = ageDays > 0
        ? '你 ' + ageDays + ' 天前记录到 ' + Math.round(c.confluence) + '%，如果还没传代就看看'
        : '你记录到 ' + Math.round(c.confluence) + '%，看看是否需要传代';
      action = 'passage';
    } else if (st.status === 'overdue') {
      reason = '比计划晚了 ' + st.overdueDays + ' 天';
    } else if (st.status === 'today') {
      reason = kind === 'feed' ? '按 ' + c.schedule.feedDays + ' 天的换液间隔' : (kind === 'observe' ? '每天看一眼' : '按 ' + c.schedule.passageCheckDays + ' 天的检查间隔');
    }
    return {
      id: (extra && extra.trigger === 'confluence' ? 'conf:' : kind + ':') + c.id,
      kind: kind,
      snoozeKey: (extra && extra.trigger === 'confluence') ? 'conf' : kind,
      cultureId: c.id,
      title: title,
      cultureLabel: label,
      reason: reason,
      dueDay: dueDay,
      dueAt: dueDay + 9 * U.HOUR,
      action: action,
      icon: kind === 'feed' ? 'drop' : (kind === 'observe' ? 'magnifier' : 'spinner'),
      color: kind === 'feed' ? '#4A7FA5' : (kind === 'observe' ? '#2F8F83' : '#D99A2B'),
      status: st.status,
      overdueDays: st.overdueDays,
      priority: st.status === 'overdue' ? 0 : (st.status === 'today' ? 1 : 2),
      trigger: (extra && extra.trigger) || ''
    };
  };
  Data.reminders = function (now, opts) {
    now = now == null ? Date.now() : now;
    opts = opts || {};
    var out = [];
    var threshold = opts.includeUpcomingDays ? U.endOfDay(U.addDays(now, opts.includeUpcomingDays)) : U.endOfDay(now);
    S.state.cultures.forEach(function (c) {
      if (c.status !== 'active') return;
      var snooze = c.snoozed || {};
      var defs = [
        ['feed', c.lastFedAt || c.seededAt, c.schedule.feedDays],
        ['observe', c.lastObservedAt || c.seededAt, c.schedule.observeDays],
        ['passage', c.lastPassageAt || c.seededAt, c.schedule.passageCheckDays]
      ];
      var confFresh = c.lastConfluenceAt && (now - c.lastConfluenceAt) <= 3 * DAY;
      var confTrigger = c.confluence != null && c.confluence >= 78 && confFresh && c.lastConfluenceAt > (c.lastPassageAt || 0);
      defs.forEach(function (x) {
        var kind = x[0], base = x[1], days = x[2];
        if (!days) return;
        if (kind === 'passage' && confTrigger) return;
        if (snooze[kind] && snooze[kind] > now) return;
        if (kind === 'passage' && snooze.conf && snooze.conf > now) return;
        var dueDay = Data._dueDate(base, days);
        if (dueDay > threshold) return;
        out.push(Data._reminder(c, kind, dueDay, now));
      });
      if (confTrigger) {
        if (!(snooze.conf && snooze.conf > now)) {
          out.push(Data._reminder(c, 'passage', U.startOfDay(now), now, { trigger: 'confluence', observedAt: c.lastConfluenceAt }));
        }
      }
    });
    S.state.reminders.forEach(function (r) {
      if (r.doneAt) return;
      if (r.snoozedUntil && r.snoozedUntil > now) return;
      var d = U.startOfDay(r.dueAt);
      if (d > threshold) return;
      var st = Data._status(d, now);
      out.push({
        id: r.id, kind: 'custom', cultureId: r.cultureId || '', title: r.title,
        cultureLabel: r.cultureId && Data.culture(r.cultureId) ? Data.culture(r.cultureId).label : (r.note || ''),
        reason: st.status === 'overdue' ? '已过期 ' + st.overdueDays + ' 天' : (st.status === 'today' ? '今天到期' : ''),
        dueDay: d, dueAt: r.dueAt, action: 'custom', icon: 'clock', color: '#7C6BB0',
        status: st.status, overdueDays: st.overdueDays,
        priority: st.status === 'overdue' ? 0 : (st.status === 'today' ? 1 : 2),
        custom: true, reminderId: r.id
      });
    });
    out.sort(function (a, b) {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.dueDay !== b.dueDay) return a.dueDay - b.dueDay;
      var order = { feed: 0, passage: 1, observe: 2, custom: 3 };
      var ao = order[a.kind] == null ? 9 : order[a.kind];
      var bo = order[b.kind] == null ? 9 : order[b.kind];
      return ao - bo;
    });
    return out;
  };
  Data.dueReminders = function (now) { return Data.reminders(now).filter(function (r) { return r.status === 'overdue' || r.status === 'today'; }); };
  Data.dueOn = function (key, now) {
    return Data.reminders(now || Date.now(), { includeUpcomingDays: 30 }).filter(function (r) { return U.dateKey(r.dueDay) === key; });
  };
  Data.snooze = function (cultureId, kind, days, reminderId) {
    var now = Date.now();
    var until = U.endOfDay(U.addDays(now, Math.max(0, (days || 1) - 1)));
    if (reminderId) {
      var r = S.state.reminders.filter(function (x) { return x.id === reminderId; })[0];
      if (!r) return false;
      r.snoozedUntil = until;
      S.save();
      return true;
    }
    var c = Data.culture(cultureId);
    if (!c) return false;
    c.snoozed = c.snoozed || {};
    c.snoozed[kind] = until;
    S.save();
    return true;
  };
  Data.addReminder = function (r) {
    var rec = {
      id: U.uid('rem'),
      title: r.title || '提醒',
      note: r.note || '',
      dueAt: r.dueAt || Date.now(),
      cultureId: r.cultureId || '',
      createdAt: Date.now(),
      doneAt: null,
      demo: !!r.demo
    };
    S.state.reminders.push(rec);
    S.save();
    return rec;
  };
  Data.doneReminder = function (id) {
    var r = S.state.reminders.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    r.doneAt = Date.now();
    S.save();
  };
  Data.deleteReminder = function (id) {
    S.state.reminders = S.state.reminders.filter(function (r) { return r.id !== id; });
    S.save();
  };

  /* ── 每日总结 ── */
  function groupCount(entries, type) { return entries.filter(function (e) { return e.type === type; }); }
  function cultureLabelOf(e) {
    var c = e.cultureId ? Data.culture(e.cultureId) : null;
    return c ? c.label : '未关联培养物';
  }
  function shortCultures(list, max) {
    var names = [];
    var seen = {};
    list.forEach(function (e) {
      var n = cultureLabelOf(e);
      if (!seen[n]) { seen[n] = 1; names.push(n); }
    });
    if (names.length > max) return names.slice(0, max).join('、') + ' 等 ' + names.length + ' 个';
    return names.join('、');
  }
  function oneLine(e) {
    var label = cultureLabelOf(e);
    var d = e.data || {};
    if (e.type === 'feed') return label + (d.mediumId ? '（' + Data.mediumName(d.mediumId) + '）' : '');
    if (e.type === 'observe') return label + (d.confluence != null ? '（汇合度 ' + d.confluence + '%）' : '');
    if (e.type === 'passage') {
      var child = d.childIds && d.childIds.length ? Data.culture(d.childIds[0]) : null;
      var p = child ? child.passage : (Data.culture(e.cultureId) || {}).passage;
      return label + (p != null ? ' → P' + p : '') + (d.ratio ? '（1:' + d.ratio + '）' : '') + (d.vessels ? '，' + d.vessels + ' 瓶' : '');
    }
    if (e.type === 'count') return label + (d.cellCount != null ? '（' + U.fmtCells(d.cellCount) + ' 个' + (d.viability != null ? '，活率 ' + d.viability + '%' : '') + '）' : '');
    if (e.type === 'freeze') return label + '（' + (d.vials || 1) + ' 管）';
    if (e.type === 'thaw') return label + '（P' + ((Data.culture(e.cultureId) || {}).passage || 1) + (d.vialLocation ? ' · ' + d.vialLocation : '') + '）';
    if (e.type === 'treat' || e.type === 'transfect') return label + (d.name ? '（' + d.name + (d.concentration ? ' ' + d.concentration : '') + '）' : '');
    if (e.type === 'myco') return label + '（' + (d.result || '已检测') + '）';
    if (e.type === 'stain') return label + (d.method ? '（' + d.method + '）' : '');
    if (e.type === 'harvest') return label;
    if (e.type === 'discard') return label + '（' + (d.reason || '结束培养') + '）';
    return label;
  }
  Data.autoSummary = function (key, opts) {
    opts = opts || {};
    var entries = Data.entriesOn(key);
    var day = U.keyToMs(key);
    var style = opts.style || (S.state.settings && S.state.settings.summaryStyle) || 'brief';
    var prefix = U.isToday(day) ? '今天' : U.fmtDate(day);
    if (!entries.length) {
      return prefix + '还没有记录。养细胞的日子也可以留白；想起来时补一笔就好。';
    }
    var cultures = {};
    entries.forEach(function (e) { if (e.cultureId) cultures[e.cultureId] = 1; });
    var nCul = Object.keys(cultures).length;
    var lines = [];
    if (nCul) lines.push(prefix + '记录了 ' + nCul + ' 个培养物、' + entries.length + ' 条操作。');
    else lines.push(prefix + '留下 ' + entries.length + ' 条记录。');
    var order = ['feed', 'passage', 'observe', 'count', 'thaw', 'freeze', 'treat', 'transfect', 'myco', 'stain', 'harvest', 'discard', 'note'];
    order.forEach(function (type) {
      var list = groupCount(entries, type);
      if (!list.length) return;
      var op = Data.op(type);
      if (type === 'note') {
        lines.push('随手记 ' + list.length + ' 条。');
        return;
      }
      if (style === 'detailed') {
        list.slice(0, 6).forEach(function (e) {
          lines.push(U.fmtClock(e.at) + ' ' + op.label + '：' + oneLine(e) + (e.note ? '，' + U.trunc(e.note, 40) : ''));
        });
        if (list.length > 6) lines.push('还有 ' + (list.length - 6) + ' 条' + op.label + '记录。');
      } else {
        lines.push(op.label + ' ' + list.length + ' 次：' + shortCultures(list, 3) + '。');
      }
    });
    if (style !== 'detailed') {
      var keyTypes = { passage: 1, count: 1, thaw: 1, freeze: 1, myco: 1, treat: 1, transfect: 1, discard: 1 };
      var keys = entries.filter(function (e) { return keyTypes[e.type]; }).slice(-4);
      if (keys.length) lines.push('关键：' + keys.map(function (e) { return oneLine(e); }).join('；') + '。');
      var pos = entries.filter(function (e) { return e.type === 'myco' && (e.data || {}).result === '阳性'; });
      if (pos.length) lines.push('注意：有 ' + pos.length + ' 条支原体阳性记录，先隔离并复测。');
    }
    var tomorrow = U.dateKey(U.addDays(day, 1));
    var due = Data.dueOn(tomorrow, U.addDays(day, 1));
    if (due.length) {
      var feed = due.filter(function (r) { return r.kind === 'feed'; }).length;
      var obs = due.filter(function (r) { return r.kind === 'observe'; }).length;
      var pas = due.filter(function (r) { return r.kind === 'passage'; }).length;
      var parts = [];
      if (feed) parts.push('换液 ' + feed);
      if (obs) parts.push('观察 ' + obs);
      if (pas) parts.push('传代检查 ' + pas);
      var custom = due.filter(function (r) { return r.kind === 'custom'; }).length;
      if (custom) parts.push('自定义 ' + custom);
      lines.push('明天：' + parts.join(' · ') + '。');
    }
    return lines.join('\n');
  };
  Data.summaryNote = function (key) {
    var s = S.state.summaries[key];
    return s && s.note ? s.note : '';
  };
  Data.setSummaryNote = function (key, note) {
    S.state.summaries[key] = Object.assign({ updatedAt: Date.now() }, S.state.summaries[key] || {}, { note: note });
    S.save();
  };

  /* ── 统计 ── */
  Data.streak = function (now) {
    now = now == null ? Date.now() : now;
    var keys = {};
    S.state.entries.forEach(function (e) { keys[U.dateKey(e.at)] = 1; });
    var cur = U.startOfDay(now);
    if (!keys[U.dateKey(cur)]) cur = U.addDays(cur, -1);
    var n = 0;
    while (keys[U.dateKey(cur)] && n < 3650) { n++; cur = U.addDays(cur, -1); }
    return n;
  };
  Data.stats = function (days, now) {
    now = now == null ? Date.now() : now;
    days = days || 7;
    var to = U.endOfDay(now);
    var from = U.startOfDay(U.addDays(now, -(days - 1)));
    var entries = Data.entriesBetween(from, to);
    var byType = {};
    entries.forEach(function (e) { byType[e.type] = (byType[e.type] || 0) + 1; });
    var byDay = [];
    for (var i = 0; i < days; i++) {
      var d = U.addDays(from, i);
      var key = U.dateKey(d);
      byDay.push({ key: key, at: d, label: days <= 14 ? U.weekdayShort(d) : (new Date(d).getDate()), count: entries.filter(function (e) { return U.dateKey(e.at) === key; }).length });
    }
    var byCulture = {};
    entries.forEach(function (e) { if (e.cultureId) byCulture[e.cultureId] = (byCulture[e.cultureId] || 0) + 1; });
    var topCultures = Object.keys(byCulture).map(function (id) {
      var c = Data.culture(id);
      return { id: id, label: c ? c.label : '已删除', count: byCulture[id], lineId: c ? c.lineId : '' };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    var byProject = {};
    entries.forEach(function (e) {
      var p = e.projectId || (e.cultureId && Data.culture(e.cultureId) || {}).projectId || '';
      byProject[p] = (byProject[p] || 0) + 1;
    });
    var projects = Object.keys(byProject).map(function (id) {
      return { id: id, name: id ? (Data.projectName(id) || '未命名课题') : '未分项目', count: byProject[id] };
    }).sort(function (a, b) { return b.count - a.count; });
    var byLine = {};
    entries.forEach(function (e) {
      var lid = e.lineId || (e.cultureId && (Data.culture(e.cultureId) || {}).lineId) || '';
      if (lid) byLine[lid] = (byLine[lid] || 0) + 1;
    });
    var lines = Object.keys(byLine).map(function (id) { return { id: id, name: Data.lineName(id), count: byLine[id] }; }).sort(function (a, b) { return b.count - a.count; });
    var due = Data.reminders(now, { includeUpcomingDays: 0 }).filter(function (r) { return r.status !== 'upcoming'; });
    var fromReminder = entries.filter(function (e) { return !!e.fromReminder; }).length;
    return {
      days: days, from: from, to: to, entries: entries,
      count: entries.length,
      byType: byType, byDay: byDay, topCultures: topCultures, projects: projects, lines: lines,
      active: Data.activeCultures().length,
      streak: Data.streak(now),
      due: due.length,
      fromReminder: fromReminder,
      notes: entries.filter(function (e) { return e.note; }).length
    };
  };
  Data.weeklySummary = function (now, days) {
    days = days || 7;
    var st = Data.stats(days, now);
    if (!st.count) return '这一周还没有记录。';
    var parts = [];
    var names = { feed: '换液', passage: '传代', observe: '观察', count: '计数', freeze: '冻存', thaw: '复苏', treat: '加药处理' };
    Object.keys(names).forEach(function (k) {
      if (st.byType[k]) parts.push(names[k] + ' ' + st.byType[k] + ' 次');
    });
    return '过去 ' + days + ' 天记录了 ' + st.count + ' 条操作：' + parts.join('，') + '。' +
      '在养 ' + st.active + ' 个培养物，连续记录 ' + st.streak + ' 天。';
  };

  /* ── 搜索 ── */
  Data.search = function (q, limit) {
    q = String(q || '').trim().toLowerCase();
    limit = limit || 30;
    if (!q) return { entries: [], cultures: [], lines: [] };
    var out = { entries: [], cultures: [], lines: [] };
    S.state.cultures.forEach(function (c) {
      var text = (c.label + ' ' + (c.note || '') + ' ' + Data.lineName(c.lineId) + ' ' + (Data.projectName(c.projectId) || '') + ' ' + (c.tags || []).join(' ')).toLowerCase();
      if (text.indexOf(q) >= 0) out.cultures.push(c);
    });
    S.state.entries.forEach(function (e) {
      var c = e.cultureId ? Data.culture(e.cultureId) : null;
      var text = (e.note || '') + ' ' + (e.title || '') + ' ' + Data.opLabel(e.type) + ' ' + (c ? c.label : '') + ' ' + JSON.stringify(e.data || {});
      if (text.toLowerCase().indexOf(q) >= 0) out.entries.push(e);
    });
    out.entries.sort(function (a, b) { return b.at - a.at; });
    Data.lines().forEach(function (l) {
      if ((l.name + ' ' + (l.alias || '') + ' ' + (l.tissue || '')).toLowerCase().indexOf(q) >= 0) out.lines.push(l);
    });
    out.entries = out.entries.slice(0, limit);
    out.cultures = out.cultures.slice(0, limit);
    out.lines = out.lines.slice(0, limit);
    return out;
  };

  /* ── 方案库 ── */
  Data.PROTOCOLS = [
    {
      id: 'passage-adherent', name: '贴壁细胞传代', category: '传代', builtin: true,
      summary: 'PBS 洗 → 胰酶消化 → 中和 → 离心 → 重悬分瓶',
      steps: [
        { text: '弃旧培养基，PBS 轻洗 1–2 次，尽量吸干残留' },
        { text: '加 0.25% 胰酶（T-25 约 0.5–1 mL），37°C 消化 1–3 分钟，镜下见细胞回缩变圆即停' },
        { text: '加等体积含血清培养基中和，轻柔吹打收集' },
        { text: '1000 rpm 离心 5 分钟，弃上清' },
        { text: '用新鲜培养基重悬，按 1:2–1:5 分瓶，补足工作体积' },
        { text: '十字轻摇铺匀，放回培养箱；记录传代比例与新瓶编号' }
      ]
    },
    {
      id: 'passage-suspension', name: '悬浮细胞传代', category: '传代', builtin: true,
      summary: '收集 → 离心 → 重悬 → 按密度分瓶',
      steps: [
        { text: '轻柔吹匀，收集细胞悬液，避免过度吹打' },
        { text: '1000 rpm 离心 5 分钟' },
        { text: '弃上清，用新鲜培养基重悬' },
        { text: '按 1:3–1:10 分瓶，或按 2–5×10⁵/mL 接种' },
        { text: '记录活率与密度；悬浮细胞不需要胰酶' }
      ]
    },
    {
      id: 'feed', name: '常规换液', category: '日常', builtin: true,
      summary: '弃旧液 → 轻洗 → 加新鲜培养基',
      steps: [
        { text: '观察颜色与浑浊度，拍照留档' },
        { text: '弃旧培养基；贴壁细胞可 PBS 轻洗一次' },
        { text: '加新鲜培养基至工作体积（T-25 5 mL / T-75 12 mL / 6 孔每孔 2.5 mL）' },
        { text: '记录换液时间、培养基批号与体积' }
      ]
    },
    {
      id: 'freeze', name: '细胞冻存', category: '冻存', builtin: true,
      summary: '消化 → 计数 → 冻存液重悬 → 程序降温 → 液氮',
      steps: [
        { text: '按传代步骤收集细胞，计数并记录活率' },
        { text: '离心弃上清，用 90% FBS + 10% DMSO（或商品化冻存液）重悬' },
        { text: '按 1–2×10⁶ 细胞/管分装，标记细胞系、代次、日期、姓名' },
        { text: '放入程序降温盒，−80°C 过夜，次日转入液氮' },
        { text: '在库存里登记位置；记录冻存管数' }
      ]
    },
    {
      id: 'thaw', name: '细胞复苏', category: '复苏', builtin: true,
      summary: '37°C 速融 → 逐滴稀释 → 离心 → 接种',
      steps: [
        { text: '液氮取出冻存管，37°C 水浴快速融化（约 1–2 分钟），不要晃太久' },
        { text: '酒精消毒管口，转移到含 5–10 mL 培养基的离心管' },
        { text: '逐滴加入培养基稀释 DMSO，轻柔混匀' },
        { text: '1000 rpm 离心 5 分钟，弃上清' },
        { text: '新鲜培养基重悬，接种到合适器皿；24 小时后换液去除死细胞' },
        { text: '记录复苏日期、代次与活率' }
      ]
    },
    {
      id: 'count', name: '血球计数板计数', category: '计数', builtin: true,
      summary: '消化 → 台盼蓝 → 计数 → 换算密度',
      steps: [
        { text: '消化收集细胞，充分重悬成单细胞悬液' },
        { text: '取 10 μL 细胞悬液 + 10 μL 0.4% 台盼蓝，混匀静置 1 分钟' },
        { text: '取 10 μL 上样，10× 物镜下数四个大方格' },
        { text: '密度（个/mL）=（四格总数 / 4）× 10⁴ × 稀释倍数' },
        { text: '活率 = 活细胞数 /（活细胞 + 死细胞）× 100%' }
      ]
    },
    {
      id: 'myco', name: '支原体检测', category: '质控', builtin: true,
      summary: '取样 → 试剂盒/PCR → 读结果 → 记录',
      steps: [
        { text: '取培养 2–3 天的无抗生素培养上清（避免刚换液）' },
        { text: '按试剂盒说明进行 PCR 或显色法检测，设阴阳性对照' },
        { text: '阳性：立即隔离该培养物，丢弃或做清除处理，排查同箱其它瓶' },
        { text: '记录检测日期、方法、结果与处理方式' }
      ]
    },
    {
      id: 'organoid', name: '类器官传代（简版）', category: '类器官', builtin: true,
      summary: '回收基质胶 → 机械/酶解 → 重新包埋',
      steps: [
        { text: '冰上操作，吸弃培养基，加入预冷 PBS 溶解基质胶' },
        { text: '收集类器官，300–500 g 离心 5 分钟' },
        { text: '按需用 TrypLE 或机械吹打解离，镜下控制大小' },
        { text: '与 Matrigel 按比例混合，接种到 24/48 孔板，37°C 凝固 15 分钟' },
        { text: '加入专用培养基；记录胶批次、接种孔数与形态' }
      ]
    }
  ];
  Data.protocols = function () {
    return Data.PROTOCOLS.concat(S.state.protocols || []);
  };
  Data.protocol = function (id) { return Data.protocols().filter(function (p) { return p.id === id; })[0] || null; };
  Data.protocolFor = function (c) {
    var line = c ? Data.line(c.lineId) : null;
    var id = line && line.growthMode === 'suspension' ? 'passage-suspension' : 'passage-adherent';
    return Data.protocol(id) || Data.protocols()[0];
  };

  NB.Data = Data;
})();
