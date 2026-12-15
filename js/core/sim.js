/* 细胞小屋 · 模拟引擎
   逻辑斯蒂生长 + 延迟期 + 培养基消耗 + pH 漂移 + 活力衰减 + 污染/老化事件
   参数全部来自 docs/domain-spec.md §10 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store;

  var SIM = {};

  /* ══════════════ 调参常数（domain-spec §10） ══════════════ */
  var C = {
    LAG_SEED_H: 8,            // 铺板后延迟
    LAG_THAW_H: 24,           // 复苏后适应期
    LAG_THAW_FULL_H: 48,      // 完全恢复
    CONTACT_KNEE: 0.65,       // 接触抑制拐点（仅用于展示参考）
    /* 接触抑制模型：dN/dt = μ·N·(1 − (N/Kg)^n)
       n 越大，刹车越集中在接近汇合时才发生 —— 这比经典逻辑斯蒂更贴近真实培养
       （细胞在 50% 汇合度时几乎不减速，80% 以后才明显变慢）。
       下面这两个常数是按 domain-spec §2.5 的实测区间标定的：
         1:2  → 1.5–2.0 天   （模型 1.46 天）
         1:5  → 2.5–3.0 天   （模型 3.06 天）
         1:10 → 3.5–4.5 天   （模型 4.39 天） */
    CONTACT_N: 2.6,
    OVERGROW_FACTOR: 1.08,    // 承载容量上限系数（>1 允许轻微过生长）
    PASSAGE_TRIGGER: 0.85,    // 传代触发汇合度
    FEED_INTERVAL_H: 72,      // 换液间隔
    MEDIUM_LIFE_H: 66,        // 满密度下培养基耗竭时间
    NUT_CRIT: 0.35,
    VIAB_CRIT: 50,
    MYCO_SLOWDOWN: 0.72,      // 支原体使生长速率降至 72%
    OUT_ALERT_MIN: 30,        // 离箱警报
    MAX_STEPS: 2000,
    STEP_H: 0.5,
    OFFLINE_CAP_H: 96,        // 关闭应用时最多补算 96 模拟小时
    CONTAM_CHECK_H: 6,        // 污染判定间隔
    CONTAM_BASE: 0.0008,      // 「真实」档下每次判定的基础概率
    /* 污染概率档位：真实记录实验数据时可以关掉，避免模拟事件污染真实记录 */
    CONTAM_RATE: { off: 0, low: 0.0004, realistic: 0.0008, high: 0.0025 }
  };
  SIM.CONST = C;

  /* ══════════════ 生长定律（模拟与预测共用同一个方程） ══════════════ */
  /** dN/dt = μ·N·(1 − (N/Kg)^n)，方括号钳制在 [-1,1] 防止数值发散 */
  SIM.dNdt = function (N, Kg, mu) {
    if (N <= 0 || mu <= 0) return 0;
    var r = N / Math.max(Kg, 1);
    var brake = 1 - Math.pow(r, C.CONTACT_N);
    return mu * N * U.clamp(brake, -1, 1);
  };
  /** 给定时刻的瞬时生长速率倍率（延迟期 / 营养 / 离箱 / 活力） */
  SIM.muFactor = function (culture, hoursFromNow) {
    var f = 1;
    var lag = SIM.lagRemain(culture) - (hoursFromNow || 0);
    if (lag > 0) f *= 0.12;
    if (culture.nutrition < 0.45) f *= U.clamp(culture.nutrition / 0.45, 0.03, 1);
    if (culture.viability < 70) f *= 0.3 + 0.7 * (culture.viability / 70);
    var ct = M.container(S.state, culture.containerId);
    if (ct && !M.isIncubator(ct.unitId)) f *= 0.15;
    return f;
  };

  SIM.SPEEDS = [
    { v: 0, label: '暂停', hint: '时间停止' },
    { v: 1, label: '实时', hint: '1 秒 = 1 秒，和现实同步（管理真实培养时用这个）' },
    { v: 600, label: '慢', hint: '1 秒 = 10 分钟' },
    { v: 3600, label: '快', hint: '1 秒 = 1 小时' },
    { v: 21600, label: '很快', hint: '1 秒 = 6 小时' },
    { v: 86400, label: '极速', hint: '1 秒 = 1 天' }
  ];

  /* ══════════════ 时间 ══════════════ */
  SIM.now = function () {
    var st = S.state; if (!st) return Date.now();
    if (st.settings.paused) return st.clock.epochSimMs;
    return st.clock.epochSimMs + (Date.now() - st.clock.epochRealMs) * st.settings.speed;
  };

  SIM._rebase = function () {
    var st = S.state, c = st.clock;
    c.epochSimMs = SIM.now();
    c.epochRealMs = Date.now();
  };

  SIM.setSpeed = function (v) {
    var st = S.state;
    SIM._rebase();
    st.settings.speed = v;
    st.settings.paused = (v === 0);
    st.clock.speed = v;
    st.clock.paused = st.settings.paused;
    st.lastTick = SIM.now();
    S.saveSoon();
    S.emit('clock', { speed: v });
  };
  SIM.togglePause = function () {
    var st = S.state;
    if (st.settings.paused) {
      SIM.setSpeed(st.settings.speed || 3600);
    } else {
      SIM._rebase();
      st.settings.paused = true;
      st.clock.paused = true;
      st.lastTick = SIM.now();
      S.saveSoon();
      S.emit('clock', { paused: true });
    }
  };
  SIM.isPaused = function () { return !!S.state.settings.paused; };

  /** 快进 n 模拟小时 */
  SIM.fastForward = function (hours) {
    var st = S.state;
    SIM._rebase();
    st.clock.epochSimMs += hours * U.MS_H;
    st.lastTick = Math.min(st.lastTick, SIM.now());
    var res = SIM.advance(true);
    S.saveSoon();
    S.emit('clock', { ff: hours });
    res.now = SIM.now();
    return res;
  };

  /** 开机补算：关闭应用期间最多补 96 模拟小时（真实时间模式不受限） */
  SIM.catchUp = function () {
    var st = S.state;
    var last = st.lastSeen || { realMs: st.createdAt, simMs: st.clock.epochSimMs };
    var realElapsed = Math.max(0, Date.now() - last.realMs);
    var speed = st.settings.speed || 3600;
    var simWanted = realElapsed * speed;
    var cap = Math.max(realElapsed, C.OFFLINE_CAP_H * U.MS_H);
    var simElapsed = Math.min(simWanted, cap);
    var st0 = SIM.now();
    st.clock.epochSimMs = st0 + simElapsed;
    st.clock.epochRealMs = Date.now();
    st.lastTick = st0;                    // 从上次离开的时刻开始积分
    var res = SIM.advance(true);
    res.offlineRealH = realElapsed / U.MS_H;
    res.offlineSimH = simElapsed / U.MS_H;
    res.capped = simWanted > cap + 1000;
    return res;
  };

  SIM.touch = function () {
    var st = S.state;
    st.lastSeen = { realMs: Date.now(), simMs: SIM.now() };
  };

  /* ══════════════ 承载容量与汇合度 ══════════════ */
  SIM.capacity = function (culture) {
    var st = S.state;
    var line = M.line(st, culture.lineId);
    var vt = M.vesselTypeOf(st, culture);
    if (line.growthMode === 'suspension' || vt.growthMode === 'suspension') {
      var maxD = line.maxDensityPerMl || 2.5e6;
      return maxD * Math.max(0.5, culture.volumeMl || vt.volumePerWellMl || vt.volumeMl);
    }
    return (line.rhoMax || 1e5) * (vt.areaCm2 || 25);
  };

  SIM.confluence = function (culture) {
    var K = SIM.capacity(culture);
    return K > 0 ? culture.cells / K : 0;
  };
  SIM.density = function (culture) {
    var st = S.state, vt = M.vesselTypeOf(st, culture);
    var line = M.line(st, culture.lineId);
    if (line.growthMode === 'suspension' || vt.growthMode === 'suspension') {
      return (culture.cells || 0) / Math.max(0.5, culture.volumeMl || vt.volumePerWellMl || vt.volumeMl);
    }
    return (culture.cells || 0) / (vt.areaCm2 || 25);
  };
  SIM.isSuspension = function (culture) {
    var st = S.state;
    var line = M.line(st, culture.lineId), vt = M.vesselTypeOf(st, culture);
    return line.growthMode === 'suspension' || vt.growthMode === 'suspension';
  };

  /** 延迟期剩余小时数 */
  SIM.lagRemain = function (culture, nowMs) {
    var now = nowMs == null ? SIM.now() : nowMs;
    var line = M.line(S.state, culture.lineId);
    var lagH = culture.origin === 'thaw' ? C.LAG_THAW_H : C.LAG_SEED_H;
    if (line.growthMode === 'suspension' && culture.origin !== 'thaw') lagH = 2;
    var elapsed = (now - culture.seededAt) / U.MS_H;
    return Math.max(0, lagH - elapsed);
  };

  /** 有效倍增时间（老化 + 支原体 + 营养惩罚后） */
  SIM.doublingTimeEff = function (culture) {
    var st = S.state;
    var line = M.line(st, culture.lineId);
    var Td = line.doublingTimeH || 24;
    var cap = line.maxPassage || st.settings.passageCapDefault || 30;
    if (culture.passage > cap) Td *= 1 + Math.min(2.0, (culture.passage - cap) * 0.09);
    if (culture.pdl > 60) Td *= 1 + Math.min(1.0, (culture.pdl - 60) * 0.02);
    if (culture.myco && culture.myco.result === 'positive') Td /= C.MYCO_SLOWDOWN;
    if (culture.nutrition < 0.45) Td *= 1 + (0.45 - culture.nutrition) * 1.6;
    if (culture.viability < 80) Td *= 1 + (80 - culture.viability) * 0.012;
    if (culture.contamination) Td *= 1.35;
    return Td;
  };

  /** 到目标汇合度还需多少小时。
      直接数值积分与模拟完全相同的微分方程，所以「预测」和「实际」永远一致。
      注意：这里刻意不调用 SIM.metrics()，否则会与 metrics 里的预测字段互相递归。 */
  SIM.hoursToConfluence = function (culture, target) {
    if (!culture || !culture.alive || culture.cells <= 0) return Infinity;
    target = U.clamp(target || C.PASSAGE_TRIGGER, 0.02, 0.985);
    var K = SIM.capacity(culture);
    if (!(K > 0)) return Infinity;
    var N = culture.cells, Nt = target * K;
    if (N >= Nt) return 0;

    /* 缓存：同一份培养物在细胞数/营养/活力没变时不必重算 */
    var key = Math.round(N) + '|' + target + '|' + Math.round(culture.nutrition * 100) + '|' + Math.round(culture.viability);
    if (culture._estKey === key) return culture._estVal;

    var mu = Math.log(2) / SIM.doublingTimeEff(culture);
    var Kg = K * C.OVERGROW_FACTOR;
    var t = 0, h = 0.5, maxT = 3000;
    while (N < Nt && t < maxT) {
      N += SIM.dNdt(N, Kg, mu * SIM.muFactor(culture, t)) * h;
      t += h;
      if (N <= 0) break;
    }
    var val = (t >= maxT) ? Infinity : t;
    culture._estKey = key;
    culture._estVal = val;
    return val;
  };

  /* ══════════════ pH ══════════════ */
  SIM.pH = function (culture) {
    var st = S.state, ct = M.container(st, culture.containerId);
    var inInc = ct ? M.isIncubator(ct.unitId) : true;
    var ph = 7.35;
    ph -= (1 - U.clamp(culture.nutrition, 0, 1)) * 0.78;
    if (!inInc) ph += 0.32;                                  // 离开 CO₂ 环境 → 偏碱
    var conf = SIM.confluence(culture);
    if (conf > 0.9) ph -= (conf - 0.9) * 0.6;
    if (culture.contamination) {
      var t = culture.contamination.type;
      if (t === 'bacteria') ph -= 0.95 * (culture.contamination.severity || 1);
      else if (t === 'yeast') ph -= 0.5 * (culture.contamination.severity || 1);
    }
    return U.clamp(ph, 6.2, 8.2);
  };

  /* ══════════════ 情绪 / 状态（驱动美术表情） ══════════════ */
  SIM.mood = function (culture, m) {
    if (!culture.alive) return 'dead';
    if (culture.contamination) return 'sick';
    if (culture.viability < C.VIAB_CRIT) return 'sick';
    if (m.confluence >= 1.0) return 'stressed';
    if (m.confluence >= 0.85) return 'crowded';
    if (culture.nutrition < C.NUT_CRIT) return 'hungry';
    if (m.lagRemainH > 0) return 'sleepy';
    if (culture.viability > 92 && culture.nutrition > 0.78 && m.confluence > 0.35 && m.confluence < 0.78) return 'proud';
    return 'happy';
  };

  var CONDITIONS = {
    lag: { key: 'lag', label: '适应中', color: 'blue', mood: 'sleepy' },
    growing: { key: 'growing', label: '生长良好', color: 'green', mood: 'happy' },
    thriving: { key: 'thriving', label: '状态极佳', color: 'teal', mood: 'proud' },
    confluent: { key: 'confluent', label: '已长满 · 建议传代', color: 'yellow', mood: 'crowded' },
    overgrown: { key: 'overgrown', label: '过度汇合', color: 'red', mood: 'stressed' },
    hungry: { key: 'hungry', label: '营养不足', color: 'orange', mood: 'hungry' },
    contaminated: { key: 'contaminated', label: '疑似污染', color: 'red', mood: 'sick' },
    senescent: { key: 'senescent', label: '细胞老化', color: 'purple', mood: 'stressed' },
    dying: { key: 'dying', label: '濒死', color: 'red', mood: 'sick' },
    dead: { key: 'dead', label: '已死亡', color: 'grey', mood: 'dead' },
    discarded: { key: 'discarded', label: '已丢弃', color: 'grey', mood: 'dead' }
  };
  SIM.CONDITIONS = CONDITIONS;

  SIM.condition = function (culture, m) {
    if (!culture.alive) return CONDITIONS.discarded;
    if (culture.cells <= 100 || culture.viability < 8) return CONDITIONS.dead;
    if (culture.contamination) return CONDITIONS.contaminated;
    if (culture.viability < 45) return CONDITIONS.dying;
    if (m.confluence >= 1.0) return CONDITIONS.overgrown;
    if (m.confluence >= C.PASSAGE_TRIGGER) return CONDITIONS.confluent;
    var line = M.line(S.state, culture.lineId);
    if (culture.passage > (line.maxPassage || 30)) return CONDITIONS.senescent;
    if (culture.nutrition < C.NUT_CRIT) return CONDITIONS.hungry;
    if (m.lagRemainH > 0) return CONDITIONS.lag;
    if (culture.viability > 92 && culture.nutrition > 0.78) return CONDITIONS.thriving;
    return CONDITIONS.growing;
  };

  /* ══════════════ 综合指标 ══════════════ */
  SIM.metrics = function (culture, nowMs) {
    var st = S.state;
    var now = nowMs == null ? SIM.now() : nowMs;
    var ct = M.container(st, culture.containerId);
    var vt = ct ? CC.Data.vesselById(ct.typeId) : CC.Data.vesselById('flask-t25');
    var line = M.line(st, culture.lineId);
    var K = SIM.capacity(culture);
    var conf = K > 0 ? culture.cells / K : 0;
    var susp = SIM.isSuspension(culture);
    var dens = SIM.density(culture);
    var ageH = (now - culture.seededAt) / U.MS_H;
    var sinceFedH = (now - culture.lastFedAt) / U.MS_H;
    var lagRemain = SIM.lagRemain(culture, now);
    var ph = SIM.pH(culture);
    var inInc = ct ? M.isIncubator(ct.unitId) : true;
    var outMin = inInc ? 0 : (culture.outOfIncubatorMs || 0) / 60000;

    var m = {
      culture: culture, container: ct, vesselType: vt, line: line,
      area: vt.areaCm2, capacity: K, cells: culture.cells,
      confluence: conf, density: dens, suspension: susp,
      ageH: ageH, sinceFedH: sinceFedH, lagRemainH: lagRemain,
      nutrition: culture.nutrition, viability: culture.viability, ph: ph,
      inIncubator: inInc, outMinutes: outMin,
      doublingTimeEff: 0, muEff: 0,
      pdlNow: (culture.pdl || 0) + Math.max(0, Math.log2(Math.max(culture.cells, 1) / Math.max(culture.countedCells || culture.cells, 1)))
    };
    m.doublingTimeEff = SIM.doublingTimeEff(culture);
    m.muEff = Math.log(2) / m.doublingTimeEff * (lagRemain > 0 ? 0.12 : 1);
    m.mood = SIM.mood(culture, m);
    m.condition = SIM.condition(culture, m);
    m.phInfo = CC.Data.pHColor(ph);
    m.mediumColor = m.phInfo.color;
    m.hoursTo85 = culture.alive ? SIM.hoursToConfluence(culture, C.PASSAGE_TRIGGER) : Infinity;
    m.hoursToFull = culture.alive ? SIM.hoursToConfluence(culture, 0.98) : Infinity;
    m.alerts = SIM.alerts(culture, m, now);
    m.alertLevel = m.alerts.some(function (a) { return a.level === 'danger'; }) ? 'danger'
      : (m.alerts.some(function (a) { return a.level === 'warn'; }) ? 'warn'
        : (m.alerts.length ? 'info' : 'none'));
    m.seed = culture.seed || U.hashStr(culture.id);
    return m;
  };

  /* ══════════════ 警报 ══════════════ */
  SIM.alerts = function (culture, m, nowMs) {
    var st = S.state, out = [], now = nowMs == null ? SIM.now() : nowMs;
    if (!culture.alive) return out;
    var line = M.line(st, culture.lineId);
    var cap = line.maxPassage || st.settings.passageCapDefault || 30;

    if (culture.contamination) out.push({ level: 'danger', key: 'contam', text: '疑似' + CONTAM_NAME[culture.contamination.type] + '污染', ico: 'bug' });
    if (culture.cells <= 1000) out.push({ level: 'danger', key: 'dead', text: '细胞数极低，可能已死亡', ico: 'warning' });
    if (culture.viability < C.VIAB_CRIT) out.push({ level: 'danger', key: 'viab', text: '活力 ' + Math.round(culture.viability) + '%，低于存活阈值', ico: 'warning' });
    if (m.confluence >= 1.12) out.push({ level: 'danger', key: 'over', text: '严重过度汇合，细胞开始脱落', ico: 'warning' });
    if (m.ph < 6.6) out.push({ level: 'danger', key: 'acid', text: '培养基严重变酸（pH ' + m.ph.toFixed(2) + '）', ico: 'drop' });
    if (!m.inIncubator && m.outMinutes > C.OUT_ALERT_MIN) out.push({ level: 'warn', key: 'out', text: '已离开培养箱 ' + Math.round(m.outMinutes) + ' 分钟', ico: 'incubator' });

    if (m.confluence >= C.PASSAGE_TRIGGER && m.confluence < 1.12) out.push({ level: 'warn', key: 'pass', text: '汇合度 ' + U.fmtPct(m.confluence) + '，该传代了', ico: 'passage' });
    if (m.confluence >= 1.0 && m.confluence < 1.12) out.push({ level: 'warn', key: 'full', text: '已经长满，再等会掉细胞', ico: 'warning' });
    if (m.sinceFedH > C.FEED_INTERVAL_H) out.push({ level: 'warn', key: 'feed', text: '距上次换液 ' + U.fmtDurShort(m.sinceFedH) + '，该换液了', ico: 'media' });
    if (culture.nutrition < 0.3) out.push({ level: 'warn', key: 'nut', text: '培养基营养仅剩 ' + U.fmtPct(culture.nutrition) , ico: 'drop' });
    if (m.ph > 7.75) out.push({ level: 'warn', key: 'alk', text: '培养基偏碱（pH ' + m.ph.toFixed(2) + '），检查 CO₂', ico: 'drop' });
    if (culture.passage > cap) out.push({ level: 'warn', key: 'pass-cap', text: '代次 P' + culture.passage + ' 已超建议上限 P' + cap, ico: 'warning' });

    var mycoDays = culture.myco.lastTestAt ? (now - culture.myco.lastTestAt) / 86400000 : null;
    if (culture.myco.result === 'positive') out.push({ level: 'danger', key: 'myco-pos', text: '支原体阳性，建议整系处理', ico: 'bug' });
    else if (mycoDays == null || mycoDays > st.settings.mycoplasmaIntervalDays) out.push({ level: 'warn', key: 'myco', text: mycoDays == null ? '从未做过支原体检测' : '支原体检测已逾期 ' + Math.round(mycoDays) + ' 天', ico: 'bug' });

    if (m.confluence >= 0.6 && m.confluence < C.PASSAGE_TRIGGER && culture.alive && !culture.contamination) {
      var h = SIM.hoursToConfluence(culture, C.PASSAGE_TRIGGER);
      if (isFinite(h) && h > 0) out.push({ level: 'info', key: 'forecast', text: '预计 ' + U.fmtDurShort(h) + '后达到传代汇合度', ico: 'clock' });
    }
    return out;
  };

  var CONTAM_NAME = { bacteria: '细菌', yeast: '酵母', fungus: '真菌', mycoplasma: '支原体', unknown: '未知' };
  SIM.CONTAM_NAME = CONTAM_NAME;

  /* ══════════════ 随机数（确定性，可重放） ══════════════
     用存档里的 rngState 做 xorshift32，而不是 Math.random()。
     好处：同一个存档在任何机器上重放会得到完全相同的结果，测试也稳定。 */
  SIM.rand = function () {
    var st = S.state;
    var x = (st.rngState || 2463534242) >>> 0;
    x ^= (x << 13); x >>>= 0;
    x ^= (x >>> 17);
    x ^= (x << 5); x >>>= 0;
    st.rngState = x >>> 0 || 2463534242;
    return st.rngState / 4294967296;
  };

  /* ══════════════ 推进 ══════════════ */
  /** 积分到当前模拟时刻。返回本次推进的摘要。 */
  SIM.advance = function (quiet) {
    var st = S.state;
    var now = SIM.now();
    var dtH = (now - st.lastTick) / U.MS_H;
    if (!(dtH > 0)) { st.lastTick = now; return { hours: 0, events: [] }; }
    var steps = Math.min(C.MAX_STEPS, Math.max(1, Math.ceil(dtH / C.STEP_H)));
    var h = dtH / steps;
    var newEvents = [];
    var alive = M.aliveCultures(st);

    for (var i = 0; i < steps; i++) {
      var stepNow = st.lastTick + (i + 1) * h * U.MS_H;
      for (var j = 0; j < alive.length; j++) {
        if (alive[j].alive) stepCulture(alive[j], h, stepNow, newEvents);
      }
      // 污染判定
      if (h > 0 && (i % Math.max(1, Math.round(C.CONTAM_CHECK_H / h))) === 0) {
        for (var k = 0; k < alive.length; k++) if (alive[k].alive) contamCheck(alive[k], h * (C.CONTAM_CHECK_H / h > 1 ? Math.round(C.CONTAM_CHECK_H / h) : 1), stepNow, newEvents);
      }
    }
    st.lastTick = now;
    SIM.touch();

    /* 注意：这里不广播事件，由调用方（Shell.tick / 快进）统一广播一次，避免重复弹通知 */
    return { hours: dtH, events: newEvents, steps: steps };
  };

  function stepCulture(cu, h, nowMs, newEvents) {
    var st = S.state;
    var ct = M.container(st, cu.containerId);
    var inInc = ct ? M.isIncubator(ct.unitId) : true;

    /* 离箱累积 */
    if (!inInc) cu.outOfIncubatorMs = (cu.outOfIncubatorMs || 0) + h * U.MS_H;
    else cu.outOfIncubatorMs = 0;

    /* 记录模式：不模拟生长，只跟踪时间。细胞状态由你手动记录的真实观察值决定。
       单个培养物也可以单独锁定（cu.locked）。 */
    if (cu.locked || st.settings.simulateGrowth === false) {
      var Kf = SIM.capacity(cu);
      var conff = Kf > 0 ? cu.cells / Kf : 0;
      if (conff >= C.PASSAGE_TRIGGER && !cu.flags.reachedPass && cu.alive) {
        cu.flags.reachedPass = 1;
        newEvents.push({ type: 'passage-due', level: 'warn', cultureId: cu.id, text: cuLabel(cu) + ' 汇合度 ' + U.fmtPct(conff) + '，可以传代了' });
      }
      if (conff < C.PASSAGE_TRIGGER) cu.flags.reachedPass = 0;
      if (conff >= 1.0 && !cu.flags.overgrown) {
        cu.flags.overgrown = 1;
        newEvents.push({ type: 'overgrown', level: 'warn', cultureId: cu.id, text: cuLabel(cu) + ' 已经长满' });
      }
      if (conff < 1.0) cu.flags.overgrown = 0;
      return;
    }

    var line = M.line(st, cu.lineId);
    var K = SIM.capacity(cu);
    var Kgrowth = K * C.OVERGROW_FACTOR;
    var lag = SIM.lagRemain(cu, nowMs);

    /* ── 生长（与 SIM.dNdt 同一方程） ── */
    var Td = SIM.doublingTimeEff(cu);
    var mu = Math.log(2) / Td;
    if (lag > 0) mu *= 0.12;
    if (!inInc) mu *= 0.15;                       // 工作台上几乎不生长
    /* 营养不足时生长速率按比例下降；耗尽时几乎完全停滞 */
    if (cu.nutrition < 0.45) mu *= U.clamp(cu.nutrition / 0.45, 0.03, 1);
    if (cu.viability < 70) mu *= 0.3 + 0.7 * (cu.viability / 70);
    var N = cu.cells;
    if (N > 0 && mu > 0) cu.cells = Math.max(0, N + SIM.dNdt(N, Kgrowth, mu) * h);

    /* ── 培养基营养消耗 ── */
    var load = U.clamp(cu.cells / Math.max(K, 1), 0, 1.6);
    var drain = (0.35 + 0.9 * load) / C.MEDIUM_LIFE_H;
    if (cu.contamination) drain *= 3.4;
    cu.nutrition = U.clamp(cu.nutrition - drain * h, 0, 1);

    /* ── 活力 ──
       标定：营养耗尽后细胞应在 2–4 天内逐渐死亡，而不是几小时内。
       所以下面所有速率都是「每小时百分比」的量级（1.5/h → 约 67 小时掉 100%）。 */
    var dV = 0;
    if (cu.nutrition < 0.3) dV += (0.3 - cu.nutrition) * 5;          // 0 → 1.5 %/h
    if (cu.cells > K) dV += Math.min(3, (cu.cells / K - 1) * 8);     // 过汇合脱落
    /* 污染：细菌/真菌/酵母是急性的（1–2 天致死）；支原体是慢性的，只是悄悄拖垮细胞 */
    if (cu.contamination) {
      var ctType = cu.contamination.type, sev = cu.contamination.severity || 1;
      dV += (ctType === 'mycoplasma' ? 0.25 : 4) * sev;
    }
    if (!inInc) dV += 0.8 + Math.min(3, (cu.outOfIncubatorMs / U.MS_H) * 0.5); // 离箱越久越糟
    if (lag > 0 && cu.origin === 'thaw') dV += 0.12;
    if (cu.viability > 0 && dV > 0) cu.viability = Math.max(0, cu.viability - dV * h);
    else if (cu.nutrition > 0.75 && cu.viability < 99 && !cu.contamination) cu.viability = Math.min(99, cu.viability + 0.35 * h);

    /* ── 过汇合脱落 ── */
    if (cu.cells > K) {
      var shed = (cu.cells - K) * 0.012 * h;
      cu.cells = Math.max(0, cu.cells - shed);
    }
    if (cu.viability < 5) cu.cells = Math.max(0, cu.cells - cu.cells * 0.05 * h);

    /* ── 支原体拖慢生长 ── */
    if (cu.myco.result === 'positive' && !cu.flags.mycoWarned) {
      cu.flags.mycoWarned = 1;
      newEvents.push({ type: 'alert', level: 'danger', text: cuLabel(cu) + ' 支原体阳性，生长明显变慢' });
    }

    /* ── 阈值事件（只报一次） ── */
    var conf = cu.cells / Math.max(K, 1);
    if (conf >= C.PASSAGE_TRIGGER && !cu.flags.reachedPass && cu.alive) {
      cu.flags.reachedPass = 1;
      newEvents.push({ type: 'passage-due', level: 'warn', cultureId: cu.id, text: cuLabel(cu) + ' 汇合度达到 ' + U.fmtPct(conf) + '，可以传代了' });
    }
    if (conf >= 1.0 && !cu.flags.overgrown) {
      cu.flags.overgrown = 1;
      newEvents.push({ type: 'overgrown', level: 'warn', cultureId: cu.id, text: cuLabel(cu) + ' 已经长满，再等会掉细胞' });
    }
    if (cu.nutrition < 0.25 && !cu.flags.hungry) {
      cu.flags.hungry = 1;
      newEvents.push({ type: 'hungry', level: 'warn', cultureId: cu.id, text: cuLabel(cu) + ' 培养基营养不足，该换液了' });
    }
    if (cu.nutrition > 0.6) { cu.flags.hungry = 0; }
    if (conf < C.PASSAGE_TRIGGER) { cu.flags.reachedPass = 0; cu.flags.overgrown = 0; }
    if (cu.cells <= 0 && cu.alive) {
      cu.alive = false; cu.discardedAt = nowMs; cu.discardReason = '细胞全部死亡';
      newEvents.push({ type: 'death', level: 'danger', cultureId: cu.id, text: cuLabel(cu) + ' 的细胞全部死亡了…' });
    }
  }

  function cuLabel(cu) {
    var st = S.state, ct = M.container(st, cu.containerId);
    var line = M.line(st, cu.lineId);
    return (ct ? ct.label : '器皿') + (cu.wellId ? '·' + cu.wellId : '') + ' 的 ' + line.name;
  }
  SIM.cultureLabel = function (cu) { return cuLabel(cu); };

  /* ── 污染判定 ── */
  function contamCheck(cu, hours, nowMs, newEvents) {
    if (cu.contamination) {
      cu.contamination.severity = Math.min(3, (cu.contamination.severity || 1) + hours / 60);
      return;
    }
    var st = S.state;
    var baseRate = C.CONTAM_RATE[st.settings.contamination];
    if (baseRate === undefined) baseRate = C.CONTAM_BASE;
    if (!baseRate) return;                       // 已关闭污染模拟
    var ct = M.container(st, cu.containerId);
    var line = M.line(st, cu.lineId);
    var p = baseRate * (hours / C.CONTAM_CHECK_H);
    if (ct && !M.isIncubator(ct.unitId)) p *= 2.4;
    if (cu.outOfIncubatorMs > 3600000) p *= 1.6;
    if (cu.nutrition < 0.3) p *= 1.7;
    var sinceFed = (nowMs - cu.lastFedAt) / U.MS_H;
    if (sinceFed > 120) p *= 1.6;
    var mycoDays = cu.myco.lastTestAt ? (nowMs - cu.myco.lastTestAt) / 86400000 : 999;
    if (mycoDays > st.settings.mycoplasmaIntervalDays) p *= 1.45;
    if (cu.myco.result === 'positive') p *= 2.2;
    if (cu.passage > (line.maxPassage || 30)) p *= 1.3;
    p *= (1 + (cu.flags.contamRoll || 0) * 0.0);

    if (SIM.rand() < p) {
      var r = SIM.rand(), type = 'bacteria';
      if (r > 0.85) type = 'mycoplasma';
      else if (r > 0.72) type = 'yeast';
      else if (r > 0.62) type = 'fungus';
      cu.contamination = { type: type, at: nowMs, severity: 1 };
      var inc = {
        id: U.uid('in'), at: nowMs, cultureId: cu.id, containerId: cu.containerId,
        lineId: cu.lineId, type: type, resolvedAt: null, note: ''
      };
      st.incidents.push(inc);
      newEvents.push({ type: 'contamination', level: 'danger', cultureId: cu.id, text: '⚠ ' + cuLabel(cu) + ' 疑似' + CONTAM_NAME[type] + '污染' });
      if (type === 'mycoplasma') { cu.myco.result = 'positive'; cu.myco.lastTestAt = nowMs; }
    }
  }

  /* ══════════════ 全局概览 ══════════════ */
  SIM.overview = function () {
    var st = S.state, now = SIM.now();
    var alive = M.aliveCultures(st);
    var all = alive.map(function (c) { return SIM.metrics(c, now); });
    var alerts = [];
    all.forEach(function (m) { m.alerts.forEach(function (a) { alerts.push({ m: m, a: a }); }); });
    return {
      now: now,
      cultures: all,
      alertList: alerts,
      dangerCount: alerts.filter(function (x) { return x.a.level === 'danger'; }).length,
      warnCount: alerts.filter(function (x) { return x.a.level === 'warn'; }).length,
      infoCount: alerts.filter(function (x) { return x.a.level === 'info'; }).length,
      needPassage: all.filter(function (m) { return m.confluence >= C.PASSAGE_TRIGGER; }).length,
      needFeed: all.filter(function (m) { return m.sinceFedH > C.FEED_INTERVAL_H; }).length,
      contaminated: all.filter(function (m) { return !!m.culture.contamination; }).length,
      totalCells: U.sum(all, function (m) { return m.cells; }),
      totalVolumeMl: U.sum(all, function (m) { return m.culture.volumeMl || 0; }),
      vesselCount: st.containers.length,
      lineCount: st.lines.length,
      vialCount: st.vials.length,
      occupiedSlots: st.containers.length
    };
  };

  CC.Sim = SIM;
})();
