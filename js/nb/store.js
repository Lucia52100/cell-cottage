/* 细胞小屋 · 手账版 — 存储层
   一份 JSON 存所有东西；localStorage / Android bridge 都走 adapter。 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var S = {};

  S.VERSION = 4;
  S.KEY = 'cell-cottage.notebook.v4';
  S.BACKUP_KEY = 'cell-cottage.notebook.v4.bak';
  S.LEGACY_KEY = 'cell-cottage.save.v3';
  S.MAX_ENTRIES = 20000;

  S.state = null;
  S.adapter = null;
  S.lastError = null;

  S._looksLikeSave = function (x) {
    return !!x && typeof x === 'object' && !Array.isArray(x) &&
      Array.isArray(x.cultures) && Array.isArray(x.entries) &&
      Array.isArray(x.vials) && Array.isArray(x.lines);
  };

  S.init = function (adapter) {
    S.adapter = adapter || {
      get: function (k) { return U.storage.get(k); },
      set: function (k, v) { U.storage.set(k, v); }
    };
    S.lastError = null;
    var raw = S.adapter.get(S.KEY);
    var st = null;
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (S._looksLikeSave(parsed)) st = parsed;
        else S.lastError = '存档结构异常';
      } catch (e) { S.lastError = '存档解析失败'; }
    }
    if (!st) {
      var bak = S.adapter.get(S.BACKUP_KEY);
      if (bak) {
        try {
          var fromBak = JSON.parse(bak);
          if (S._looksLikeSave(fromBak)) { st = fromBak; S.lastError = '已从备份恢复'; }
        } catch (e) {}
      }
    }
    var migrated = false;
    if (!st) {
      var legacy = S.adapter.get(S.LEGACY_KEY);
      if (legacy) {
        try {
          var v3 = JSON.parse(legacy);
          if (v3 && Array.isArray(v3.cultures) && Array.isArray(v3.events)) {
            st = S.migrateV3(v3);
            migrated = true;
          }
        } catch (e) { st = null; }
      }
    }
    S.state = S.normalize(st || S.blank());
    if (migrated) {
      S.state.meta.migratedFromV3 = true;
      S.save();
    }
    return S.state;
  };

  S.blank = function () {
    var now = Date.now();
    return {
      version: S.VERSION,
      createdAt: now,
      updatedAt: now,
      profile: { name: '', lab: '', role: '博士生', fields: [] },
      settings: {
        onboarded: false,
        theme: 'paper',
        dailyReminder: { enabled: false, time: '09:30' },
        summaryStyle: 'brief',
        weekStart: 1,
        defaultVessel: 'flask-t25',
        demo: false,
        lastBackupAt: 0,
        haptics: true
      },
      lines: [],
      projects: [],
      cultures: [],
      entries: [],
      reminders: [],
      vials: [],
      mediaBatches: [],
      protocols: [],
      summaries: {},
      meta: { installId: U.uid('install'), lastOpenAt: now }
    };
  };

  function arr(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function str(v, d) { return typeof v === 'string' ? v : (v == null ? (d || '') : String(v)); }

  S.normalize = function (st) {
    var base = S.blank();
    st = obj(st);
    st.version = S.VERSION;
    st.createdAt = num(st.createdAt, base.createdAt);
    st.updatedAt = num(st.updatedAt, Date.now());
    st.profile = obj(st.profile);
    st.profile.name = str(st.profile.name, '');
    st.profile.lab = str(st.profile.lab, '');
    st.profile.role = str(st.profile.role, '博士生');
    st.profile.fields = arr(st.profile.fields).map(String);
    st.settings = Object.assign({}, base.settings, obj(st.settings));
    st.settings.dailyReminder = Object.assign({ enabled: false, time: '09:30' }, obj(st.settings.dailyReminder));
    st.settings.demo = !!st.settings.demo;
    st.lines = arr(st.lines).filter(function (l) { return l && l.id; }).map(function (l) {
      var x = obj(l);
      x.id = String(x.id);
      x.name = str(x.name, '自定义细胞');
      x.alias = str(x.alias, '');
      x.morphology = str(x.morphology, 'epithelial');
      x.growthMode = str(x.growthMode, 'adherent');
      x.doublingTimeH = num(x.doublingTimeH, 24);
      x.mediumId = str(x.mediumId, 'dmem-hg');
      x.serumPct = num(x.serumPct, 10);
      x.mediumChangePerWeek = num(x.mediumChangePerWeek, 3);
      x.splitMin = num(x.splitMin, 2);
      x.splitMax = num(x.splitMax, 10);
      x.color = str(x.color, '#2F8F83');
      x.accent = str(x.accent, '#8FE3D8');
      x.custom = true;
      return x;
    });
    st.projects = arr(st.projects).filter(function (p) { return p && p.id; }).map(function (p) {
      var x = obj(p);
      x.id = String(x.id);
      x.name = str(x.name, '未命名课题');
      x.color = str(x.color, '#2F8F83');
      x.archived = !!x.archived;
      return x;
    });
    st.cultures = arr(st.cultures).filter(function (c) { return c && c.id; }).map(function (c) {
      var x = obj(c);
      x.id = String(x.id);
      x.label = str(x.label, '未命名培养物');
      x.lineId = str(x.lineId, '');
      x.projectId = str(x.projectId, '');
      x.vesselId = str(x.vesselId, 'flask-t25');
      x.vesselCount = Math.max(1, num(x.vesselCount, 1));
      x.wells = arr(x.wells).map(String);
      x.passage = Math.max(0, num(x.passage, 1));
      x.seededAt = num(x.seededAt, Date.now());
      x.lastFedAt = num(x.lastFedAt, x.seededAt);
      x.lastObservedAt = num(x.lastObservedAt, 0);
      x.lastConfluenceAt = num(x.lastConfluenceAt, 0);
      if (!x.lastConfluenceAt && x.confluence != null && x.lastObservedAt) {
        x.lastConfluenceAt = (Date.now() - x.lastObservedAt <= 7 * 86400000) ? x.lastObservedAt : 0;
      }
      x.lastPassageAt = num(x.lastPassageAt, x.seededAt);
      x.lastCountAt = num(x.lastCountAt, 0);
      x.confluence = x.confluence == null ? null : U.clamp(num(x.confluence, 0), 0, 100);
      x.cellCount = x.cellCount == null ? null : num(x.cellCount, null);
      x.viability = x.viability == null ? null : num(x.viability, null);
      x.density = x.density == null ? null : num(x.density, null);
      x.status = str(x.status, 'active');
      x.schedule = Object.assign({ feedDays: 3, observeDays: 1, passageCheckDays: 5 }, obj(x.schedule));
      x.snoozed = obj(x.snoozed);
      x.note = str(x.note, '');
      x.source = str(x.source, '');
      x.parentCultureId = str(x.parentCultureId || x.parentId, '');
      x.serumLot = str(x.serumLot, '');
      x.mycoDate = num(x.mycoDate, x.lastMycoAt || 0);
      x.mycoResult = str(x.mycoResult || x.myco || '', '');
      x.lastMycoAt = num(x.lastMycoAt, x.mycoDate);
      x.dataPath = str(x.dataPath, '');
      x.deviation = str(x.deviation, '');
      x.tags = arr(x.tags).map(String);
      x.demo = !!x.demo;
      return x;
    });
    st.entries = arr(st.entries).filter(function (e) { return e && e.id; }).map(function (e) {
      var x = obj(e);
      x.id = String(x.id);
      x.at = num(x.at, Date.now());
      x.type = str(x.type, 'note');
      x.cultureId = str(x.cultureId, '');
      x.lineId = str(x.lineId, '');
      x.projectId = str(x.projectId, '');
      x.note = str(x.note, '');
      x.data = obj(x.data);
      x.demo = !!x.demo;
      return x;
    }).sort(function (a, b) { return a.at - b.at; });
    if (st.entries.length > S.MAX_ENTRIES) st.entries = st.entries.slice(st.entries.length - S.MAX_ENTRIES);
    st.reminders = arr(st.reminders).filter(function (r) { return r && r.id; }).map(function (r) {
      var x = obj(r);
      x.id = String(x.id);
      x.title = str(x.title, '提醒');
      x.dueAt = num(x.dueAt, Date.now());
      x.doneAt = x.doneAt == null ? null : num(x.doneAt, null);
      x.demo = !!x.demo;
      return x;
    });
    st.vials = arr(st.vials).filter(function (v) { return v && v.id; }).map(function (v) {
      var x = obj(v);
      x.id = String(x.id);
      x.lineId = str(x.lineId, '');
      x.frozenAt = num(x.frozenAt, Date.now());
      x.count = Math.max(0, num(x.count, 1));
      x.usedUp = !!x.usedUp || x.count <= 0;
      x.lastUsedAt = num(x.lastUsedAt, 0);
      x.demo = !!x.demo;
      return x;
    });
    st.mediaBatches = arr(st.mediaBatches).map(function (m) {
      var x = obj(m);
      x.id = str(x.id, U.uid('mb'));
      x.mediumId = str(x.mediumId, 'dmem-hg');
      x.preparedAt = num(x.preparedAt, Date.now());
      x.demo = !!x.demo;
      return x;
    });
    st.protocols = arr(st.protocols).filter(function (p) { return p && p.id; });
    st.summaries = obj(st.summaries);
    st.meta = Object.assign({}, base.meta, obj(st.meta));
    st.meta.lastOpenAt = Date.now();
    return st;
  };

  S.save = function (opts) {
    opts = opts || {};
    if (!S.state) return false;
    if (S.preview) return false;
    S.state.updatedAt = Date.now();
    var text = JSON.stringify(S.state);
    try {
      if (S.adapter) {
        // 每 12 小时留一份回滚用的快照：保存的是「写盘前」的上一份，而不是即将写入的新状态
        var last = S.state.settings.lastBackupAt || 0;
        if (!opts.noBackup && Date.now() - last > 12 * 3600 * 1000) {
          try {
            var prev = S.adapter.get(S.KEY);
            if (prev) S.adapter.set(S.BACKUP_KEY, prev);
            S.state.settings.lastBackupAt = Date.now();
          } catch (e) {}
        }
        S.adapter.set(S.KEY, JSON.stringify(S.state));
      }
      S.lastError = null;
      if (!opts.quiet && window.NB.Sync) NB.Sync.afterSave();
      return true;
    } catch (e) {
      S.lastError = '保存失败：' + (e && e.message ? e.message : '空间不足');
      if (!opts.quiet) U.toast(S.lastError, { kind: 'bad', ms: 3600 });
      return false;
    }
  };

  var saveTimer = null;
  S.saveSoon = function (ms) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { S.save(); }, ms == null ? 180 : ms);
  };

  /* 在导入、载入示例、清空等破坏性操作前，把「上一份已落盘的状态」留好 */
  S.backupNow = function () {
    if (!S.adapter || S.preview) return false;
    try {
      var prev = S.adapter.get(S.KEY);
      if (prev) {
        S.adapter.set(S.BACKUP_KEY, prev);
        if (S.state && S.state.settings) S.state.settings.lastBackupAt = Date.now();
        return true;
      }
    } catch (e) {}
    return false;
  };

  S.exportJSON = function () {
    return JSON.stringify({
      app: 'cell-cottage-notebook',
      version: S.VERSION,
      exportedAt: new Date().toISOString(),
      data: S.state
    }, null, 2);
  };

  S.exportFile = function () {
    var name = '细胞小屋备份-' + U.dateKey() + '.json';
    return { name: name, text: S.exportJSON() };
  };

  function countOf(st) {
    return {
      cultures: st.cultures.length,
      entries: st.entries.length,
      lines: st.lines.length,
      vials: st.vials.length
    };
  }

  S.importText = function (text, opts) {
    opts = opts || {};
    var parsed;
    try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: '不是有效的 JSON 文件' }; }
    var data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || typeof data !== 'object') return { ok: false, error: '文件里没有可识别的数据' };
    if (data.version === 3 || (data.cultures && data.containers && data.events)) {
      var migrated = S.migrateV3(data);
      return S._mergeOrReplace(migrated, opts, true);
    }
    if (!data.version || data.version < 4) return { ok: false, error: '不认识的备份版本' };
    return S._mergeOrReplace(S.normalize(data), opts, false);
  };

  S._mergeOrReplace = function (incoming, opts, migrated) {
    var before = S.state;
    S.backupNow();
    if (opts.mode === 'merge' && before) {
      var st = S.normalize(JSON.parse(JSON.stringify(before)));
      ['lines', 'projects', 'cultures', 'entries', 'vials', 'mediaBatches', 'protocols', 'reminders'].forEach(function (k) {
        var seen = {};
        st[k].forEach(function (x) { seen[x.id] = 1; });
        (incoming[k] || []).forEach(function (x) { if (!seen[x.id]) { st[k].push(x); seen[x.id] = 1; } });
      });
      Object.assign(st.summaries, incoming.summaries || {});
      S.state = st;
    } else {
      S.state = S.normalize(incoming);
      if (migrated) S.state.meta.migratedFromV3 = true;
    }
    S.save();
    return { ok: true, migrated: migrated, counts: countOf(S.state) };
  };

  S.reset = function () {
    S.backupNow();
    S.state = S.blank();
    try { S.adapter.set(S.KEY, JSON.stringify(S.state)); } catch (e) {}
    return S.state;
  };

  /* ── v3（养成版）存档迁移：只搬真实数据，不搬模拟/任务 ── */
  S.migrateV3 = function (v3) {
    var st = S.blank();
    var now = Date.now();
    var D = window.CC.Data;
    st.createdAt = num(v3.createdAt, now);
    st.meta.migratedFromV3 = true;
    st.settings.onboarded = true;
    if (v3.settings) {
      st.profile.name = str(v3.settings.operator, '');
      st.profile.lab = str(v3.settings.labName, '');
      if (v3.settings.dailyReminder) st.settings.dailyReminder = v3.settings.dailyReminder;
    }

    var lineMap = {};
    arr(v3.lines).forEach(function (l) {
      if (!l || !l.id) return;
      var builtin = D && D.LINES ? D.LINES[l.id] : null;
      if (builtin) { lineMap[l.id] = builtin.name; return; }
      st.lines.push({
        id: String(l.id), name: str(l.name, '旧版细胞系'), alias: str(l.alias, ''),
        morphology: str(l.morphology, 'epithelial'), growthMode: str(l.growthMode, 'adherent'),
        doublingTimeH: num(l.doublingTimeH, 24), mediumId: str(l.mediumId, 'dmem-hg'),
        serumPct: num(l.serumPct, 10), mediumChangePerWeek: num(l.mediumChangePerWeek, 3),
        splitMin: num(l.splitMin, 2), splitMax: num(l.splitMax, 10),
        color: str(l.color, '#2F8F83'), accent: str(l.accent, '#8FE3D8'), custom: true
      });
      lineMap[l.id] = l.name;
    });

    var project = { id: U.uid('prj'), name: '旧版记录', color: '#7C6BB0', archived: false };
    st.projects.push(project);

    var cMap = {};
    var containers = {};
    arr(v3.containers).forEach(function (c) { if (c && c.id) containers[c.id] = c; });
    arr(v3.cultures).forEach(function (c) {
      if (!c || !c.id) return;
      var cont = containers[c.containerId] || {};
      var line = (D && D.lineById) ? D.lineById(c.lineId) : null;
      var vessel = (D && D.vesselById) ? D.vesselById(cont.typeId || c.vesselId) : null;
      var seeded = num(c.seededAt, now);
      var rec = {
        id: 'c3-' + c.id,
        label: (line ? line.name : str(c.lineId, '细胞')) + ' · ' + (vessel ? vessel.short : '旧培养瓶') + (cont.label ? ' ' + cont.label : ''),
        lineId: str(c.lineId, ''),
        projectId: project.id,
        vesselId: str((vessel && vessel.id) || cont.typeId, 'flask-t25'),
        vesselCount: 1,
        wells: c.wellId ? [String(c.wellId)] : [],
        passage: Math.max(1, num(c.passage, 1)),
        seededAt: seeded,
        lastFedAt: num(c.lastFedAt, seeded),
        lastObservedAt: num(c.lastObservedAt, 0),
        lastPassageAt: num(c.lastPassageAt, seeded),
        lastCountAt: num(c.countedAt, 0),
        mediumId: str(c.mediumId, (line && line.mediumId) || 'dmem-hg'),
        volumeMl: num(c.volumeMl, (vessel && vessel.volumeMl) || 5),
        confluence: null,
        cellCount: c.countedCells == null ? null : num(c.countedCells, null),
        viability: c.viability == null ? null : num(c.viability, null),
        density: c.countedDensity == null ? null : num(c.countedDensity, null),
        status: c.alive ? 'active' : 'ended',
        endedAt: c.alive ? null : num(c.discardedAt, now),
        schedule: {
          feedDays: Math.max(1, Math.round(7 / ((line && line.mediumChangePerWeek) || 3))),
          observeDays: 1,
          passageCheckDays: Math.max(2, Math.round(((line && line.doublingTimeH) || 24) * 3 / 24))
        },
        snoozed: {},
        note: str(c.notes, ''),
        tags: [],
        parentId: c.parentCultureId ? 'c3-' + c.parentCultureId : '',
        demo: false
      };
      st.cultures.push(rec);
      cMap[c.id] = rec.id;
    });

    var typeMap = {
      feed: 'feed', passage: 'passage', observe: 'observe', count: 'count', freeze: 'freeze',
      thaw: 'thaw', discard: 'discard', myco: 'myco', treat: 'treat', transfect: 'transfect',
      stain: 'stain', harvest: 'harvest', photo: 'stain', note: 'note', incident: 'note'
    };
    arr(v3.events).forEach(function (e) {
      if (!e || !e.at) return;
      var cid = (e.data && (e.data.cultureId || e.data.culture)) || e.cultureId;
      var culture = cid ? st.cultures.filter(function (c) { return c.id === cMap[cid]; })[0] : null;
      st.entries.push({
        id: 'e3-' + (e.id || U.uid('e')),
        at: num(e.at, now),
        type: typeMap[e.type] || 'note',
        cultureId: culture ? culture.id : '',
        lineId: culture ? culture.lineId : str((e.data && e.data.lineId) || ''),
        projectId: culture ? culture.projectId : project.id,
        title: str(e.title, ''),
        note: str(e.text, ''),
        data: {},
        demo: false
      });
    });
    st.entries.sort(function (a, b) { return a.at - b.at; });

    arr(v3.vials).forEach(function (v) {
      if (!v) return;
      var loc = v.location || {};
      st.vials.push({
        id: 'v3-' + (v.id || U.uid('v')),
        lineId: str(v.lineId, ''),
        passage: num(v.passage, 1),
        count: 1,
        location: [loc.tank, loc.rack, loc.box, loc.pos].filter(Boolean).join(' / '),
        frozenAt: num(v.frozenAt, now),
        cellsPerVial: num(v.cellsPerVial, 0),
        note: str(v.note, ''),
        demo: false
      });
    });

    arr(v3.media).forEach(function (m) {
      if (!m) return;
      st.mediaBatches.push({
        id: 'm3-' + (m.id || U.uid('m')),
        mediumId: str(m.mediumId, 'dmem-hg'),
        lot: str(m.lot, ''),
        preparedAt: num(m.preparedAt, now),
        volumeMl: num(m.volumeMl, 0),
        note: str(m.note, ''),
        demo: false
      });
    });

    st.projects.push({
      id: U.uid('prj'), name: '日常培养', color: '#2F8F83', archived: false
    });
    return st;
  };

  NB.Store = S;
})();
