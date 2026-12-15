/* 细胞小屋 · 领域动作
   复苏 / 传代 / 换液 / 计数 / 冻存 / 丢弃 / 支原体检测 / 移动器皿
   传代算式见 docs/domain-spec.md §5.2 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim;

  var A = {};

  /* ══════════════ 辅助 ══════════════ */
  A.volumeFor = function (typeId, wellCount) {
    var vt = CC.Data.vesselById(typeId);
    var n = wellCount == null ? (vt.wellCount || 1) : wellCount;
    return U.round(vt.volumePerWellMl * n, 1);
  };
  A.seedVolume = function (typeId) { return A.volumeFor(typeId); };

  /** 孔的排列（用于边缘孔判定） */
  A.isOuterWell = function (format, wellId) {
    var vt = CC.Data.vesselById(format);
    if (!vt.rows || !vt.cols) return false;
    var L = 'ABCDEFGHIJKLMNOP';
    var r = L.indexOf(String(wellId)[0]);
    var c = parseInt(String(wellId).slice(1), 10) - 1;
    return r === 0 || r === vt.rows - 1 || c === 0 || c === vt.cols - 1;
  };

  /** 消耗培养基库存（按配制日期 FIFO） */
  A.consumeMedium = function (state, mediumId, ml) {
    var batches = state.media.filter(function (b) { return b.mediumId === mediumId && b.volumeMl > 0; });
    batches = U.sortBy(batches, function (b) { return b.preparedAt; });
    var left = ml, used = [];
    for (var i = 0; i < batches.length && left > 0.01; i++) {
      var take = Math.min(batches[i].volumeMl, left);
      batches[i].volumeMl = U.round(batches[i].volumeMl - take, 1);
      left = U.round(left - take, 1);
      used.push({ lot: batches[i].lot, ml: U.round(take, 1) });
    }
    return { used: used, shortfall: U.round(left, 1) };
  };
  A.mediumStock = function (state, mediumId) {
    return U.round(U.sum(state.media.filter(function (b) { return b.mediumId === mediumId; }), function (b) { return b.volumeMl; }), 1);
  };

  /** 找一个可用位置：优先指定培养箱，其次另一个，最后工作台 */
  A.placeSlot = function (state, unitId) {
    var order = [unitId || 'inc-a', 'inc-a', 'inc-b', 'bench'];
    for (var i = 0; i < order.length; i++) {
      var u = M.unitById(order[i]);
      var loc = M.findFreeSlot(state, u.id);
      if (!M.slotOccupied(state, loc.unitId, loc.shelf, loc.slot)) return loc;
    }
    return M.findFreeSlot(state, 'bench');
  };

  A.removeContainerIfEmpty = function (state, containerId) {
    var cs = M.culturesIn(state, containerId);
    if (cs.length === 0) {
      state.containers = state.containers.filter(function (c) { return c.id !== containerId; });
      return true;
    }
    return false;
  };

  /* ═══════════════════════════════════════════════════════════
     复苏 THAW
     ═══════════════════════════════════════════════════════════ */

  /**
   * 建议器皿：让铺板密度最接近该系推荐值的器皿。
   * 默认只考虑培养瓶 —— 真实实验室复苏一管细胞，标准做法就是铺 T-25/T-75/T-175，
   * 培养皿一般留给特定实验。打分时对"密度低于推荐值"额外加罚，因为太稀会长得很慢。
   */
  A.suggestVessel = function (lineId, cells, kinds) {
    var line = M.line(S.state, lineId);
    var susp = line.growthMode === 'suspension';
    var seed = line.seedDensity || (susp ? 2e5 : 1.5e4);
    var useKinds = kinds || ['flask'];
    var best = null, bestScore = Infinity;
    CC.Data.VESSEL_LIST.forEach(function (id) {
      var vt = CC.Data.vesselById(id);
      if (useKinds.indexOf(vt.kind) < 0) return;
      if (!susp && vt.growthMode === 'suspension') return;
      var d = susp ? cells / vt.volumeMl : cells / vt.areaCm2;
      if (!isFinite(d) || d <= 0) return;
      var score = Math.abs(Math.log(d / seed)) + (d < seed ? 0.25 : 0);
      if (score < bestScore) { bestScore = score; best = id; }
    });
    /* 培养瓶都不合适时（细胞太多/太少），退一步允许培养皿 */
    if (bestScore > 1.0 && !kinds) return A.suggestVessel(lineId, cells, ['flask', 'dish']);
    return best || 'flask-t75';
  };

  /** 给定细胞数与器皿，算铺板密度 */
  A.densityFor = function (lineId, cells, typeId, wellCount) {
    var line = M.line(S.state, lineId);
    var vt = CC.Data.vesselById(typeId);
    var susp = line.growthMode === 'suspension' || vt.growthMode === 'suspension';
    var n = wellCount || vt.wellCount || 1;
    if (susp) return cells / (vt.volumePerWellMl * n);
    return cells / (vt.areaCm2 * n);
  };

  /**
   * o = { vialId, vesselTypeId, count, wells:[], density, useWholeVial, mediumId,
   *       volumePerVesselMl, unitId, operator, notes, spin }
   * useWholeVial 默认 true —— 真实的复苏操作就是整管铺板；
   * 关掉时才按 density 铺，多余细胞丢弃（会明确告知用户丢了多少）
   */
  A.thaw = function (o) {
    var st = S.state, now = SIM.now();
    var vial = M.vial(st, o.vialId);
    if (!vial) return { ok: false, error: '找不到这管细胞' };
    var line = M.ensureLine(st, vial.lineId, now);
    var vt = CC.Data.vesselById(o.vesselTypeId);
    var susp = line.growthMode === 'suspension' || vt.growthMode === 'suspension';
    var count = Math.max(1, o.count || 1);
    var wells = o.wells && o.wells.length ? o.wells : null;
    var units = wells ? wells.length : count * (vt.wellCount || 1);

    /* 复苏损失：离心法损失小，直接稀释法损失大 */
    var loss = o.spin === false ? 0.22 : 0.12;
    var usable = vial.cellsPerVial * (1 - loss);
    var viability = U.clamp(vial.viability - (o.spin === false ? 6 : 3), 20, 99);

    var targetArea = wells ? wells.length * vt.areaCm2 : count * vt.wellCount * vt.areaCm2;
    var targetVol = wells ? wells.length * vt.volumePerWellMl : count * vt.wellCount * vt.volumePerWellMl;
    var whole = o.useWholeVial !== false;
    var wanted = o.density || (susp ? (line.seedDensity || 2e5) : (line.seedDensity || 1.5e4));
    var need = susp ? wanted * targetVol : wanted * targetArea;

    /* 到底铺多少细胞 */
    var plated, leftover = 0;
    if (whole || usable <= need) {
      plated = usable;
      if (!whole && usable < need) leftover = 0;
    } else {
      plated = need;
      leftover = usable - need;     // 按密度铺时，多余的细胞丢弃
    }
    var actualDensity = susp ? plated / targetVol : plated / targetArea;

    var warnings = [];
    if (whole) {
      if (!susp && actualDensity > 6e4) warnings.push('整管铺进 ' + vt.short + ' 的密度是 ' + U.fmtDensity(actualDensity) +
        '，对该系偏高（推荐 ' + U.fmtDensity(line.seedDensity || 1.5e4) + '）。换大一号的器皿，或者改成按密度铺板');
      if (!susp && actualDensity < 5e3) warnings.push('整管铺进 ' + vt.short + ' 只有 ' + U.fmtDensity(actualDensity) + '，太稀了，会长得很慢');
      if (susp && actualDensity > 1.2e6) warnings.push('接种浓度 ' + U.fmtDensity(actualDensity, true) + ' 偏高，换大器皿或加大体积');
    } else {
      if (usable < need) warnings.push('这管可用 ' + U.fmtCells(usable) + ' 细胞，按 ' + U.fmtDensity(wanted, susp) +
        ' 铺不满所选器皿（需要 ' + U.fmtCells(need) + '），已按实际数量全铺进去');
      else if (leftover > 0) warnings.push('按密度铺板会用掉 ' + U.fmtCells(plated) + '，剩下 ' + U.fmtCells(leftover) +
        ' 个细胞无法回冻，只能丢弃');
    }
    if (vial.viability < 60) warnings.push('冻存活力偏低（' + Math.round(vial.viability) + '%），复苏后可能生长缓慢');

    var containers = [], cultures = [];
    if (wells) {
      var ct = M.newContainer(st, o.vesselTypeId, { unitId: o.unitId, location: A.placeSlot(st, o.unitId) });
      ct.label = vt.short + ' · ' + wells.length + '孔';
      st.containers.push(ct);
      containers.push(ct);
      var perWell = plated / wells.length;
      var volPerWell = o.volumePerWellMl || vt.volumePerWellMl;
      wells.forEach(function (w) {
        var cu = M.newCulture(st, {
          containerId: ct.id, wellId: w, lineId: line.id, passage: vial.passage, pdl: vial.pdl,
          cells: perWell, volumeMl: volPerWell, mediumId: o.mediumId,
          seededAt: now, viability: viability, origin: 'thaw', operator: o.operator, notes: o.notes
        });
        st.cultures.push(cu); cultures.push(cu);
      });
    } else {
      for (var i = 0; i < count; i++) {
        var c = M.newContainer(st, o.vesselTypeId, { unitId: o.unitId, location: A.placeSlot(st, o.unitId) });
        st.containers.push(c);
        containers.push(c);
        var cells = plated / count;
        var vol = o.volumePerVesselMl || vt.volumeMl;
        var cu2 = M.newCulture(st, {
          containerId: c.id, wellId: null, lineId: line.id, passage: vial.passage, pdl: vial.pdl,
          cells: cells, volumeMl: vol, mediumId: o.mediumId,
          seededAt: now, viability: viability, origin: 'thaw', operator: o.operator, notes: o.notes
        });
        st.cultures.push(cu2); cultures.push(cu2);
      }
    }

    /* 扣冻存管 */
    st.vials = st.vials.filter(function (v) { return v.id !== vial.id; });
    st.counters.thaws++;

    /* 培养基消耗 */
    var totalVol = U.sum(cultures, function (c) { return c.volumeMl; });
    var med = A.consumeMedium(st, o.mediumId, totalVol);

    S.log('thaw', '复苏 ' + line.name + ' P' + vial.passage + ' → ' + containers.length + ' 个器皿（' +
      U.fmtCells(plated) + ' 细胞，' + U.fmtDensity(actualDensity, susp) + '）' +
      (leftover > 0 ? '，丢弃 ' + U.fmtCells(leftover) : ''), {
      lineId: line.id, vialId: vial.id, containerIds: containers.map(function (c) { return c.id; }),
      cells: plated, density: actualDensity
    });
    M.completeQuest(st, 'thaw');
    S.saveSoon();
    S.emit('change', { reason: 'thaw' });
    return {
      ok: true, containers: containers, cultures: cultures, cells: plated, leftover: leftover,
      viability: viability, density: actualDensity, wholeVial: whole, warnings: warnings,
      mediumShortfall: med.shortfall,
      hoursTo85: cultures.length ? SIM.hoursToConfluence(cultures[0], 0.85) : 0,
      line: line, vesselType: vt
    };
  };

  /* ═══════════════════════════════════════════════════════════
     传代 PASSAGE
     ═══════════════════════════════════════════════════════════ */

  /**
   * 纯计算：给定来源与去向，算出所有数字（不修改状态）
   * sources: [cultureId]
   * targets: [{ typeId, count, wells:[...]|null }]
   * harvestPct: 0..1 从来源收获的比例
   */
  A.passageMath = function (sourceIds, targets, harvestPct) {
    var st = S.state;
    harvestPct = harvestPct == null ? 1 : harvestPct;
    var sources = sourceIds.map(function (id) { return M.culture(st, id); }).filter(Boolean);
    var out = {
      ok: false, sources: [], totalCells: 0, harvestedCells: 0, sourceArea: 0,
      targetArea: 0, dilution: 0, density: 0, suspension: false,
      perTarget: [], warnings: [], errors: [], lineId: null, nextPassage: 0,
      pdlAdded: 0, pdlBefore: 0, pdlAfter: 0, mediumMl: 0, cost: 0, containers: 0, wells: 0
    };
    if (!sources.length) { out.errors.push('请先选择来源器皿'); return out; }

    var lineIds = U.uniq(sources.map(function (c) { return c.lineId; }));
    if (lineIds.length > 1) out.errors.push('来源里混了 ' + lineIds.length + ' 个不同的细胞系，传代不能混在一起');
    out.lineId = lineIds[0];

    sources.forEach(function (c) {
      var vt = M.vesselTypeOf(st, c);
      var ct = M.container(st, c.containerId);
      out.sources.push({ culture: c, container: ct, vesselType: vt, cells: c.cells, area: vt.areaCm2 });
      out.totalCells += c.cells;
      out.sourceArea += vt.areaCm2;
    });
    out.harvestedCells = out.totalCells * harvestPct;
    var line = M.line(st, out.lineId);
    var first = sources[0];
    /* 多个来源代次/PDL 不同时取最保守的那个 */
    out.pdlBefore = 0;
    out.nextPassage = 0;
    sources.forEach(function (c) {
      if ((c.pdl || 0) > out.pdlBefore) out.pdlBefore = c.pdl || 0;
      if (c.passage + 1 > out.nextPassage) out.nextPassage = c.passage + 1;
    });
    out.suspension = (line.growthMode === 'suspension');

    /* 去向总面积 */
    var tgt = (targets || []).filter(function (t) { return t && t.count > 0 || (t.wells && t.wells.length); });
    if (!tgt.length) { out.errors.push('请选择细胞要传到哪里去'); return out; }

    tgt.forEach(function (t) {
      var vt = CC.Data.vesselById(t.typeId);
      var wells = t.wells && t.wells.length ? t.wells : null;
      var n = wells ? 1 : Math.max(1, t.count || 1);
      var perUnitWells = wells ? wells.length : (vt.wellCount || 1);
      var area = n * perUnitWells * vt.areaCm2;
      out.targetArea += area;
      out.containers += n;
      out.wells += n * perUnitWells;
      out.mediumMl += n * vt.volumePerWellMl * perUnitWells;
      out.cost += n * (vt.costUsd || 3);
      out.perTarget.push({
        typeId: t.typeId, vesselType: vt, count: n, wells: wells,
        areaEach: perUnitWells * vt.areaCm2, areaTotal: area,
        wellsPerUnit: perUnitWells
      });
    });

    if (out.targetArea <= 0) { out.errors.push('去向器皿面积算不出来，检查一下器皿类型'); return out; }

    out.density = out.harvestedCells / out.targetArea;
    out.dilution = out.targetArea / Math.max(out.sourceArea, 1);
    out.pdlAdded = Math.log2(Math.max(out.dilution, 0.0001));
    out.pdlAfter = out.pdlBefore + out.pdlAdded;

    out.perTarget.forEach(function (t) {
      t.cellsPerUnit = out.density * t.areaEach;
      t.cellsPerWell = out.density * t.vesselType.areaCm2;
      t.volumePerUnit = t.vesselType.volumePerWellMl * t.wellsPerUnit;
      t.hoursTo85 = SIM.hoursToConfluence(sources[0], 0.85) > 0
        ? estHours(out.density, line, out.suspension)
        : 0;
      t.hoursTo85 = estHours(out.density, line, out.suspension);
    });
    out.mediumCost = out.mediumMl * 0.055;
    out.totalCost = out.cost + out.mediumCost;

    /* ── 警告 ── */
    var cap = line.maxPassage || st.settings.passageCapDefault || 30;
    var dens = out.suspension ? out.density : out.density;
    if (!out.suspension) {
      if (dens < 3e3) out.warnings.push({ level: 'danger', text: '铺板密度只有 ' + U.fmtDensity(dens) + '，太稀了 —— 细胞会长得很慢，还可能长不起来。建议 ≥5×10³/cm²' });
      else if (dens < 8e3) out.warnings.push({ level: 'warn', text: '铺板密度偏低（' + U.fmtDensity(dens) + '），维持培养常用 1–3×10⁴/cm²' });
      if (dens > 6e4) out.warnings.push({ level: 'warn', text: '铺板密度偏高（' + U.fmtDensity(dens) + '），很快就又要传代了，也浪费细胞' });
    } else {
      if (dens < 5e4) out.warnings.push({ level: 'warn', text: '悬浮细胞接种密度偏低（' + U.fmtDensity(dens, true) + '），常用 1–5×10⁵/mL' });
      if (dens > 1.2e6) out.warnings.push({ level: 'warn', text: '悬浮细胞接种密度偏高（' + U.fmtDensity(dens, true) + '）' });
    }
    if (Math.abs(out.dilution - 1) < 0.12) out.warnings.push({ level: 'danger', text: '目标总面积和来源几乎一样（稀释倍数 ' + U.round(out.dilution, 2) + '），这等于没传代 —— 细胞密度一点没变' });
    if (out.nextPassage > cap) out.warnings.push({ level: 'warn', text: '传下去就是 P' + out.nextPassage + '，超过该系建议上限 P' + cap + '，考虑重新复苏一支低代次的' });
    if (out.harvestedCells < 20000) out.warnings.push({ level: 'warn', text: '收获细胞只有 ' + U.fmtCells(out.harvestedCells) + '，操作损失占比会很大' });
    if (out.harvestedCells / Math.max(out.wells, 1) < 500 && out.wells > 12) out.warnings.push({ level: 'warn', text: '平均每孔只有 ' + Math.round(out.harvestedCells / out.wells) + ' 个细胞，做检测可能不够' });

    /* 边缘孔效应 */
    out.perTarget.forEach(function (t) {
      if (!t.wells) return;
      var outer = t.wells.filter(function (w) { return A.isOuterWell(t.typeId, w); });
      if (outer.length) out.warnings.push({ level: 'info', text: t.vesselType.short + ' 的 ' + outer.length + ' 个选中孔在最外圈（' + outer.slice(0, 6).join('、') + (outer.length > 6 ? '…' : '') + '），做定量检测时有边缘蒸发效应，建议外圈只加培养基做护城河' });
    });
    /* 悬浮细胞铺到处理板 */
    if (out.suspension && out.perTarget.some(function (t) { return t.vesselType.kind === 'plate' && t.vesselType.surface === 'TC-treated'; })) {
      out.warnings.push({ level: 'info', text: line.name + ' 是悬浮细胞，用 TC 处理板也能长，但换液和收样会麻烦；低吸附/圆底板更合适' });
    }
    /* 来源太稀 */
    sources.forEach(function (c) {
      var conf = SIM.confluence(c);
      if (conf < 0.4) out.warnings.push({ level: 'warn', text: (M.container(st, c.containerId) || {}).label + ' 汇合度只有 ' + U.fmtPct(conf) + '，现在传代收获的细胞会很少' });
    });
    if (out.totalCells < 10000) out.warnings.push({ level: 'danger', text: '来源合计只有 ' + U.fmtCells(out.totalCells) + ' 个细胞，太少了，建议再养几天' });

    out.ok = out.errors.length === 0;
    return out;
  };

  /** 由铺板密度反推长到 85% 需要多久。
      用与模拟引擎完全相同的微分方程做数值积分，保证向导里的预测和实际生长一致。 */
  function estHours(density, line, susp) {
    var mu = Math.log(2) / (line.doublingTimeH || 24);
    var K = susp ? (line.maxDensityPerMl || 2.5e6) : (line.rhoMax || 1e5);
    var Kg = K * SIM.CONST.OVERGROW_FACTOR;
    var N = Math.max(density, K * 0.002), Nt = 0.85 * K;
    if (N >= Nt) return 0;
    var t = SIM.CONST.LAG_SEED_H, h = 0.5, maxT = 3000;
    while (N < Nt && t < maxT) { N += SIM.dNdt(N, Kg, mu) * h; t += h; }
    return t >= maxT ? Infinity : t;
  }
  A.estHoursToConfluence = estHours;

  /** 执行传代 */
  /** 来源器皿的显示名（器皿可能已被移除，必须兜底） */
  function sourceLabel(src) {
    if (!src) return null;
    var ct = src.container || M.container(S.state, src.culture && src.culture.containerId);
    var name = ct ? ct.label : '（已移除的器皿）';
    return name + (src.culture && src.culture.wellId ? '·' + src.culture.wellId : '');
  }

  A.passage = function (plan, opts) {
    opts = opts || {};
    var st = S.state, now = SIM.now();
    if (!plan || !plan.ok) return { ok: false, error: (plan && plan.errors && plan.errors[0]) || '方案不完整' };
    var parentLabel = sourceLabel(plan.sources[0]);
    var line = M.ensureLine(st, plan.lineId, now);
    var sourceIds = plan.sources.map(function (s) { return s.culture.id; });
    var created = [], containers = [];
    var pct = opts.harvestPct == null ? 1 : opts.harvestPct;

    /* 收获：扣掉来源细胞 */
    plan.sources.forEach(function (s) {
      var c = M.culture(st, s.culture.id);
      if (!c) return;
      var take = c.cells * pct;
      c.cells = Math.max(0, c.cells - take);
      if (c.cells < 200) {
        c.alive = false; c.discardedAt = now; c.discardReason = '已传代（收获后剩余 ' + Math.round(c.cells) + ' 个）';
      }
      c.countedCells = c.cells;
      c.lastCountAt = now;
    });

    /* 新建去向 */
    plan.perTarget.forEach(function (t) {
      var vt = t.vesselType;
      if (t.wells) {
        var ct = M.newContainer(st, t.typeId, { unitId: opts.unitId, location: A.placeSlot(st, opts.unitId) });
        ct.label = vt.short + ' · ' + t.wells.length + '孔';
        ct.createdFrom = sourceIds[0] || null;
        st.containers.push(ct); containers.push(ct);
        var vol = opts.volumePerWellMl || vt.volumePerWellMl;
        t.wells.forEach(function (w) {
          var cu = M.newCulture(st, {
            containerId: ct.id, wellId: w, lineId: plan.lineId,
            passage: plan.nextPassage, pdl: plan.pdlAfter,
            cells: t.cellsPerWell, volumeMl: vol, mediumId: opts.mediumId,
            seededAt: now, viability: opts.viability == null ? 95 : opts.viability,
            origin: 'passage', parentCultureId: sourceIds[0] || null,
            parentLabel: parentLabel,
            splitRatio: opts.ratio || null, splitDilution: plan.dilution,
            operator: opts.operator, notes: opts.notes
          });
          st.cultures.push(cu); created.push(cu);
        });
      } else {
        for (var i = 0; i < t.count; i++) {
          var c2 = M.newContainer(st, t.typeId, { unitId: opts.unitId, location: A.placeSlot(st, opts.unitId) });
          c2.createdFrom = sourceIds[0] || null;
          st.containers.push(c2); containers.push(c2);
          var cu2 = M.newCulture(st, {
            containerId: c2.id, wellId: null, lineId: plan.lineId,
            passage: plan.nextPassage, pdl: plan.pdlAfter,
            cells: t.cellsPerUnit, volumeMl: opts.volumePerUnitMl || vt.volumeMl,
            mediumId: opts.mediumId, seededAt: now,
            viability: opts.viability == null ? 95 : opts.viability,
            origin: 'passage', parentCultureId: sourceIds[0] || null,
            parentLabel: parentLabel,
            splitRatio: opts.ratio || null, splitDilution: plan.dilution,
            operator: opts.operator, notes: opts.notes
          });
          st.cultures.push(cu2); created.push(cu2);
        }
      }
    });

    /* 培养基消耗 */
    var totalVol = U.sum(created, function (c) { return c.volumeMl; });
    var med = A.consumeMedium(st, opts.mediumId, totalVol);

    /* 清理空器皿 */
    sourceIds.forEach(function (cid) {
      var cu = M.culture(st, cid);
      if (cu && !cu.alive) A.removeContainerIfEmpty(st, cu.containerId);
    });

    st.counters.passages++;
    S.log('passage', '传代 ' + line.name + ' P' + (plan.nextPassage - 1) + ' → P' + plan.nextPassage +
      '（1:' + U.round(plan.dilution, 1) + '，' + U.fmtCells(plan.harvestedCells) + ' 细胞 → ' +
      containers.length + ' 个器皿 / ' + created.length + ' 份培养）', {
      lineId: plan.lineId, from: sourceIds, to: containers.map(function (c) { return c.id; }),
      dilution: plan.dilution, cells: plan.harvestedCells, density: plan.density
    });
    M.completeQuest(st, 'passage');
    if (created.some(function (c) { return c.wellId; })) M.completeQuest(st, 'plate');
    S.saveSoon();
    S.emit('change', { reason: 'passage' });
    return {
      ok: true, cultures: created, containers: containers, plan: plan,
      mediumShortfall: med.shortfall, totalVolumeMl: totalVol
    };
  };

  /* ═══════════════════════════════════════════════════════════
     换液 FEED
     ═══════════════════════════════════════════════════════════ */
  A.feed = function (cultureIds, o) {
    o = o || {};
    var st = S.state, now = SIM.now();
    var done = [], totalVol = 0;
    cultureIds.forEach(function (id) {
      var c = M.culture(st, id);
      if (!c || !c.alive) return;
      var vt = M.vesselTypeOf(st, c);
      var vol = o.volumeMl || c.volumeMl || vt.volumePerWellMl;
      /* 换液：营养恢复，代谢废物清掉 */
      c.volumeMl = vol;
      c.lastFedAt = now;
      c.nutrition = 1;
      c.viability = Math.min(99, c.viability + 1.5);
      totalVol += vol;
      done.push(c);
    });
    var med = A.consumeMedium(st, o.mediumId, totalVol);
    if (done.length) {
      st.counters.feeds += done.length;
      S.log('feed', '换液：' + done.length + ' 个培养物，共 ' + U.round(totalVol, 1) + ' mL', { ids: cultureIds, volumeMl: totalVol });
      M.completeQuest(st, 'feed');
      S.saveSoon();
      S.emit('change', { reason: 'feed' });
    }
    return { ok: done.length > 0, count: done.length, volumeMl: U.round(totalVol, 1), mediumShortfall: med.shortfall };
  };

  /* ═══════════════════════════════════════════════════════════
     计数 COUNT（血球计数板）
     ═══════════════════════════════════════════════════════════ */
  /** 由计数板数据算浓度 */
  A.hemocytometer = function (o) {
    var squares = Math.max(1, o.squares || 4);
    var total = Math.max(0, o.total || 0);
    var dilution = o.dilution || 1;
    var conc = (total / squares) * 1e4 * dilution;   // cells/mL
    return { cellsPerMl: conc, viablePct: o.viablePct == null ? null : o.viablePct };
  };

  A.count = function (cultureId, o) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c || !c.alive) return { ok: false, error: '培养物不存在' };
    var conc = o.cellsPerMl;
    var vol = o.volumeMl == null ? c.volumeMl : o.volumeMl;
    var cells = o.totalCells != null ? o.totalCells : conc * vol;
    var before = c.cells;
    c.cells = Math.max(0, cells);
    c.volumeMl = vol;
    if (o.viability != null) c.viability = U.clamp(o.viability, 0, 99);
    c.countedCells = c.cells;
    c.lastCountAt = now;
    c.lastCountSource = o.source || 'manual';
    st.counters.counts++;
    var ratio = before > 0 ? cells / before : 1;
    S.log('count', '计数：' + (M.container(st, c.containerId) || {}).label + ' → ' + U.fmtCells(cells) + ' 细胞' +
      (o.viability != null ? '，活力 ' + Math.round(o.viability) + '%' : '') +
      '（理论值 ' + U.fmtCells(before) + '，实测/理论 = ' + U.round(ratio, 2) + '）', { cultureId: cultureId, cells: cells, measured: true });
    M.completeQuest(st, 'count');
    S.saveSoon();
    S.emit('change', { reason: 'count' });
    return { ok: true, cells: cells, before: before, ratio: ratio, viability: c.viability };
  };

  /* ═══════════════════════════════════════════════════════════
     冻存 FREEZE
     ═══════════════════════════════════════════════════════════ */
  A.freeze = function (cultureIds, o) {
    o = o || {};
    var st = S.state, now = SIM.now();
    var perVial = o.cellsPerVial || 2e6;
    var made = [], warnings = [];
    cultureIds.forEach(function (id) {
      var c = M.culture(st, id);
      if (!c || !c.alive) return;
      var avail = c.cells;
      /* 管数：用户指定优先；否则按可用细胞数自动算（这也是真实做法） */
      var n = o.vialsPerCulture
        ? Math.max(1, o.vialsPerCulture)
        : Math.max(1, Math.floor(avail / perVial));
      if (avail < perVial * 0.85) {
        warnings.push((M.container(st, c.containerId) || {}).label + ' 只有 ' + U.fmtCells(avail) +
          ' 细胞，不够一管 ' + U.fmtCells(perVial) + '，已按实际数量冻了 1 管');
      }
      var each = Math.min(perVial, avail / n);
      var lossFactor = 0.9;   // 冻存过程损失约 10%
      for (var i = 0; i < n; i++) {
        var v = M.newVial(st, {
          lineId: c.lineId, passage: c.passage, pdl: c.pdl, cellsPerVial: each * lossFactor,
          volumeMl: o.volumeMl || 1, frozenAt: now,
          viability: U.clamp(c.viability * 0.92, 30, 95),
          cryo: o.cryo || '10% DMSO + 90% FBS',
          sourceCultureId: c.id, note: o.note || ''
        });
        st.vials.push(v); made.push(v);
      }
      c.cells = Math.max(0, avail - each * n);
      c.countedCells = c.cells;
      c.lastCountAt = now;
      if (c.cells < 200) { c.alive = false; c.discardedAt = now; c.discardReason = '已冻存'; }
    });
    if (made.length) {
      st.counters.freezes += made.length;
      var line = M.line(st, made[0].lineId);
      S.log('freeze', '冻存 ' + made.length + ' 管 ' + line.name + '（每管 ' + U.fmtCells(made[0].cellsPerVial) + '，' + made[0].cryo + '）', {
        vials: made.map(function (v) { return v.id; })
      });
      M.completeQuest(st, 'freeze');
      cultureIds.forEach(function (id) {
        var cu = M.culture(st, id);
        if (cu && !cu.alive) A.removeContainerIfEmpty(st, cu.containerId);
      });
      S.saveSoon();
      S.emit('change', { reason: 'freeze' });
    }
    return { ok: made.length > 0, vials: made, warnings: warnings };
  };

  /* ═══════════════════════════════════════════════════════════
     支原体检测
     ═══════════════════════════════════════════════════════════ */
  A.mycoplasmaTest = function (cultureIds, result, method) {
    var st = S.state, now = SIM.now();
    var n = 0;
    cultureIds.forEach(function (id) {
      var c = M.culture(st, id);
      if (!c || !c.alive) return;
      c.myco = { lastTestAt: now, result: result, method: method || 'PCR (16S rRNA)' };
      n++;
      if (result === 'positive') {
        st.incidents.push({ id: U.uid('in'), at: now, cultureId: c.id, containerId: c.containerId, lineId: c.lineId, type: 'mycoplasma', resolvedAt: null, note: '支原体检测阳性' });
      }
    });
    if (n) {
      st.counters.myco += n;
      S.log('myco', '支原体检测：' + n + ' 个样本，结果 ' + (result === 'positive' ? '阳性 ⚠' : '阴性 ✓'), { ids: cultureIds, result: result });
      M.completeQuest(st, 'myco');
      S.saveSoon();
      S.emit('change', { reason: 'myco' });
    }
    return { ok: n > 0, count: n, result: result };
  };

  /* ═══════════════════════════════════════════════════════════
     丢弃 / 观察 / 移动
     ═══════════════════════════════════════════════════════════ */
  A.discard = function (cultureIds, reason, opts) {
    opts = opts || {};
    var st = S.state, now = SIM.now(), n = 0, cids = [];
    cultureIds.forEach(function (id) {
      var c = M.culture(st, id);
      if (!c || !c.alive) return;
      c.alive = false;
      c.discardedAt = now;
      c.discardReason = reason || '手动丢弃';
      cids.push(c.containerId);
      n++;
    });
    if (opts.alsoVial !== false) { /* 可选：同时清空该系冻存管 */ }
    if (n) {
      st.counters.discarded += n;
      S.log('discard', '丢弃 ' + n + ' 个培养物：' + (reason || '未说明原因'), { ids: cultureIds, reason: reason });
      U.uniq(cids).forEach(function (cid) { A.removeContainerIfEmpty(st, cid); });
      S.saveSoon();
      S.emit('change', { reason: 'discard' });
    }
    return { ok: n > 0, count: n };
  };

  A.observe = function (cultureId, note) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c) return { ok: false };
    c.notes = note;
    c.lastObservedAt = now;
    S.log('observe', '观察记录：' + (M.container(st, c.containerId) || {}).label + ' — ' + (note || '（无备注）'), { cultureId: cultureId });
    M.completeQuest(st, 'observe');
    S.saveSoon();
    S.emit('change', { reason: 'observe' });
    return { ok: true };
  };

  A.moveContainer = function (containerId, unitId, shelf, slot) {
    var st = S.state;
    var ct = M.container(st, containerId);
    if (!ct) return { ok: false, error: '器皿不存在' };
    var occ = M.slotOccupied(st, unitId, shelf, slot, containerId);
    if (occ) return { ok: false, error: '那个位置已经被「' + occ.label + '」占了' };
    var from = M.unitById(ct.unitId).name + ' ' + ct.shelf + ' 层';
    ct.unitId = unitId; ct.shelf = shelf; ct.slot = slot;
    var to = M.unitById(unitId).name + ' ' + shelf + ' 层';
    S.log('move', '移动器皿：' + ct.label + ' ' + from + ' → ' + to, { containerId: containerId });
    S.saveSoon();
    S.emit('change', { reason: 'move' });
    return { ok: true };
  };

  A.renameContainer = function (containerId, label) {
    var st = S.state, ct = M.container(st, containerId);
    if (!ct) return { ok: false };
    ct.label = String(label || '').slice(0, 40) || ct.label;
    S.saveSoon(); S.emit('change', { reason: 'rename' });
    return { ok: true };
  };

  /** 拆掉一个空器皿 */
  A.removeContainer = function (containerId) {
    var st = S.state;
    if (M.culturesIn(st, containerId).length) return { ok: false, error: '这个器皿上还有活着的培养物' };
    st.containers = st.containers.filter(function (c) { return c.id !== containerId; });
    S.saveSoon(); S.emit('change', { reason: 'removeContainer' });
    return { ok: true };
  };

  /* ═══════════════════════════════════════════════════════════
     培养基批次
     ═══════════════════════════════════════════════════════════ */
  A.addMediumBatch = function (o) {
    var st = S.state, now = SIM.now();
    var b = {
      id: U.uid('md'), mediumId: o.mediumId, lot: o.lot || ('L' + Math.floor(Math.random() * 9000 + 1000)),
      preparedAt: o.preparedAt || now, volumeMl: o.volumeMl || 500,
      expiresDays: o.expiresDays || 28, note: o.note || ''
    };
    st.media.push(b);
    S.log('medium', '新配培养基：' + (CC.Registry.medium(o.mediumId).name) + ' ' + b.volumeMl + ' mL（批次 ' + b.lot + '）', { batchId: b.id });
    S.saveSoon(); S.emit('change', { reason: 'medium' });
    return b;
  };
  A.removeMediumBatch = function (id) {
    var st = S.state;
    st.media = st.media.filter(function (b) { return b.id !== id; });
    S.saveSoon(); S.emit('change', { reason: 'medium' });
    return { ok: true };
  };
  A.mediumExpired = function (b, nowMs) {
    var now = nowMs == null ? SIM.now() : nowMs;
    return (now - b.preparedAt) / 86400000 > b.expiresDays;
  };

  /* ═══════════════════════════════════════════════════════════
     手动修正实测值 —— 管理真实培养时最重要的一件事：
     模拟出来的数字只是估算，你眼睛看到的汇合度、数出来的细胞数才是真的。
     ═══════════════════════════════════════════════════════════ */
  /**
   * o = { confluence, cells, viability, nutrition, passage, pdl,
   *       lastFedAt, volumeMl, mediumId, notes, locked, seededAt, source }
   * 只传你要改的字段，其余保持不变。
   */
  A.editCulture = function (cultureId, o) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c) return { ok: false, error: '培养物不存在' };
    o = o || {};

    var before = {
      cells: c.cells, confluence: SIM.confluence(c), viability: c.viability,
      nutrition: c.nutrition, passage: c.passage, pdl: c.pdl,
      volumeMl: c.volumeMl, mediumId: c.mediumId, locked: !!c.locked
    };
    var changes = [];
    var K = SIM.capacity(c);

    /* 汇合度与细胞数二选一（给了汇合度就换算成细胞数） */
    if (o.confluence != null && isFinite(o.confluence)) {
      var pct = U.clamp(Number(o.confluence), 0, 200) / 100;
      c.cells = Math.max(0, pct * K);
      changes.push('汇合度 ' + U.fmtPct(before.confluence) + ' → ' + U.fmtPct(pct));
    }
    if (o.cells != null && isFinite(o.cells)) {
      c.cells = Math.max(0, Number(o.cells));
      changes.push('细胞数 ' + U.fmtCells(before.cells) + ' → ' + U.fmtCells(c.cells));
    }
    if (o.viability != null) { c.viability = U.clamp(Number(o.viability), 0, 100); changes.push('活力 → ' + Math.round(c.viability) + '%'); }
    if (o.nutrition != null) { c.nutrition = U.clamp(Number(o.nutrition), 0, 100) / 100; changes.push('营养 → ' + U.fmtPct(c.nutrition)); }
    if (o.passage != null) { c.passage = Math.max(0, Math.round(Number(o.passage))); changes.push('代次 → P' + c.passage); }
    if (o.pdl != null) { c.pdl = Math.max(0, Number(o.pdl)); changes.push('PDL → ' + U.round(c.pdl, 1)); }
    if (o.volumeMl != null) { c.volumeMl = Math.max(0, Number(o.volumeMl)); changes.push('体积 → ' + U.round(c.volumeMl, 1) + ' mL'); }
    if (o.mediumId) { c.mediumId = o.mediumId; changes.push('培养基 → ' + CC.Registry.medium(o.mediumId).name); }
    if (o.lastFedAt != null) { c.lastFedAt = Number(o.lastFedAt); changes.push('上次换液 → ' + U.fmtDateTime(c.lastFedAt)); }
    if (o.seededAt != null) { c.seededAt = Number(o.seededAt); changes.push('接种时间 → ' + U.fmtDateTime(c.seededAt)); }
    if (o.notes != null) { c.notes = String(o.notes); }
    if (o.locked != null) { c.locked = !!o.locked; changes.push(c.locked ? '锁定为实测值（不再模拟生长）' : '恢复生长模拟'); }

    /* 手动改过就重置一次计数基准，PDL 才能算对 */
    c.countedCells = c.cells;
    c.lastCountAt = now;
    c.lastEditedAt = now;
    c.flags = {};   // 允许阈值提醒重新触发
    if (c.cells <= 0) { c.alive = false; c.discardedAt = now; c.discardReason = '手动标记为无细胞'; }

    S.log(o.source === 'observe' ? 'observe' : 'edit',
      (o.source === 'observe' ? '记录观察：' : '修正实测值：') + cuLabelSafe(c) +
      (changes.length ? '（' + changes.join('，') + '）' : '') +
      (o.notes ? ' — ' + o.notes : ''), { cultureId: cultureId, manual: true });
    M.completeQuest(st, 'observe');
    S.saveSoon();
    S.emit('change', { reason: 'editCulture' });
    return { ok: true, culture: c, changes: changes, before: before };
  };

  function cuLabelSafe(c) {
    var st = S.state, ct = M.container(st, c.containerId);
    var line = M.line(st, c.lineId);
    return (ct ? ct.label : '?') + (c.wellId ? '·' + c.wellId : '') + ' ' + line.name;
  }

  /** 快速记录观察：只看汇合度（最常用的一次操作） */
  A.observeConfluence = function (cultureId, pct, note) {
    return A.editCulture(cultureId, { confluence: pct, notes: note, source: 'observe' });
  };
  /* ═══════════════════════════════════════════════════════════
     孔板编排 —— 同一块孔板里放不同的细胞系
     真实实验里很常见：一块 6 孔板，2 个孔铺 HeLa、2 个孔铺 A549、2 个孔做对照。
     传代解决的是"一瓶分成多瓶（同一系）"，编排解决的是"一块板里放不同的系"。
     ═══════════════════════════════════════════════════════════ */
  /**
   * o = { containerId, typeId, lineId, sourceCultureId, cells, wells:[],
   *       density, passage, pdl, mediumId, volumePerWellMl, unitId, notes, label }
   */
  A.addToPlate = function (o) {
    o = o || {};
    var st = S.state, now = SIM.now();
    if (!o.wells || !o.wells.length) return { ok: false, error: '还没选孔' };
    if (!o.lineId) return { ok: false, error: '还没选细胞系' };

    var line = M.ensureLine(st, o.lineId, now);

    /* 先解析板型并校验孔位，确认无误再真的建器皿 ——
       否则一次失败的编排会在实验室里留下一个空孔板 */
    var existing = o.containerId ? M.container(st, o.containerId) : null;
    if (o.containerId && !existing) return { ok: false, error: '器皿不存在' };
    var vt = CC.Data.vesselById(existing ? existing.typeId : (o.typeId || 'plate-6'));
    if (vt.kind !== 'plate') return { ok: false, error: '这个器皿不是孔板' };
    var validWells = vt.wellIds || [];
    var invalid = o.wells.filter(function (w) { return validWells.indexOf(w) < 0; });
    if (invalid.length) {
      return { ok: false, error: vt.name + ' 没有这些孔：' + invalid.join('、') +
        '（可用范围 ' + validWells[0] + ' – ' + validWells[validWells.length - 1] + '）' };
    }
    var dup = U.uniq(o.wells).length !== o.wells.length;
    if (dup) return { ok: false, error: '同一个孔被选了不止一次' };

    var ct = existing;
    if (!ct) {
      ct = M.newContainer(st, vt.id, { unitId: o.unitId, location: A.placeSlot(st, o.unitId) });
      if (o.label) ct.label = o.label;
      st.containers.push(ct);
    }

    var occupied = [], free = [];
    o.wells.forEach(function (w) {
      if (M.cultureAt(st, ct.id, w)) occupied.push(w); else free.push(w);
    });
    if (!free.length) return { ok: false, error: '选中的孔都被占用了：' + occupied.join('、') };

    var susp = line.growthMode === 'suspension' || vt.growthMode === 'suspension';
    var volPerWell = o.volumePerWellMl || vt.volumePerWellMl;
    var perWell, totalCells;

    if (o.cells != null && isFinite(o.cells)) {
      totalCells = Number(o.cells);
      perWell = totalCells / free.length;
    } else if (o.density != null && isFinite(o.density)) {
      perWell = susp ? Number(o.density) * volPerWell : Number(o.density) * vt.areaCm2;
      totalCells = perWell * free.length;
    } else {
      /* 用该系的推荐铺板密度 */
      var d = line.seedDensity || (susp ? 2e5 : 1.5e4);
      perWell = susp ? d * volPerWell : d * vt.areaCm2;
      totalCells = perWell * free.length;
    }

    /* 从来源培养物取细胞 */
    var taken = 0;
    if (o.sourceCultureId) {
      var src = M.culture(st, o.sourceCultureId);
      if (!src || !src.alive) return { ok: false, error: '来源培养物不存在或已结束' };
      taken = Math.min(src.cells, totalCells);
      src.cells = Math.max(0, src.cells - taken);
      src.countedCells = src.cells;
      src.lastCountAt = now;
      if (src.cells < 200) {
        src.alive = false; src.discardedAt = now;
        src.discardReason = '已分装到孔板（剩余 ' + Math.round(src.cells) + ' 个）';
        A.removeContainerIfEmpty(st, src.containerId);
      }
      perWell = taken / free.length;
    }

    var passage = o.passage != null ? o.passage : (o.sourceCultureId && M.culture(st, o.sourceCultureId) ? null : null);
    if (passage == null) {
      passage = (o.sourceCultureId && st.cultures.filter(function (x) { return x.id === o.sourceCultureId; })[0])
        ? 0 : 0;
    }
    if (o.passage == null && o.sourceCultureId) {
      var s0 = null;
      st.cultures.forEach(function (x) { if (x.id === o.sourceCultureId) s0 = x; });
      if (s0) passage = s0.passage + 1;
    }

    var created = [];
    free.forEach(function (w) {
      var cu = M.newCulture(st, {
        containerId: ct.id, wellId: w, lineId: line.id,
        passage: passage, pdl: o.pdl != null ? o.pdl : (o.sourceCultureId ? (M.culture(st, o.sourceCultureId) || {}).pdl || 0 : 0),
        cells: perWell, volumeMl: volPerWell, mediumId: o.mediumId || line.mediumId,
        seededAt: now, viability: o.viability == null ? 95 : o.viability,
        origin: o.sourceCultureId ? 'passage' : 'manual',
        parentCultureId: o.sourceCultureId || null,
        parentLabel: o.sourceCultureId ? A.sourceLabelSafe(o.sourceCultureId) : null,
        operator: o.operator, notes: o.notes || ''
      });
      st.cultures.push(cu); created.push(cu);
    });

    var med = A.consumeMedium(st, o.mediumId || line.mediumId, volPerWell * created.length);
    if (!ct.createdFrom && o.sourceCultureId) ct.createdFrom = o.sourceCultureId;

    S.log('plate', '孔板编排：' + line.name + ' 铺到 ' + ct.label + ' 的 ' + free.join('、') +
      '（每孔 ' + U.fmtCells(perWell) + ' 细胞' +
      (susp ? '，' + U.fmtDensity(perWell / volPerWell, true) : '，' + U.fmtDensity(perWell / vt.areaCm2)) + '）' +
      (occupied.length ? '；' + occupied.join('、') + ' 已被占用，跳过' : ''), {
      containerId: ct.id, lineId: line.id, wells: free, cells: taken || totalCells
    });
    M.completeQuest(st, 'plate');
    S.saveSoon();
    S.emit('change', { reason: 'addToPlate' });
    return {
      ok: true, container: ct, cultures: created, wells: free, skipped: occupied,
      perWell: perWell, totalCells: taken || totalCells,
      density: susp ? perWell / volPerWell : perWell / vt.areaCm2,
      suspension: susp, mediumShortfall: med.shortfall
    };
  };

  /** 取一份培养物的显示名（给 actions 内部用，容错） */
  A.sourceLabelSafe = function (cultureId) {
    var st = S.state;
    var c = M.culture(st, cultureId);
    if (!c) return null;
    var ct = M.container(st, c.containerId);
    return (ct ? ct.label : '（已移除）') + (c.wellId ? '·' + c.wellId : '');
  };

  /** 清空一个孔（只清这一孔，不影响同一块板上的其它细胞系） */
  A.clearWell = function (cultureId, reason) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c || !c.alive) return { ok: false, error: '这一孔没有活着的培养物' };
    var ct = M.container(st, c.containerId);
    c.alive = false;
    c.discardedAt = now;
    c.discardReason = reason || '清空孔位';
    st.counters.discarded++;
    S.log('plate', '清空孔位：' + A.sourceLabelSafe(cultureId) + '（' + (reason || '未说明原因') + '）', { cultureId: cultureId });
    A.removeContainerIfEmpty(st, c.containerId);
    S.saveSoon();
    S.emit('change', { reason: 'clearWell' });
    return { ok: true };
  };

  /** 一块孔板上每个孔的情况（编排界面用） */
  A.plateStatus = function (containerId) {
    var st = S.state, now = SIM.now();
    var ct = M.container(st, containerId);
    if (!ct) return null;
    var vt = CC.Data.vesselById(ct.typeId);
    var cs = M.culturesIn(st, ct.id);
    var map = {};
    cs.forEach(function (c) {
      var m = SIM.metrics(c, now);
      map[c.wellId] = {
        culture: c, metrics: m, line: m.line,
        confluence: m.confluence, mood: m.mood,
        mediumColor: m.mediumColor, sick: !!c.contamination, locked: !!c.locked
      };
    });
    var lines = {};
    cs.forEach(function (c) { lines[c.lineId] = (lines[c.lineId] || 0) + 1; });
    return {
      container: ct, vesselType: vt, wells: map,
      used: cs.length, total: vt.wellCount, free: vt.wellCount - cs.length,
      lines: Object.keys(lines).map(function (id) { return { line: M.line(st, id), count: lines[id] }; }),
      mixed: Object.keys(lines).length > 1
    };
  };
  CC.Actions = A;
})();
