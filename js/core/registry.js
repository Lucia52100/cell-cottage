/* 细胞小屋 · 运行时注册表
   把「内建培养基」「用户自定义配方」「试剂目录里买来的成品培养基」统一成
   同一个可解析的培养基空间。全应用只通过 CC.Registry.medium(id) 取培养基，
   这样以后加多少种来源都不用改调用方。 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util;

  var R = {};
  R._state = null;
  /** 绑定当前存档（boot 时调用，之后每次 change 也调一次） */
  R.bind = function (state) { R._state = state; return R; };
  /** 当前存档。没显式绑定过就回退到 Store.state —— 这样在 boot 的
      示例实验室构建阶段（Shell 还没初始化）也能正常工作。 */
  R.state = function () {
    if (!R._state && CC.Store) R._state = CC.Store.state;
    return R._state;
  };

  /* ══════════════ 自定义培养基配方 ══════════════ */
  R.customMedia = function () {
    var st = R.state();
    if (st && !st.customMedia) st.customMedia = [];
    return (st && st.customMedia) || [];
  };
  R.findCustom = function (id) {
    var arr = R.customMedia();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  };
  R.newCustomId = function (name) {
    var slug = String(name || 'formula').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '').slice(0, 18) || 'formula';
    return 'cm-' + slug + '-' + (U.uid('').split('-').pop() || Math.floor(Math.random() * 1e6).toString(36));
  };

  /** 解析"基础培养基"，支持内建 id 与 reagent:<id>；不递归进自定义配方 */
  R.basalInfo = function (id) {
    if (R.isReagentMedium(id)) {
      var rg = R.reagentOf(id);
      if (rg) return R.asMediumFromReagent(rg);
    }
    if (R.findCustom(id)) return CC.Data.MEDIA_BY_ID('dmem-hg');   // 配方不套配方，避免递归
    return CC.Data.MEDIA_BY_ID(id);
  };
  /** 可作基础培养基的选项：内建 + 试剂目录里的基础/完全培养基 */
  R.basalOptions = function () {
    var out = CC.Data.MEDIA_LIST.map(function (id) {
      var m = CC.Data.MEDIA_BY_ID(id);
      return { id: id, label: m.name + '（' + m.glucose + '）' };
    });
    if (CC.Data.REAGENTS) {
      CC.Data.REAGENTS.forEach(function (rg) {
        if (rg.category !== 'basal-medium' && rg.category !== 'complete-medium') return;
        out.push({ id: R.reagentMediumId(rg.id), label: rg.name + ' ｜ ' + rg.vendor + (rg.cat ? ' #' + rg.cat : '') });
      });
    }
    return out;
  };

  /** 一升这种配方大约多少钱（用于成本估算） */
  R.formulaCost = function (cm) {
    var basal = R.basalInfo(cm.basalMediumId) || {};
    var perMl = basal.costPerMl || 0.05;
    var serum = R.serumInfo(cm.serumType);
    perMl += (cm.serumPct || 0) / 100 * (serum.costPerMl || 0.9);
    (cm.supplements || []).forEach(function (s) {
      var sp = s.supplementId ? CC.Data.SUPPLEMENT_BY_ID(s.supplementId) : null;
      perMl += (sp && sp.costPerMl) ? sp.costPerMl * (s.fold || 1) : 0.002;
    });
    return U.round(perMl, 4);
  };

  /** 厂商站点：域名从试剂数据里真实存在的产品页推出来，不凭空编 */
  R.vendorSites = function () {
    var seen = {}, out = [];
    (CC.Data.REAGENTS || []).forEach(function (rg) {
      if (!rg.url || !rg.vendor || seen[rg.vendor]) return;
      var m = /^https?:[/]{2}([^/]+)/.exec(rg.url);
      if (!m) return;
      seen[rg.vendor] = true;
      out.push({ name: rg.vendor, url: 'https://' + m[1] + '/' });
    });
    return out;
  };

  R.SERUMS = [
    { id: 'FBS', name: '胎牛血清 FBS', short: 'FBS', costPerMl: 0.9, note: '最常用；56°C 30 min 热灭活会损失部分生长因子，只在需要时做' },
    { id: 'HI-FBS', name: '热灭活胎牛血清 HI-FBS', short: 'HI-FBS', costPerMl: 1.1, note: '56°C 30 min 灭活，补体失活；HEK293T 等常要求' },
    { id: 'CS', name: '新生牛血清 CS', short: 'CS', costPerMl: 0.35, note: '3T3-L1 前脂肪细胞等需要' },
    { id: 'HS', name: '马血清 Horse Serum', short: 'HS', costPerMl: 0.6, note: 'L929 等需要马血清而非 FBS' },
    { id: 'none', name: '无血清（Serum-free）', short: '无血清', costPerMl: 0, note: '干细胞、原代与部分特殊培养；需额外补 ITS / B27 / N2 等' }
  ];
  R.serumInfo = function (id) {
    for (var i = 0; i < R.SERUMS.length; i++) if (R.SERUMS[i].id === id) return R.SERUMS[i];
    return R.SERUMS[0];
  };

  /** 把一条自定义配方投影成标准「培养基」记录 —— 整个应用照旧用 mediumId */
  R.asMedium = function (cm) {
    var basal = R.basalInfo(cm.basalMediumId) || CC.Data.MEDIA_BY_ID('dmem-hg');
    var serum = R.serumInfo(cm.serumType);
    var parts = [basal.short || basal.name];
    if (cm.serumPct > 0) parts.push(cm.serumPct + '% ' + serum.short);
    (cm.supplements || []).forEach(function (s) { parts.push(s.name || (s.supplementId && CC.Data.SUPPLEMENT_BY_ID(s.supplementId).short) || '?'); });
    return {
      id: cm.id,
      name: cm.name,
      short: cm.short || cm.name.slice(0, 10),
      glucose: basal.glucose,
      co2Pct: basal.co2Pct,
      color: basal.color || '#e8734a',
      costPerMl: R.formulaCost(cm),
      note: cm.note || parts.join(' + '),
      composition: parts.join(' + '),
      custom: true,
      basalId: basal.id,
      serumPct: cm.serumPct,
      serumType: cm.serumType,
      supplements: cm.supplements || [],
      users: []
    };
  };

  /* ══════════════ 试剂目录里的成品培养基 ══════════════ */
  /** 库存批次可以指向试剂：mediumId 写作 'reagent:<reagentId>' */
  R.reagentMediumId = function (reagentId) { return 'reagent:' + reagentId; };
  R.isReagentMedium = function (id) { return String(id || '').indexOf('reagent:') === 0; };
  R.reagentOf = function (id) {
    if (!R.isReagentMedium(id)) return null;
    var rid = String(id).slice(8);
    if (CC.Data.REAGENT_BY_ID) return CC.Data.REAGENT_BY_ID(rid);
    return null;
  };
  R.asMediumFromReagent = function (rg) {
    return {
      id: R.reagentMediumId(rg.id),
      name: rg.name + (rg.vendor ? '（' + rg.vendor + '）' : ''),
      short: (rg.nameEn || rg.name).slice(0, 12),
      glucose: rg.glucose || '按说明书',
      co2Pct: rg.co2Pct == null ? 5 : rg.co2Pct,
      color: rg.color || '#e8734a',
      costPerMl: rg.priceUsd && rg.sizeMl ? U.round(rg.priceUsd / rg.sizeMl, 4) : 0.08,
      note: rg.note || '',
      composition: rg.cat ? (rg.vendor + ' #' + rg.cat) : (rg.vendor || ''),
      fromReagent: rg,
      custom: false,
      users: []
    };
  };

  /* ══════════════ 唯一解析入口 ══════════════ */
  R.medium = function (id) {
    if (id == null || id === '') return CC.Data.MEDIA_BY_ID('dmem-hg');
    if (R.isReagentMedium(id)) {
      var rg = R.reagentOf(id);
      if (rg) return R.asMediumFromReagent(rg);
      return CC.Data.MEDIA_BY_ID('dmem-hg');
    }
    var cm = R.findCustom(id);
    return cm ? R.asMedium(cm) : CC.Data.MEDIA_BY_ID(id);
  };
  R.mediumName = function (id) { return R.medium(id).name; };

  /* ══════════════ 下拉框选项：内建 + 我的配方 + 库存成品 ══════════════ */
  R.mediumOptions = function (includeReagentsInStock) {
    var out = [];
    out.push({ group: '内建培养基', items: CC.Data.MEDIA_LIST.map(function (id) {
      var m = CC.Data.MEDIA_BY_ID(id);
      return { id: id, name: m.name, sub: m.glucose + ' · ' + m.co2Pct + '% CO₂', color: m.color };
    }) });
    var cm = R.customMedia();
    if (cm.length) {
      out.push({ group: '我的配方', items: cm.map(function (c) {
        var m = R.asMedium(c);
        return { id: c.id, name: c.name, sub: m.composition, color: m.color };
      }) });
    }
    if (includeReagentsInStock !== false && CC.Data.REAGENTS) {
      var st = R.state();
      var seen = {}, items = [];
      ((st && st.media) || []).forEach(function (b) {
        if (!b.mediumId || !R.isReagentMedium(b.mediumId) || seen[b.mediumId]) return;
        seen[b.mediumId] = 1;
        var m = R.medium(b.mediumId);
        items.push({ id: b.mediumId, name: m.name, sub: m.composition, color: m.color });
      });
      if (items.length) out.push({ group: '库存中的成品', items: items });
    }
    return out;
  };

  /* ══════════════ 自定义配方的增删改 ══════════════ */
  R.addCustomMedia = function (def) {
    var st = R.state();
    if (!st) return null;
    if (!st.customMedia) st.customMedia = [];
    var rec = {
      id: R.newCustomId(def.name),
      name: String(def.name || '未命名配方').slice(0, 40),
      short: def.short || '',
      basalMediumId: def.basalMediumId || 'dmem-hg',
      serumType: def.serumType || 'FBS',
      serumPct: def.serumPct == null ? 10 : def.serumPct,
      supplements: (def.supplements || []).slice(),
      note: def.note || '',
      createdAt: CC.Sim ? CC.Sim.now() : Date.now()
    };
    st.customMedia.push(rec);
    return rec;
  };
  R.updateCustomMedia = function (id, def) {
    var rec = R.findCustom(id);
    if (!rec) return null;
    for (var k in def) if (def[k] !== undefined) rec[k] = def[k];
    return rec;
  };
  R.removeCustomMedia = function (id) {
    var st = R.state();
    if (!st || !st.customMedia) return false;
    st.customMedia = st.customMedia.filter(function (c) { return c.id !== id; });
    return true;
  };
  /** 这个配方有没有人在用（删之前提醒一下） */
  R.customMediaUsage = function (id) {
    var st = R.state();
    if (!st) return 0;
    var n = 0;
    (st.cultures || []).forEach(function (c) { if (c.mediumId === id) n++; });
    (st.media || []).forEach(function (b) { if (b.mediumId === id) n++; });
    return n;
  };

  /* ══════════════ 试剂目录（数据由 js/data/reagents.js 提供） ══════════════ */
  R.hasReagentCatalog = function () { return !!(CC.Data.REAGENTS && CC.Data.REAGENTS.length); };
  R.searchReagents = function (q, opts) {
    if (!CC.Data.searchReagents) return [];
    return CC.Data.searchReagents(q, opts);
  };
  R.reagentById = function (id) { return CC.Data.REAGENT_BY_ID ? CC.Data.REAGENT_BY_ID(id) : null; };

  /* ══════════════ 细胞系（含分支）══════════════ */
  /** 某个细胞系的所有分支（含自己） */
  R.branchesOf = function (lineId) {
    var st = R.state();
    if (!st) return [];
    return (st.lines || []).filter(function (l) { return l.id === lineId || l.parentLineId === lineId; });
  };
  /** 顶层细胞系（没有 parent 的） */
  R.rootLines = function () {
    var st = R.state();
    if (!st) return [];
    return (st.lines || []).filter(function (l) { return !l.parentLineId; });
  };
  R.childrenOf = function (lineId) {
    var st = R.state();
    if (!st) return [];
    return (st.lines || []).filter(function (l) { return l.parentLineId === lineId; });
  };

  CC.Registry = R;
})();
