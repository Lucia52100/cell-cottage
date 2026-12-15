/* 细胞小屋 · 手账版 — 示例手账
   生成一份「像真的读博生活」的 14 天记录，用于 onboarding 与截图。 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var S = NB.Store;
  var Data = NB.Data;
  var DAY = U.DAY;

  Data.demoState = function () {
    var now = Date.now();
    var st = S.blank();
    st.createdAt = now - 30 * DAY;
    st.profile = { name: '林知遥', lab: '细胞信号实验室', role: '博士生', fields: ['肿瘤', '神经'] };
    st.settings.onboarded = true;
    st.settings.demo = true;
    st.settings.summaryStyle = 'brief';
    var prevState = S.state;
    S.state = st;

    function project(name, color) {
      var p = { id: U.uid('prj'), name: name, color: color, archived: false, demo: true };
      st.projects.push(p);
      return p;
    }
    var pLung = project('肺癌耐药', '#E0715B');
    var pNeuro = project('神经分化', '#7C6BB0');
    var pMethod = project('方法优化', '#2F8F83');

    function at(daysAgo, h, m) {
      return U.startOfDay(now - daysAgo * DAY) + h * U.HOUR + (m || 0) * 60000;
    }
    function todayAgo(hours) {
      var t = now - hours * U.HOUR;
      return Math.max(U.startOfDay(now) + 6 * 60000, t);
    }

    function culture(o) {
      var rec = Data.newCulture(Object.assign({ demo: true }, o));
      rec.id = o.id;
      st.cultures.push(rec);
      return rec;
    }

    var cHela = culture({
      id: 'demo-hela', lineId: 'hela', projectId: pMethod.id, vesselId: 'flask-t25',
      passage: 8, seededAt: at(6, 10, 20), lastFedAt: at(1, 16, 30), lastObservedAt: todayAgo(2.2),
      lastPassageAt: at(6, 10, 20), confluence: 62, volumeMl: 5, mediumId: 'emem',
      note: '转染前一天铺板用，别长过 80%。'
    });
    cHela.label = 'HeLa · T-25 #1';

    var cA549 = culture({
      id: 'demo-a549', lineId: 'a549', projectId: pLung.id, vesselId: 'flask-t75',
      passage: 12, seededAt: at(9, 15, 0), lastFedAt: at(4, 15, 40), lastObservedAt: at(2, 10, 15),
      lastPassageAt: at(9, 15, 0), confluence: 82, volumeMl: 12, mediumId: 'f12k',
      note: '耐药株，培养时加 1 μM 顺铂维持压力。'
    });
    cA549.label = 'A549 · T-75 #1';

    var cSh = culture({
      id: 'demo-sh', lineId: 'shsy5y', projectId: pNeuro.id, vesselId: 'flask-t25',
      passage: 5, seededAt: at(4, 9, 30), lastFedAt: at(2, 10, 0), lastObservedAt: at(1, 14, 20),
      lastPassageAt: at(4, 9, 30), confluence: 45, volumeMl: 5, mediumId: 'dmemf12',
      note: 'RA 分化第 3 天，明天换液时补视黄酸。'
    });
    cSh.label = 'SH-SY5Y · T-25 #1';

    var cHep = culture({
      id: 'demo-hep', lineId: 'hepg2', projectId: pMethod.id, vesselId: 'plate-6',
      wells: ['A1', 'B1'], passage: 3, seededAt: at(2, 17, 0), lastFedAt: at(1, 9, 50),
      lastObservedAt: todayAgo(1.1), lastPassageAt: at(2, 17, 0), confluence: 38,
      volumeMl: 5, mediumId: 'dmem-hg', note: '转染分组：A1 对照，B1 si-EGFR。'
    });
    cHep.label = 'HepG2 · 6 孔 · A1/B1';

    var cK562 = culture({
      id: 'demo-k562', lineId: 'k562', projectId: pLung.id, vesselId: 'spinner-125',
      passage: 14, seededAt: at(5, 11, 0), lastFedAt: at(2, 11, 0), lastObservedAt: todayAgo(0.8),
      lastPassageAt: at(5, 11, 0), density: 6.2e5, viability: 94, volumeMl: 75,
      mediumId: 'f12k', note: '悬浮，维持 3–8×10⁵/mL。'
    });
    cK562.label = 'K562 · Spinner-125 #1';

    var cMcf = culture({
      id: 'demo-mcf', lineId: 'mcf7', projectId: pLung.id, vesselId: 'flask-t75',
      passage: 6, seededAt: at(16, 10, 0), lastFedAt: at(8, 10, 0), lastObservedAt: at(8, 10, 0),
      lastPassageAt: at(16, 10, 0), status: 'frozen', confluence: 85, endedAt: at(7, 16, 0),
      endReason: '冻存保种', note: '冻了 4 管，放 LN2-A / R2 / B3。'
    });
    cMcf.label = 'MCF-7 · T-75 #1';

    var entries = [];
    function add(daysAgo, h, m, type, cultureId, data, note, opts) {
      var c = cultureId ? st.cultures.filter(function (x) { return x.id === cultureId; })[0] : null;
      var e = {
        id: U.uid('ev'),
        at: daysAgo === 0 ? (opts && opts.atMs) || todayAgo(3) : at(daysAgo, h, m),
        type: type,
        cultureId: cultureId || '',
        lineId: c ? c.lineId : (opts && opts.lineId) || '',
        projectId: c ? c.projectId : (opts && opts.projectId) || '',
        title: '',
        note: note || '',
        data: data || {},
        fromReminder: (opts && opts.fromReminder) || '',
        demo: true,
        createdAt: now
      };
      entries.push(e);
      return e;
    }

    /* 两周内的操作，按时间顺序 */
    add(12, 10, 10, 'thaw', '', { lineId: 'a549', vesselId: 'flask-t75', passage: 10, createCulture: false }, '从液氮取 A549 P10 复苏。', { lineId: 'a549', projectId: pLung.id });
    add(11, 16, 20, 'feed', cA549.id, { mediumId: 'f12k', volumeMl: 12, confluence: 25 }, '', { fromReminder: 'feed' });
    add(10, 9, 40, 'observe', cA549.id, { confluence: 38 }, '贴壁良好，少量死细胞。');
    add(9, 15, 0, 'passage', cA549.id, { ratio: 3, vessels: 1, vesselId: 'flask-t75', keepParent: false, childIds: [cA549.id] }, '1:3 传代，P12。');
    add(8, 10, 0, 'feed', cMcf.id, { mediumId: 'dmem-hg', volumeMl: 12, confluence: 60 }, '');
    add(8, 10, 30, 'observe', cMcf.id, { confluence: 85 }, '已经很满，准备冻存。');
    add(7, 16, 0, 'freeze', cMcf.id, { vials: 4, cellsPerVial: 2e6, location: 'LN2-A / R2 / B3', cryo: '90% FBS + 10% DMSO', endCulture: true }, '冻 4 管，代次 P6。');
    add(6, 10, 20, 'thaw', cHela.id, { lineId: 'hela', vesselId: 'flask-t25', passage: 8, createCulture: false }, '复苏 HeLa P8，贴壁很快。', { lineId: 'hela', projectId: pMethod.id });
    add(6, 15, 10, 'observe', cHela.id, { confluence: 15 }, '');
    add(5, 11, 0, 'thaw', cK562.id, { lineId: 'k562', vesselId: 'spinner-125', passage: 14, createCulture: false }, 'K562 复苏，初始密度 2×10⁵/mL。', { lineId: 'k562', projectId: pLung.id });
    add(4, 15, 40, 'feed', cA549.id, { mediumId: 'f12k', volumeMl: 12, confluence: 55 }, '换液，顺便拍照。', { fromReminder: 'feed' });
    add(4, 9, 30, 'thaw', cSh.id, { lineId: 'shsy5y', vesselId: 'flask-t25', passage: 5, createCulture: false }, 'SH-SY5Y 复苏，准备做 RA 分化。', { lineId: 'shsy5y', projectId: pNeuro.id });
    add(3, 10, 20, 'feed', cHela.id, { mediumId: 'emem', volumeMl: 5, confluence: 40 }, '');
    add(3, 14, 0, 'treat', cSh.id, { name: '视黄酸 RA', concentration: '10 μM', duration: '持续' }, '开始 RA 分化，隔天补。');
    add(2, 10, 15, 'observe', cA549.id, { confluence: 82 }, '到了 80% 以上，计划明后天传代。');
    add(2, 10, 0, 'feed', cSh.id, { mediumId: 'dmemf12', volumeMl: 5, confluence: 38 }, '');
    add(2, 11, 0, 'feed', cK562.id, { mediumId: 'rpmi1640', volumeMl: 75 }, '补液，维持密度。');
    add(2, 17, 0, 'passage', cHep.id, { ratio: 4, vessels: 1, vesselId: 'plate-6', wells: ['A1', 'B1'], keepParent: false, childIds: [cHep.id] }, '铺 6 孔板，A1 对照 / B1 si-EGFR。');
    add(1, 9, 50, 'feed', cHep.id, { mediumId: 'dmem-hg', volumeMl: 5, confluence: 30 }, '');
    add(1, 14, 20, 'observe', cSh.id, { confluence: 45 }, '部分细胞开始出突起。');
    add(1, 16, 30, 'feed', cHela.id, { mediumId: 'emem', volumeMl: 5, confluence: 55 }, '换液，准备明天转染。', { fromReminder: 'feed' });
    add(1, 17, 10, 'count', cK562.id, { cellCount: 4.65e6, density: 6.2e5, perMl: true, viability: 94, method: '血球计数板' }, '密度 6.2×10⁵/mL，活率 94%。');

    /* 今天 */
    var e1 = add(0, 0, 0, 'observe', cHela.id, { confluence: 62 }, '形态正常，准备转染。', { atMs: todayAgo(3.2), fromReminder: 'observe' });
    var e2 = add(0, 0, 0, 'observe', cHep.id, { confluence: 38 }, 'B1 转染效率不错，对照也正常。', { atMs: todayAgo(2.1) });
    var e3 = add(0, 0, 0, 'count', cK562.id, { cellCount: 5.1e6, density: 6.8e5, perMl: true, viability: 95, method: '血球计数板' }, '密度涨到 6.8×10⁵/mL，明天该传代。', { atMs: todayAgo(1.2) });
    var e4 = add(0, 0, 0, 'note', '', {}, '培养箱 2 号门有点关不严，已报修。', { atMs: todayAgo(0.6), lineId: 'hela', projectId: pMethod.id });
    void e1; void e2; void e3; void e4;

    st.entries = entries.sort(function (a, b) { return a.at - b.at; });

    /* 冻存库存 */
    [
      ['hela', 8, 3, 'LN2-A / R1 / B2', now - 8 * DAY],
      ['a549', 12, 2, 'LN2-A / R1 / B4', now - 3 * DAY],
      ['shsy5y', 5, 2, 'LN2-B / R2 / A1', now - 4 * DAY],
      ['mcf7', 6, 4, 'LN2-A / R2 / B3', now - 7 * DAY]
    ].forEach(function (x) {
      st.vials.push({
        id: U.uid('vial'), lineId: x[0], passage: x[1], count: x[2], cellsPerVial: 2e6,
        location: x[3], frozenAt: x[4], medium: '90% FBS + 10% DMSO',
        note: x[0] === 'mcf7' ? '耐药保种' : '', demo: true
      });
    });

    /* 培养基批次 */
    st.mediaBatches = [
      { id: U.uid('mb'), mediumId: 'dmem-hg', lot: 'L240912', preparedAt: now - 6 * DAY, expiresAt: now + 24 * DAY, volumeMl: 450, note: '加 10% FBS + P/S', demo: true },
      { id: U.uid('mb'), mediumId: 'rpmi1640', lot: 'L240918', preparedAt: now - 3 * DAY, expiresAt: now + 27 * DAY, volumeMl: 380, note: 'A549 用', demo: true },
      { id: U.uid('mb'), mediumId: 'emem', lot: 'L240905', preparedAt: now - 12 * DAY, expiresAt: now + 18 * DAY, volumeMl: 200, note: 'HeLa 专用', demo: true }
    ];

    /* 自定义提醒 */
    st.reminders = [
      { id: U.uid('rem'), title: '预约共聚焦显微镜', note: '周五下午 2 点，拍 SH-SY5Y 突起', dueAt: at(-2, 14, 0), createdAt: now, doneAt: null, demo: true },
      { id: U.uid('rem'), title: '订 DMEM 高糖', note: '还剩约 450 mL，够一周', dueAt: at(-1, 10, 0), createdAt: now, doneAt: null, demo: true },
      { id: U.uid('rem'), title: '给培养箱换水盘', note: '周三例行', dueAt: at(3, 9, 0), createdAt: now, doneAt: null, demo: true }
    ];

    /* 几天的手写小结 */
    st.summaries[U.dateKey(at(1, 21, 0))] = {
      note: '今天把 HeLa 和 HepG2 都看了一遍。A549 已经 82%，明后天一定要传，不然又长过头。',
      updatedAt: now
    };
    st.summaries[U.dateKey(at(2, 21, 0))] = {
      note: '6 孔板铺得有点稀，B1 转染效率还要再看。',
      updatedAt: now
    };

    var out = S.normalize(st);
    S.state = prevState;
    return out;
  };

  Data.loadDemo = function () {
    var st = Data.demoState();
    if (!S.preview) S.backupNow();
    S.state = st;
    S.save();
    return st;
  };

  Data.clearDemo = function () {
    var st = S.state;
    st.cultures = st.cultures.filter(function (c) { return !c.demo; });
    st.entries = st.entries.filter(function (e) { return !e.demo; });
    st.vials = st.vials.filter(function (v) { return !v.demo; });
    st.mediaBatches = st.mediaBatches.filter(function (m) { return !m.demo; });
    st.reminders = st.reminders.filter(function (r) { return !r.demo; });
    st.projects = st.projects.filter(function (p) { return !p.demo; });
    st.settings.demo = false;
    S.save();
  };
})();
