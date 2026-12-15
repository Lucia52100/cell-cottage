/* 细胞小屋 · 示例实验室
   不是硬编码的假数据 —— 是真的把模拟跑一遍（20 天，含换液、传代、冻存），
   所以曲线、谱系、事件日志、统计全都是自洽的。 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, A = CC.Actions;

  var D = {};
  var DAY = 86400000;

  D.build = function () {
    var T0 = Date.now() - 20 * DAY;
    S.state = M.blankState();
    var st = S.state;

    st.settings.contamination = 'off';   // 示例实验室不要随机污染干扰
    st.settings.labName = '示例实验室';
    st.settings.operator = '小助手';
    st.settings.speed = 3600;
    st.settings.paused = false;
    st.createdAt = T0;
    st.clock = { epochSimMs: T0, epochRealMs: Date.now(), speed: 0, paused: true };
    st.settings.speed = 0; st.settings.paused = true;
    st.lastTick = T0;
    st.rngState = 20241016;

    /* 培养基：管够 */
    st.media = [];
    [['emem', 1200], ['dmem-hg', 900], ['rpmi1640', 800], ['f12k', 600], ['mccoy5a', 500]].forEach(function (x, i) {
      st.media.push({
        id: U.uid('md'), mediumId: x[0], lot: 'L' + (2500 + i * 13),
        preparedAt: T0 - i * DAY, volumeMl: x[1], expiresDays: 45, note: ''
      });
    });
    st.vials = [];

    /* 库里的冻存管 */
    [['hela', 5, 12.4, 2.0e6, 3], ['hek293t', 12, 24.8, 2.0e6, 2], ['a549', 8, 18.1, 1.5e6, 2],
     ['jurkat', 14, 26.0, 3.0e6, 2], ['mcf7', 6, 15.2, 1.5e6, 1], ['raw2647', 9, 20.3, 2.0e6, 1]
    ].forEach(function (x) {
      for (var i = 0; i < x[4]; i++) {
        st.vials.push(M.newVial(st, {
          lineId: x[0], passage: x[1], pdl: x[2], cellsPerVial: x[3], volumeMl: 1,
          frozenAt: T0 - (20 + i * 5) * DAY, viability: 88 + (i % 3) * 3,
          note: i === 0 ? '主工作库' : ''
        }));
      }
    });

    function at(daysFromStart) { return T0 + daysFromStart * DAY; }

    /** 在指定时刻复苏：先把时间拨到那一刻 */
    function thawAt(lineId, vesselTypeId, days, opts) {
      SIM.fastForward(Math.max(0, (at(days) - SIM.now()) / U.MS_H));
      var v = st.vials.filter(function (x) { return x.lineId === lineId; })[0];
      if (!v) return null;
      var line = M.line(st, lineId);
      var o = { vialId: v.id, vesselTypeId: vesselTypeId, count: 1, useWholeVial: true, mediumId: line.mediumId };
      for (var k in (opts || {})) o[k] = opts[k];
      var r = A.thaw(o);
      return r.ok ? r.cultures : null;
    }

    /** 在指定时刻传代 */
    function passAt(cultureIds, targets, days, ratio) {
      SIM.fastForward(Math.max(0, (at(days) - SIM.now()) / U.MS_H));
      var ids = cultureIds.filter(function (id) { return M.culture(st, id) && M.culture(st, id).alive; });
      if (!ids.length) return null;
      var p = A.passageMath(ids, targets);
      if (!p.ok) return null;
      var r = A.passage(p, { mediumId: M.line(st, p.lineId).mediumId, ratio: ratio });
      return r.ok ? r.cultures : null;
    }

    function feedAll(days) {
      SIM.fastForward(Math.max(0, (at(days) - SIM.now()) / U.MS_H));
      var ids = M.aliveCultures(st).map(function (c) { return c.id; });
      if (ids.length) A.feed(ids, {});
    }

    function freezeAt(cultureId, days, vials) {
      SIM.fastForward(Math.max(0, (at(days) - SIM.now()) / U.MS_H));
      var c = M.culture(st, cultureId);
      if (!c || !c.alive) return;
      A.freeze([cultureId], { vialsPerCulture: vials, cellsPerVial: 2e6, volumeMl: 1 });
    }

    /* ── 时间线 ─────────────────────────────────────────────
       按真实实验室的节奏走：每 3 天传一次代，中间换液，末尾补上多孔板与培养皿。
       这样生成出来的谱系、曲线、日志才是一个真实实验室该有的样子。 */

    /* 关键：一边推进一边采样历史，否则曲线图会是空的 */
    function advanceTo(days) {
      var target = T0 + days * DAY;
      var guard = 0;
      while (SIM.now() < target - 60000 && guard++ < 4000) {
        var stepH = Math.min(2, (target - SIM.now()) / U.MS_H);
        SIM.fastForward(stepH);
        CC.Stats.sample();
      }
    }

    /** 复苏一个细胞系 */
    function thawLine(lineId, vesselTypeId) {
      var v = st.vials.filter(function (x) { return x.lineId === lineId; })[0];
      if (!v) return null;
      var line = M.line(st, lineId);
      var r = A.thaw({
        vialId: v.id, vesselTypeId: vesselTypeId, count: 1, useWholeVial: true,
        mediumId: line.mediumId, operator: st.settings.operator
      });
      return r.ok ? r.cultures : null;
    }

    /** 全实验室换液 */
    function feedAll() {
      var ids = M.aliveCultures(st).map(function (c) { return c.id; });
      if (ids.length) A.feed(ids, {});
    }

    /** 一轮传代：每个在养的细胞系留 keep 瓶，其余按"实验结束"丢弃 */
    function passageRound(keep) {
      ['hela', 'hek293t', 'a549', 'jurkat', 'mcf7', 'raw2647'].forEach(function (lid) {
        var cs = M.aliveCultures(st).filter(function (c) { return c.lineId === lid && !c.wellId; });
        if (!cs.length) return;
        var line = M.line(st, lid);
        var src = cs[0];
        var vt = M.vesselTypeOf(st, src);
        var p = A.passageMath([src.id], [{ typeId: vt.id, count: keep }]);
        if (!p.ok) return;
        A.passage(p, { mediumId: line.mediumId, ratio: keep, operator: st.settings.operator });
        var rest = cs.slice(1).map(function (c) { return c.id; });
        if (rest.length) A.discard(rest, '实验结束，不再需要');
      });
    }

    /* 第 0–1.5 天：把四个常用系复苏起来 */
    advanceTo(0);    thawLine('hela', 'flask-t75');
    advanceTo(0.5);  thawLine('hek293t', 'flask-t75');
    advanceTo(1);    thawLine('jurkat', 'flask-t25');
    advanceTo(1.5);  thawLine('a549', 'flask-t75');

    /* 每 3 天传代，中间换液 —— 连续 6 轮 */
    [3, 6, 9, 12, 15].forEach(function (d) {
      advanceTo(d);      passageRound(3);
      advanceTo(d + 1);  feedAll();
    });

    /* 第 15 天：复苏慢生长的 MCF-7 与要用刮刀的 RAW 264.7，并冻两管 HeLa 备用 */
    advanceTo(15.3); thawLine('mcf7', 'flask-t75');
    advanceTo(15.6); thawLine('raw2647', 'flask-t25');
    advanceTo(16);   feedAll();
    advanceTo(16.4);
    var helaNow = M.aliveCultures(st).filter(function (c) { return c.lineId === 'hela'; });
    if (helaNow.length > 1) A.freeze([helaNow[1].id], { vialsPerCulture: 2, cellsPerVial: 2e6, volumeMl: 1 });

    /* 第 18 天：最后一轮传代，同时铺一块 6 孔板（只选内圈 4 个孔）和两个 10cm 皿 */
    advanceTo(18);
    passageRound(3);
    /* 一块 6 孔板里放两个不同的细胞系 —— 左边 HeLa，右边 A549，外圈留空做对照 */
    var helaSrc = M.aliveCultures(st).filter(function (c) { return c.lineId === 'hela' && !c.wellId; })[0];
    var plateId = null;
    if (helaSrc) {
      var r1 = A.addToPlate({
        typeId: 'plate-6', lineId: 'hela', sourceCultureId: helaSrc.id,
        wells: ['B2', 'B3'], density: 2.0e4, mediumId: 'emem', unitId: 'inc-a',
        notes: '药物梯度：左侧两孔 HeLa'
      });
      if (r1.ok) plateId = r1.container.id;
    }
    if (plateId) {
      var a549Src2 = M.aliveCultures(st).filter(function (c) { return c.lineId === 'a549' && !c.wellId; })[0];
      if (a549Src2) {
        A.addToPlate({
          containerId: plateId, lineId: 'a549', sourceCultureId: a549Src2.id,
          wells: ['A2', 'A3'], density: 2.0e4, mediumId: 'f12k',
          notes: '同一块板另外两孔铺 A549 做对比'
        });
      }
    }
    var a549Src = M.aliveCultures(st).filter(function (c) { return c.lineId === 'a549' && !c.wellId; })[0];
    if (a549Src) {
      var pd = A.passageMath([a549Src.id], [{ typeId: 'dish-100', count: 2 }], 0.28);
      if (pd.ok) A.passage(pd, { mediumId: 'f12k', harvestPct: 0.28, ratio: 3, notes: '准备做划痕实验' });
    }

    /* 第 19 天：大部分换液，故意留一两个不换 —— 待办清单里就有的看了 */
    advanceTo(19);
    var all = M.aliveCultures(st);
    A.feed(all.slice(0, Math.max(1, all.length - 3)).map(function (c) { return c.id; }), {});

    /* 走到真实的"现在" */
    advanceTo(20);

    /* ── 自定义培养基配方 ── */
    var cm = CC.Registry.addCustomMedia({
      name: 'HeLa 完全培养基',
      basalMediumId: 'emem', serumType: 'FBS', serumPct: 10,
      supplements: [
        { supplementId: 'pen-strep', name: '青链霉素 P/S', conc: '100 U/mL + 100 µg/mL' },
        { supplementId: 'glutamine', name: 'L-谷氨酰胺', conc: '2 mM' }
      ],
      note: '本实验室自制，4°C 存放 3 周内用完'
    });
    var cm2 = CC.Registry.addCustomMedia({
      name: '神经干细胞培养基',
      basalMediumId: 'dmemf12', serumType: 'none', serumPct: 0,
      supplements: [
        { supplementId: null, name: 'N2', conc: '1×' },
        { supplementId: null, name: 'B27', conc: '2%' },
        { supplementId: null, name: 'bFGF', conc: '20 ng/mL' },
        { supplementId: null, name: 'EGF', conc: '20 ng/mL' }
      ],
      note: '无血清，每 2 天半量换液'
    });

    /* ── 自建细胞系与分支：iPSC 下面派生两个克隆 ── */
    var tips = M.createLine(st, {
      name: 'T-iPSC', alias: 'T 克隆', species: '人', tissue: 'iPSC 单克隆 T3',
      parentLineId: 'ipsc', morphology: 'colony', color: '#a98cf0', accent: '#c9b8f8', accessory: 'crown',
      growthMode: 'adherent', doublingTimeH: 30, rhoMax: 1.0e5, mediumId: cm2.id,
      serumType: 'none', serumPct: 0, supplements: ['its'],
      splitMin: 6, splitMax: 10, seedDensity: 5.0e4, maxPassage: 40, bsl: 2, detachBy: 'edta',
      mediumChangePerWeek: 7, cryoDensity: 1.5e6, thawViability: 70,
      quirk: '团块传代，别吹成单细胞；每天换液；长过头会自发分化',
      personality: '一株脾气很好的多能干细胞，只要每天给它换液就很配合',
      notes: '2026 年 3 月自己挑的单克隆，工作库在液氮罐 A / R1 / B3'
    });
    var m6 = M.createLine(st, {
      name: 'M6-iPSC', alias: 'M6 克隆', species: '人', tissue: 'iPSC 单克隆 M6',
      parentLineId: 'ipsc', morphology: 'colony', color: '#8fe3d8', accent: '#c7f2ec', accessory: 'leaf',
      growthMode: 'adherent', doublingTimeH: 34, rhoMax: 9.0e4, mediumId: 'mtesr1',
      serumType: 'none', serumPct: 0, supplements: ['its'],
      splitMin: 6, splitMax: 12, seedDensity: 4.5e4, maxPassage: 45, bsl: 2, detachBy: 'edta',
      mediumChangePerWeek: 7, cryoDensity: 1.5e6, thawViability: 72,
      quirk: '比 T 克隆稍慢，但形态更整齐；同样怕长过头',
      personality: '和 T 克隆是姐妹株，动作慢半拍但更爱整齐',
      notes: '用于分化实验的备选克隆'
    });
    [tips, m6].forEach(function (l) {
      st.vials.push(M.newVial(st, {
        lineId: l.id, passage: 12, pdl: 30, cellsPerVial: 1.5e6, volumeMl: 1,
        frozenAt: at(10), viability: 78, note: '自建克隆的工作库'
      }));
    });

    /* 支原体检测：绝大多数做过，故意留最后两个没做，待办清单里就有这条提醒了 */
    var alc = M.aliveCultures(st);
    var tested = alc.slice(0, Math.max(0, alc.length - 2)).map(function (c) { return c.id; });
    if (tested.length) A.mycoplasmaTest(tested, 'negative', 'PCR (16S rRNA)');
    /* 再补一条观察记录与两次计数，日志和统计更真实 */
    if (alc.length) A.observe(alc[0].id, '形态舒展，无碎片，密度均匀');
    [alc[0], alc[Math.min(3, alc.length - 1)]].forEach(function (c) {
      if (!c) return;
      var conc = c.cells / Math.max(c.volumeMl, 0.5);
      A.count(c.id, { cellsPerMl: conc * 0.95, volumeMl: c.volumeMl, viability: Math.max(40, c.viability - 1), source: 'hemo' });
    });

    /* 恢复成"正在运行"的状态。按需求，默认与现实时间同步（1×）。 */
    st.settings.speed = 1;
    st.settings.paused = false;
    st.clock.epochSimMs = SIM.now();
    st.clock.epochRealMs = Date.now();
    st.clock.speed = 1;
    st.clock.paused = false;
    st.lastTick = SIM.now();
    st.lastSeen = { realMs: Date.now(), simMs: SIM.now() };
    CC.Stats.sample();

    S.save(true);
    S.log('system', '载入了示例实验室（20 天的培养历史）');
    S.emit('change', { reason: 'demo' });
    return { cultures: M.aliveCultures(st).length, vessels: st.containers.length, vials: st.vials.length };
  };

  CC.Demo = D;
})();
