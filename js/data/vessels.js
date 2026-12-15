/* =============================================================================
 * js/data/vessels.js — 器皿目录（内建 21 种）
 * 数据来源：docs/domain-spec.md §1.1（培养瓶/培养皿）、§1.2（多孔板）、
 *           §1.3（细胞工厂/转瓶）、§10.1（默认体积与铺板密度）；
 *           价格参考 §9「成本参考」（典型值），需按实际目录价核实。
 * 约定：
 *   - areaCm2：单个器皿的贴壁面积；孔板为「每孔」面积（totalAreaCm2 = areaCm2 × wellCount）。
 *   - volumeMl：整器皿推荐工作体积；孔板另有 volumePerWellMl（每孔）。
 *   - volumeMinMl / volumeMaxMl：整器皿推荐工作体积区间；maxVolumeMl：整器皿最大工作体积。
 *   - 孔板 maxVolumeMl = 每孔上限 × 孔数。
 *   - seedDensityUnit：贴壁 'cells/cm2'；转瓶（悬浮）'cells/mL'。
 *   - 转瓶额外带 maxDensityPerMl（§1.3 维持密度上限）与 workingVolumeMl 区间。
 *   - costUsd 均为典型目录价 （典型值），仅用于成本估算。
 * 传统 <script> 标签加载，无 ES module；全部挂在 window.CC.Data 下。
 * ========================================================================== */
'use strict';

(function () {
  var W = (typeof window !== 'undefined') ? window : globalThis;
  W.CC = W.CC || {};
  var D = (W.CC.Data = W.CC.Data || {});

  var LETTERS = 'ABCDEFGHIJKLMNOP'; // A–P，最多 16 行（384 孔板）

  function makeWellIds(rows, cols) {
    var out = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 1; c <= cols; c++) out.push(LETTERS.charAt(r) + c);
    }
    return out;
  }

  D.VESSELS = {

    /* ------------------------- 培养瓶（§1.1） ------------------------- */

    'flask-t25': {
      id: 'flask-t25', kind: 'flask', name: 'T-25 培养瓶', short: 'T-25',
      areaCm2: 25, totalAreaCm2: 25, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 5, volumePerWellMl: 5, volumeMinMl: 4, volumeMaxMl: 7.5, maxVolumeMl: 9,
      cellsAtConfluence: 2.5e6,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 1.5, // （典型值）
      note: '常规 4–7.5 mL；最大工作体积约 8–10 mL（verify），取 9 mL；25 cm² 用 1 mL 胰酶'
    },
    'flask-t75': {
      id: 'flask-t75', kind: 'flask', name: 'T-75 培养瓶', short: 'T-75',
      areaCm2: 75, totalAreaCm2: 75, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 12, volumePerWellMl: 12, volumeMinMl: 10, volumeMaxMl: 22.5, maxVolumeMl: 25,
      cellsAtConfluence: 7.5e6,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 3.2, // （典型值）
      note: '常规 10–22.5 mL；最大工作体积 25 mL [V]；ATCC 消化用 2–3 mL Trypsin-EDTA'
    },
    'flask-t175': {
      id: 'flask-t175', kind: 'flask', name: 'T-175 培养瓶', short: 'T-175',
      areaCm2: 175, totalAreaCm2: 175, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 30, volumePerWellMl: 30, volumeMinMl: 25, volumeMaxMl: 52.5, maxVolumeMl: 55,
      cellsAtConfluence: 1.75e7,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 6.5, // （典型值）
      note: '常规 25–52.5 mL；最大工作体积 55 mL [V]；胰酶 5–8 mL'
    },
    'flask-t225': {
      id: 'flask-t225', kind: 'flask', name: 'T-225 培养瓶', short: 'T-225',
      areaCm2: 225, totalAreaCm2: 225, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 56, volumePerWellMl: 56, volumeMinMl: 45, volumeMaxMl: 70, maxVolumeMl: 70,
      cellsAtConfluence: 2.25e7,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 8.0, // （典型值）
      note: '常规 45–70 mL；0.25 mL/cm² ≈ 56 mL （典型值）；最大工作体积 70 mL [V]'
    },

    /* ------------------------- 培养皿（§1.1） ------------------------- */

    'dish-35': {
      id: 'dish-35', kind: 'dish', name: '35 mm 培养皿', short: '35 mm',
      areaCm2: 8.8, totalAreaCm2: 8.8, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 2.5, volumePerWellMl: 2.5, volumeMinMl: 2, volumeMaxMl: 3, maxVolumeMl: 3,
      cellsAtConfluence: 8.8e5,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 0.5, // （典型值）
      note: '面积 8.0–9.6 cm²（typical），取中值 8.8；常规 2–3 mL；100% 汇合约 0.8–0.96×10⁶'
    },
    'dish-60': {
      id: 'dish-60', kind: 'dish', name: '60 mm 培养皿', short: '60 mm',
      areaCm2: 21.2, totalAreaCm2: 21.2, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 5, volumePerWellMl: 5, volumeMinMl: 4, volumeMaxMl: 6, maxVolumeMl: 6,
      cellsAtConfluence: 2.1e6,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 0.7, // （典型值）
      note: '面积 21–21.3 cm²（typical），取 21.2；常规 4–6 mL；100% 汇合约 2.1×10⁶'
    },
    'dish-100': {
      id: 'dish-100', kind: 'dish', name: '100 mm 培养皿', short: '100 mm',
      areaCm2: 55, totalAreaCm2: 55, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 12, volumePerWellMl: 12, volumeMinMl: 10, volumeMaxMl: 15, maxVolumeMl: 17.5,
      cellsAtConfluence: 5.5e6,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 1.1, // （典型值）
      note: '面积 55–56.7 cm²（typical），取 55；常规 10–15 mL；最大工作体积约 15–20 mL，取 17.5'
    },
    'dish-150': {
      id: 'dish-150', kind: 'dish', name: '150 mm 培养皿', short: '150 mm',
      areaCm2: 150, totalAreaCm2: 150, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 27.5, volumePerWellMl: 27.5, volumeMinMl: 25, volumeMaxMl: 30, maxVolumeMl: 35,
      cellsAtConfluence: 1.5e7,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 2.2, // （典型值）
      note: '面积 148–152 cm²（typical），取 150；常规 25–30 mL；最大工作体积约 35 mL'
    },

    /* ------------------------- 多孔板（§1.2，面积为每孔） ------------------------- */

    'plate-6': {
      id: 'plate-6', kind: 'plate', name: '6 孔板', short: '6 孔',
      areaCm2: 9.6, totalAreaCm2: 57.6, wellCount: 6, rows: 2, cols: 3,
      wellIds: makeWellIds(2, 3), // A1..B3
      volumeMl: 15, volumePerWellMl: 2.5, volumeMinMl: 12, volumeMaxMl: 18, maxVolumeMl: 18,
      cellsAtConfluence: 9.6e5, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 2.5, // （典型值）
      note: '每孔 9.6 cm² [V]，孔径 34.8 mm，常规 2–3 mL/孔；检测铺板 1–3×10⁵/孔'
    },
    'plate-12': {
      id: 'plate-12', kind: 'plate', name: '12 孔板', short: '12 孔',
      areaCm2: 3.8, totalAreaCm2: 45.6, wellCount: 12, rows: 3, cols: 4,
      wellIds: makeWellIds(3, 4), // A1..C4
      volumeMl: 18, volumePerWellMl: 1.5, volumeMinMl: 12, volumeMaxMl: 24, maxVolumeMl: 24,
      cellsAtConfluence: 3.8e5, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 2.8, // （典型值）
      note: '每孔 3.5 cm² [V] / 3.8 cm² （典型值），取 3.8；孔径 22.1 mm，常规 1–2 mL/孔'
    },
    'plate-24': {
      id: 'plate-24', kind: 'plate', name: '24 孔板', short: '24 孔',
      areaCm2: 1.9, totalAreaCm2: 45.6, wellCount: 24, rows: 4, cols: 6,
      wellIds: makeWellIds(4, 6), // A1..D6
      volumeMl: 19.2, volumePerWellMl: 0.8, volumeMinMl: 12, volumeMaxMl: 24, maxVolumeMl: 24,
      cellsAtConfluence: 1.9e5, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 3.2, // （典型值）
      note: '每孔 1.9 cm² [V]，孔径 15.6 mm，常规 0.5–1 mL/孔；检测铺板 2–5×10⁴/孔'
    },
    'plate-48': {
      id: 'plate-48', kind: 'plate', name: '48 孔板', short: '48 孔',
      areaCm2: 1.0, totalAreaCm2: 48, wellCount: 48, rows: 6, cols: 8,
      wellIds: makeWellIds(6, 8), // A1..F8
      volumeMl: 18, volumePerWellMl: 0.375, volumeMinMl: 12, volumeMaxMl: 24, maxVolumeMl: 24,
      cellsAtConfluence: 1.0e5, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 4.0, // （典型值）
      note: '每孔 1.1 cm² [V] / ~0.95 cm² （典型值），取 1.0；孔径 11–11.8 mm，常规 0.25–0.5 mL/孔'
    },
    'plate-96': {
      id: 'plate-96', kind: 'plate', name: '96 孔板', short: '96 孔',
      areaCm2: 0.32, totalAreaCm2: 30.72, wellCount: 96, rows: 8, cols: 12,
      wellIds: makeWellIds(8, 12), // A1..H12
      volumeMl: 14.4, volumePerWellMl: 0.15, volumeMinMl: 9.6, volumeMaxMl: 19.2, maxVolumeMl: 19.2,
      cellsAtConfluence: 3.2e4, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 4.5, // （典型值）
      note: '每孔 0.32 cm² （典型值），孔径 6.4 mm，常规 0.1–0.2 mL/孔；检测铺板 5×10³–2×10⁴/孔'
    },
    'plate-384': {
      id: 'plate-384', kind: 'plate', name: '384 孔板', short: '384 孔',
      areaCm2: 0.084, totalAreaCm2: 32.256, wellCount: 384, rows: 16, cols: 24,
      wellIds: makeWellIds(16, 24), // A1..P24
      volumeMl: 14.4, volumePerWellMl: 0.0375, volumeMinMl: 9.6, volumeMaxMl: 19.2, maxVolumeMl: 19.2,
      cellsAtConfluence: 7.0e3, // 每孔
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 8.0, // （典型值）
      note: '每孔 0.084 cm² [V]，孔径约 3.3 mm，常规 0.025–0.05 mL/孔；铺板 1–5×10³/孔'
    },

    /* ------------------------- 细胞工厂（§1.3） ------------------------- */

    'stack-1': {
      id: 'stack-1', kind: 'stack', name: '细胞工厂 1 层', short: 'CF-1',
      areaCm2: 636, totalAreaCm2: 636, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 200, volumePerWellMl: 200, volumeMinMl: 200, volumeMaxMl: 200, maxVolumeMl: 200,
      cellsAtConfluence: 6.4e7,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 35, // （典型值）
      note: '636 cm²/层、200 mL/层；100% 汇合 6.4×10⁷；无更大填充数据，最大体积取工作体积'
    },
    'stack-2': {
      id: 'stack-2', kind: 'stack', name: '细胞工厂 2 层', short: 'CF-2',
      areaCm2: 1272, totalAreaCm2: 1272, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 400, volumePerWellMl: 400, volumeMinMl: 400, volumeMaxMl: 400, maxVolumeMl: 400,
      cellsAtConfluence: 1.3e8,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 55, // （典型值）
      note: '636 cm²/层 × 2 层、200 mL/层；100% 汇合 1.3×10⁸'
    },
    'stack-4': {
      id: 'stack-4', kind: 'stack', name: '细胞工厂 4 层', short: 'CF-4',
      areaCm2: 2544, totalAreaCm2: 2544, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 800, volumePerWellMl: 800, volumeMinMl: 800, volumeMaxMl: 800, maxVolumeMl: 800,
      cellsAtConfluence: 2.5e8,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 85, // （典型值）
      note: '636 cm²/层 × 4 层、200 mL/层；100% 汇合 2.5×10⁸'
    },
    'stack-10': {
      id: 'stack-10', kind: 'stack', name: '细胞工厂 10 层', short: 'CF-10',
      areaCm2: 6360, totalAreaCm2: 6360, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 2000, volumePerWellMl: 2000, volumeMinMl: 2000, volumeMaxMl: 2000, maxVolumeMl: 2000,
      cellsAtConfluence: 6.4e8,
      seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
      growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
      costUsd: 190, // （典型值）
      note: '636 cm²/层 × 10 层、200 mL/层；100% 汇合 6.4×10⁸'
    },

    /* ------------------------- 转瓶（§1.3，悬浮） ------------------------- */

    'spinner-125': {
      id: 'spinner-125', kind: 'spinner', name: '125 mL 转瓶', short: 'Spinner-125',
      areaCm2: 0, totalAreaCm2: 0, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 75, volumePerWellMl: 75, volumeMinMl: 50, volumeMaxMl: 100, maxVolumeMl: 100,
      workingVolumeMl: { min: 50, max: 100 },
      maxDensityPerMl: 2.0e6,
      cellsAtConfluence: 2.0e8,
      seedDensityDefault: 3.5e5, seedDensityUnit: 'cells/mL',
      growthMode: 'suspension', wellShape: 'flat', surface: 'non-treated',
      costUsd: 45, // （典型值）
      note: '工作体积 50–100 mL（标称的 40–60%）；100% 时 0.5–2×10⁸；搅拌 30–100 rpm；维持 1–3×10⁶ 细胞/mL'
    },
    'spinner-250': {
      id: 'spinner-250', kind: 'spinner', name: '250 mL 转瓶', short: 'Spinner-250',
      areaCm2: 0, totalAreaCm2: 0, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 125, volumePerWellMl: 125, volumeMinMl: 100, volumeMaxMl: 150, maxVolumeMl: 150,
      workingVolumeMl: { min: 100, max: 150 },
      maxDensityPerMl: 2.0e6,
      cellsAtConfluence: 3.0e8,
      seedDensityDefault: 3.5e5, seedDensityUnit: 'cells/mL',
      growthMode: 'suspension', wellShape: 'flat', surface: 'non-treated',
      costUsd: 75, // （典型值）
      note: '工作体积 100–150 mL；100% 时 1–3×10⁸；搅拌 30–100 rpm；维持 1–3×10⁶ 细胞/mL'
    },
    'spinner-500': {
      id: 'spinner-500', kind: 'spinner', name: '500 mL 转瓶', short: 'Spinner-500',
      areaCm2: 0, totalAreaCm2: 0, wellCount: 1, rows: 0, cols: 0, wellIds: null,
      volumeMl: 275, volumePerWellMl: 275, volumeMinMl: 200, volumeMaxMl: 350, maxVolumeMl: 350,
      workingVolumeMl: { min: 200, max: 350 },
      maxDensityPerMl: 2.0e6,
      cellsAtConfluence: 7.0e8,
      seedDensityDefault: 3.5e5, seedDensityUnit: 'cells/mL',
      growthMode: 'suspension', wellShape: 'flat', surface: 'non-treated',
      costUsd: 120, // （典型值）
      note: '工作体积 200–350 mL；100% 时 2–7×10⁸；搅拌 30–100 rpm；维持 1–3×10⁶ 细胞/mL'
    }
  };

  /* 展示顺序：瓶 → 皿 → 板 → 细胞工厂 → 转瓶 */
  D.VESSEL_LIST = [
    'flask-t25', 'flask-t75', 'flask-t175', 'flask-t225',
    'dish-35', 'dish-60', 'dish-100', 'dish-150',
    'plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96', 'plate-384',
    'stack-1', 'stack-2', 'stack-4', 'stack-10',
    'spinner-125', 'spinner-250', 'spinner-500'
  ];

  D.VESSEL_GROUPS = [
    { id: 'flask',   name: '培养瓶',   ids: ['flask-t25', 'flask-t75', 'flask-t175', 'flask-t225'] },
    { id: 'dish',    name: '培养皿',   ids: ['dish-35', 'dish-60', 'dish-100', 'dish-150'] },
    { id: 'plate',   name: '多孔板',   ids: ['plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96', 'plate-384'] },
    { id: 'stack',   name: '细胞工厂', ids: ['stack-1', 'stack-2', 'stack-4', 'stack-10'] },
    { id: 'spinner', name: '转瓶',     ids: ['spinner-125', 'spinner-250', 'spinner-500'] }
  ];

  /* ---------------------------------------------------------------------- */
  /* 安全查找（永不返回 undefined / 永不抛错）                                */
  /* ---------------------------------------------------------------------- */

  var GENERIC_VESSEL = {
    id: 'unknown', kind: 'flask', name: '未知器皿', short: '?',
    areaCm2: 75, totalAreaCm2: 75, wellCount: 1, rows: 0, cols: 0, wellIds: null,
    volumeMl: 12, volumePerWellMl: 12, volumeMinMl: 10, volumeMaxMl: 22.5, maxVolumeMl: 25,
    cellsAtConfluence: 7.5e6,
    seedDensityDefault: 1.5e4, seedDensityUnit: 'cells/cm2',
    growthMode: 'adherent', wellShape: 'flat', surface: 'TC-treated',
    costUsd: 0,
    note: '未登记器皿，按 T-75 通用参数占位 （典型值）'
  };

  D.vesselById = function (id) {
    if (id != null && Object.prototype.hasOwnProperty.call(D.VESSELS, id)) return D.VESSELS[id];
    var copy = {};
    for (var k in GENERIC_VESSEL) {
      if (Object.prototype.hasOwnProperty.call(GENERIC_VESSEL, k)) copy[k] = GENERIC_VESSEL[k];
    }
    copy.id = (id == null) ? 'unknown' : String(id);
    copy.name = '未知器皿（' + copy.id + '）';
    copy.short = copy.id;
    return copy;
  };

  D.vesselLabel = function (id) {
    if (id != null && Object.prototype.hasOwnProperty.call(D.VESSELS, id)) return D.VESSELS[id].short;
    return (id == null) ? '?' : String(id);
  };

  /* ---------------------------------------------------------------------- */
  /* 自检（不抛错；仅在 console 存在时输出）                                  */
  /* ---------------------------------------------------------------------- */

  (function selfTest() {
    if (typeof console === 'undefined' || !console || !console.log) return;
    var problems = [];
    var seen = {};

    for (var i = 0; i < D.VESSEL_LIST.length; i++) {
      var id = D.VESSEL_LIST[i];
      if (seen[id]) problems.push('VESSEL_LIST 中 ' + id + ' 重复出现');
      seen[id] = true;

      if (!Object.prototype.hasOwnProperty.call(D.VESSELS, id)) {
        problems.push('VESSEL_LIST 中的 ' + id + ' 没有对应记录');
        continue;
      }
      var v = D.VESSELS[id];
      if (v.id !== id) problems.push(id + ' 的 id 字段不一致：' + v.id);

      if (v.kind === 'plate') {
        if (!v.wellIds || !v.wellIds.length) {
          problems.push(id + ' 是多孔板但缺少 wellIds');
        } else if (v.wellIds.length !== v.rows * v.cols) {
          problems.push(id + ' 的 wellIds 数量 ' + v.wellIds.length + ' ≠ rows×cols ' + (v.rows * v.cols));
        }
      } else if (v.wellIds !== null) {
        problems.push(id + ' 非多孔板，wellIds 应为 null');
      }

      var expectArea = v.areaCm2 * v.wellCount;
      if (Math.abs(v.totalAreaCm2 - expectArea) > 1e-9 * Math.max(1, Math.abs(expectArea))) {
        problems.push(id + ' 的 totalAreaCm2=' + v.totalAreaCm2 + ' ≠ areaCm2×wellCount=' + expectArea);
      }

      if (v.kind === 'spinner' && v.areaCm2 !== 0) {
        problems.push(id + ' 是转瓶，areaCm2 应为 0');
      }
      if (v.kind === 'spinner' && !(v.maxDensityPerMl > 0)) {
        problems.push(id + ' 是转瓶但缺少 maxDensityPerMl');
      }
    }

    // 分组覆盖检查
    var grouped = {};
    for (var g = 0; g < D.VESSEL_GROUPS.length; g++) {
      var grp = D.VESSEL_GROUPS[g];
      for (var j = 0; j < grp.ids.length; j++) {
        if (!Object.prototype.hasOwnProperty.call(D.VESSELS, grp.ids[j])) {
          problems.push('分组 ' + grp.id + ' 中的 ' + grp.ids[j] + ' 没有对应记录');
        }
        grouped[grp.ids[j]] = true;
      }
    }
    for (var k = 0; k < D.VESSEL_LIST.length; k++) {
      if (!grouped[D.VESSEL_LIST[k]]) problems.push(D.VESSEL_LIST[k] + ' 未出现在任何分组中');
    }

    if (problems.length) {
      console.log('[CC.Data.vessels] 发现问题：\n - ' + problems.join('\n - '));
    } else {
      console.log('[CC.Data.vessels] OK');
    }
  })();
})();
