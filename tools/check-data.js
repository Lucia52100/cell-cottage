#!/usr/bin/env node
/* =============================================================================
 * tools/check-data.js — 数据层校验（Node，零依赖）
 * 用法： node tools/check-data.js
 *
 * 做四件事：
 *   1. 造一个假的 window，按顺序（media → vessels → celllines）用
 *      fs.readFileSync + new Function 加载三个传统脚本；
 *   2. 逐条校验器皿 / 细胞系 / 培养基 / 添加剂的数据完整性；
 *   3. 打印 pH 色卡表与两张速览表；
 *   4. 输出 PASS/FAIL，任何一项失败则以非零码退出。
 * ========================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..');
var FILES = ['js/data/media.js', 'js/data/vessels.js', 'js/data/celllines.js'];

/* 期望的 id 清单（独立于数据文件，用于抓「漏项」） */
var EXPECT_VESSEL_IDS = [
  'flask-t25', 'flask-t75', 'flask-t175', 'flask-t225',
  'dish-35', 'dish-60', 'dish-100', 'dish-150',
  'plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96', 'plate-384',
  'stack-1', 'stack-2', 'stack-4', 'stack-10',
  'spinner-125', 'spinner-250', 'spinner-500'
];
var EXPECT_LINE_IDS = [
  'hela', 'hek293', 'hek293t', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3',
  'chok1', 'cos7', 'u2os', 'shsy5y', 'pc3', 'caco2',
  'jurkat', 'k562', 'thp1',
  'raw2647', 'mdck', 'vero', 'l929', 't3l1', 'ipsc'
];
var EXPECT_MEDIA_IDS = [
  'emem', 'dmem-hg', 'dmem-lg', 'rpmi1640', 'mem-alpha', 'f12', 'f12k',
  'dmemf12', 'imdm', 'l15', 'mccoy5a', 'optimem', 'tesr-e8', 'mtesr1'
];
var EXPECT_SUPPLEMENT_IDS = [
  'pen-strep', 'glutamine', 'glutamax', 'pyruvate', 'neaa',
  'hepes', '2me', 'its', 'amphotericin', 'insulin'
];

var VESSEL_REQUIRED = [
  'id', 'kind', 'name', 'short', 'areaCm2', 'totalAreaCm2', 'wellCount', 'rows', 'cols',
  'volumeMl', 'volumePerWellMl', 'maxVolumeMl', 'cellsAtConfluence', 'seedDensityDefault',
  'growthMode', 'wellShape', 'surface', 'costUsd', 'note'
];
var LINE_REQUIRED = [
  'id', 'name', 'alias', 'species', 'tissue', 'morphology', 'growthMode', 'doublingTimeH',
  'rhoMax', 'maxDensityPerMl', 'mediumId', 'serumPct', 'supplements', 'splitMin', 'splitMax',
  'seedDensity', 'maxPassage', 'bsl', 'detachBy', 'mediumChangePerWeek', 'cryoDensity',
  'thawViability', 'quirk', 'personality', 'color', 'accent', 'accessory'
];
/* 允许为 null 的字段（文档化） */
var VESSEL_NULLABLE = { wellIds: true };
var LINE_NULLABLE = { rhoMax: true, maxDensityPerMl: true };

var HEX_RE = /^#[0-9a-f]{6}$/i;
var WELL_RE = /^[A-P](?:[1-9]|1[0-9]|2[0-4])$/;
var ACCESSORIES = ['none', 'bow', 'glasses', 'cap', 'headphones', 'crown', 'leaf', 'flask', 'star', 'bandage', 'scarf', 'goggles'];

var failures = [];
var warnings = [];

function fail(msg) { failures.push(msg); }
function warn(msg) { warnings.push(msg); }
function ok(cond, msg) { if (!cond) fail(msg); return !!cond; }
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function isStr(v) { return typeof v === 'string' && v.length > 0; }

/* ---------------------------------------------------------------- 载入 ---- */

var win = {};
global.window = win;

FILES.forEach(function (rel) {
  var full = path.join(ROOT, rel);
  var code;
  try {
    code = fs.readFileSync(full, 'utf8');
  } catch (e) {
    console.error('无法读取 ' + full + '：' + e.message);
    process.exit(2);
  }
  try {
    // 传统脚本：在函数作用域里执行，window 作为参数注入
    new Function('window', code)(win);
  } catch (e) {
    console.error('加载 ' + rel + ' 时抛错：' + e.message);
    process.exit(2);
  }
});

var CC = win.CC;
var D = CC && CC.Data;
if (!D) {
  console.error('window.CC.Data 不存在：脚本没有正确挂载');
  process.exit(2);
}

/* ------------------------------------------------------------ 工具函数 ---- */

function pad(s, n) {
  s = String(s == null ? '' : s);
  var len = 0;
  for (var i = 0; i < s.length; i++) len += (s.charCodeAt(i) > 0x2e80) ? 2 : 1; // 中文按 2 列宽
  var out = s;
  while (len < n) { out += ' '; len++; }
  return out;
}
function num(v, digits) {
  if (!isNum(v)) return String(v);
  if (v === 0) return '0';
  var a = Math.abs(v);
  if (a >= 1e5 || a < 0.01) { // 大数用科学计数（细胞数），极小值也走指数
    var e = Math.floor(Math.log(a) / Math.LN10 + 1e-9);
    var m = Math.round((v / Math.pow(10, e)) * 100) / 100;
    if (Math.abs(m) >= 10) { m = Math.round((m / 10) * 100) / 100; e += 1; }
    return m + 'e' + e;
  }
  var d = (digits == null) ? (a < 1 ? 4 : 3) : digits;
  var p = Math.pow(10, d);
  return String(Math.round(v * p) / p);
}
function hueOf(hex) {
  var r = parseInt(hex.slice(1, 3), 16) / 255;
  var g = parseInt(hex.slice(3, 5), 16) / 255;
  var b = parseInt(hex.slice(5, 7), 16) / 255;
  var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  var h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return h;
}
function line(c) { return new Array(c + 1).join('-'); }

/* =========================================================== 1. 器皿 ====== */

var VESSELS = D.VESSELS, VESSEL_LIST = D.VESSEL_LIST;
ok(VESSELS && typeof VESSELS === 'object', 'CC.Data.VESSELS 缺失');
ok(Array.isArray(VESSEL_LIST), 'CC.Data.VESSEL_LIST 缺失或不是数组');

EXPECT_VESSEL_IDS.forEach(function (id) {
  if (!VESSEL_LIST || VESSEL_LIST.indexOf(id) < 0) fail('VESSEL_LIST 缺少 ' + id);
  if (!VESSELS || !Object.prototype.hasOwnProperty.call(VESSELS, id)) fail('VESSELS 缺少记录 ' + id);
});
if (Array.isArray(VESSEL_LIST)) {
  VESSEL_LIST.forEach(function (id) {
    if (!VESSELS || !Object.prototype.hasOwnProperty.call(VESSELS, id)) fail('VESSEL_LIST 中的 ' + id + ' 没有记录');
  });
}

if (VESSELS && Array.isArray(VESSEL_LIST)) {
  VESSEL_LIST.forEach(function (id) {
    var v = VESSELS[id];
    if (!v) return;

    VESSEL_REQUIRED.forEach(function (f) {
      if (v[f] === undefined) fail(id + ' 缺少字段 ' + f);
      else if (v[f] === null && !VESSEL_NULLABLE[f]) fail(id + ' 的字段 ' + f + ' 为 null（不可空）');
      else if (typeof v[f] === 'number' && !isFinite(v[f])) fail(id + ' 的字段 ' + f + ' 不是有限数字');
    });
    ok(v.id === id, id + ' 的 id 字段不一致：' + v.id);
    ok(['flask', 'dish', 'plate', 'stack', 'spinner'].indexOf(v.kind) >= 0, id + ' 的 kind 非法：' + v.kind);
    ok(['adherent', 'suspension', 'both'].indexOf(v.growthMode) >= 0, id + ' 的 growthMode 非法：' + v.growthMode);
    ok(['flat', 'round', 'u'].indexOf(v.wellShape) >= 0, id + ' 的 wellShape 非法：' + v.wellShape);
    ok(['TC-treated', 'non-treated', 'ultra-low-attachment'].indexOf(v.surface) >= 0, id + ' 的 surface 非法：' + v.surface);
    ok(isNum(v.costUsd) && v.costUsd >= 0, id + ' 的 costUsd 非法：' + v.costUsd);
    ok(isStr(v.note), id + ' 的 note 为空');

    if (v.kind === 'plate') {
      ok(Array.isArray(v.wellIds), id + ' 是多孔板但 wellIds 不是数组');
      ok(v.rows > 0 && v.cols > 0, id + ' 是多孔板但 rows/cols 不是正数');
      if (Array.isArray(v.wellIds)) {
        ok(v.wellIds.length === v.rows * v.cols,
          id + ' 的 wellIds 长度 ' + v.wellIds.length + ' ≠ rows×cols ' + (v.rows * v.cols));
        ok(v.wellIds.length === v.wellCount,
          id + ' 的 wellIds 长度 ' + v.wellIds.length + ' ≠ wellCount ' + v.wellCount);
        v.wellIds.forEach(function (w, i) {
          if (!WELL_RE.test(w)) fail(id + ' 的 wellId 非法：' + w + '（第 ' + (i + 1) + ' 个）');
        });
        ok(v.wellIds[0] === 'A1', id + ' 的首孔应为 A1，实为 ' + v.wellIds[0]);
        var lastRow = String.fromCharCode(64 + v.rows);
        ok(v.wellIds[v.wellIds.length - 1] === lastRow + v.cols,
          id + ' 的末孔应为 ' + lastRow + v.cols + '，实为 ' + v.wellIds[v.wellIds.length - 1]);
      }
    } else {
      ok(v.wellIds === null, id + ' 非多孔板，wellIds 应为 null');
      ok(v.wellCount === 1, id + ' 非多孔板，wellCount 应为 1');
    }

    var expectTotal = v.areaCm2 * v.wellCount;
    ok(Math.abs(v.totalAreaCm2 - expectTotal) <= 1e-9 * Math.max(1, Math.abs(expectTotal)),
      id + ' 的 totalAreaCm2=' + v.totalAreaCm2 + ' ≠ areaCm2×wellCount=' + expectTotal);

    ok(isNum(v.volumeMl) && v.volumeMl > 0, id + ' 的 volumeMl 非法：' + v.volumeMl);
    ok(isNum(v.maxVolumeMl) && v.maxVolumeMl >= v.volumeMl, id + ' 的 maxVolumeMl 应 ≥ volumeMl');
    ok(isNum(v.volumePerWellMl) && v.volumePerWellMl > 0, id + ' 的 volumePerWellMl 非法');
    ok(isNum(v.cellsAtConfluence) && v.cellsAtConfluence > 0, id + ' 的 cellsAtConfluence 非法');
    ok(isNum(v.seedDensityDefault) && v.seedDensityDefault > 0, id + ' 的 seedDensityDefault 非法');

    if (v.kind === 'spinner') {
      ok(v.areaCm2 === 0, id + ' 是转瓶，areaCm2 应为 0（实为 ' + v.areaCm2 + '）');
      ok(v.totalAreaCm2 === 0, id + ' 是转瓶，totalAreaCm2 应为 0');
      ok(v.growthMode === 'suspension', id + ' 是转瓶，growthMode 应为 suspension');
      ok(isNum(v.maxDensityPerMl) && v.maxDensityPerMl > 0, id + ' 是转瓶但缺少 maxDensityPerMl');
      ok(v.workingVolumeMl && isNum(v.workingVolumeMl.min) && isNum(v.workingVolumeMl.max)
        && v.workingVolumeMl.min < v.workingVolumeMl.max, id + ' 是转瓶但 workingVolumeMl 区间非法');
      if (v.workingVolumeMl) {
        ok(v.volumeMl >= v.workingVolumeMl.min && v.volumeMl <= v.workingVolumeMl.max,
          id + ' 的 volumeMl 不在 workingVolumeMl 区间内');
      }
    } else {
      ok(v.areaCm2 > 0, id + ' 的 areaCm2 应为正数');
      if (v.kind === 'stack') {
        ok(v.areaCm2 % 636 === 0, id + ' 的 areaCm2 应为 636 的整数倍');
      }
    }

    if (v.kind === 'plate') {
      ok(Math.abs(v.totalAreaCm2 - v.areaCm2 * v.wellCount) < 1e-9 * Math.max(1, v.totalAreaCm2),
        id + ' 的 totalAreaCm2 与 areaCm2×wellCount 不一致');
    }
  });
}

/* 分组完整性 */
if (Array.isArray(D.VESSEL_GROUPS)) {
  var grouped = {};
  D.VESSEL_GROUPS.forEach(function (g) {
    ok(isStr(g.id) && isStr(g.name), 'VESSEL_GROUPS 存在 id/name 缺失的分组');
    (g.ids || []).forEach(function (id) {
      if (!VESSELS || !Object.prototype.hasOwnProperty.call(VESSELS, id)) fail('分组 ' + g.id + ' 引用了不存在的器皿 ' + id);
      grouped[id] = true;
    });
  });
  EXPECT_VESSEL_IDS.forEach(function (id) {
    if (!grouped[id]) fail(id + ' 未出现在任何 VESSEL_GROUPS 分组中');
  });
} else {
  fail('CC.Data.VESSEL_GROUPS 缺失');
}

/* ========================================================= 2. 细胞系 ====== */

var LINES = D.LINES, LINE_LIST = D.LINE_LIST;
ok(LINES && typeof LINES === 'object', 'CC.Data.LINES 缺失');
ok(Array.isArray(LINE_LIST), 'CC.Data.LINE_LIST 缺失或不是数组');

EXPECT_LINE_IDS.forEach(function (id) {
  if (!LINE_LIST || LINE_LIST.indexOf(id) < 0) fail('LINE_LIST 缺少 ' + id);
  if (!LINES || !Object.prototype.hasOwnProperty.call(LINES, id)) fail('LINES 缺少记录 ' + id);
});
ok(LINE_LIST && LINE_LIST.length === EXPECT_LINE_IDS.length,
  'LINE_LIST 应有 ' + EXPECT_LINE_IDS.length + ' 项，实为 ' + (LINE_LIST ? LINE_LIST.length : 'n/a'));

var personalities = {};
var colorUse = {};

if (LINES && Array.isArray(LINE_LIST)) {
  LINE_LIST.forEach(function (id) {
    var L = LINES[id];
    if (!L) return;

    LINE_REQUIRED.forEach(function (f) {
      if (L[f] === undefined) fail(id + ' 缺少字段 ' + f);
      else if (L[f] === null && !LINE_NULLABLE[f]) fail(id + ' 的字段 ' + f + ' 为 null（不可空）');
      else if (typeof L[f] === 'number' && !isFinite(L[f])) fail(id + ' 的字段 ' + f + ' 不是有限数字');
    });
    ok(L.id === id, id + ' 的 id 字段不一致：' + L.id);
    ok(isStr(L.name) && isStr(L.alias) && isStr(L.species) && isStr(L.tissue), id + ' 的 name/alias/species/tissue 有空值');

    ok(D.LINE_MORPHOLOGIES.indexOf(L.morphology) >= 0, id + ' 的 morphology 非法：' + L.morphology);
    ok(D.LINE_GROWTH_MODES.indexOf(L.growthMode) >= 0, id + ' 的 growthMode 非法：' + L.growthMode);
    ok(ACCESSORIES.indexOf(L.accessory) >= 0, id + ' 的 accessory 非法：' + L.accessory);
    ok(D.LINE_COLORS.indexOf(L.color) >= 0, id + ' 的 color 不在允许色板内：' + L.color);
    ok(HEX_RE.test(String(L.accent)), id + ' 的 accent 非法：' + L.accent);
    ok(D.LINE_ACCENT_OF && D.LINE_ACCENT_OF[L.color] === L.accent,
      id + ' 的 accent 不是 color ' + L.color + ' 的浅色同胞（应为 ' + (D.LINE_ACCENT_OF || {})[L.color] + '）');

    ok(Object.prototype.hasOwnProperty.call(D.MEDIA, L.mediumId),
      id + ' 的 mediumId「' + L.mediumId + '」不在 MEDIA 中');
    ok(Array.isArray(L.supplements) && L.supplements.length > 0, id + ' 的 supplements 不是非空数组');
    (L.supplements || []).forEach(function (s) {
      ok(Object.prototype.hasOwnProperty.call(D.SUPPLEMENTS, s), id + ' 的添加剂「' + s + '」不在 SUPPLEMENTS 中');
    });

    ok(isNum(L.splitMin) && isNum(L.splitMax) && L.splitMin < L.splitMax, id + ' 的 splitMin 未小于 splitMax（' + L.splitMin + '/' + L.splitMax + '）');
    ok(isNum(L.seedDensity) && L.seedDensity > 0, id + ' 的 seedDensity 必须 > 0');
    ok(isNum(L.doublingTimeH) && L.doublingTimeH > 0, id + ' 的 doublingTimeH 必须 > 0');
    ok(isNum(L.maxPassage) && L.maxPassage > 0, id + ' 的 maxPassage 必须 > 0');
    ok(isNum(L.bsl) && L.bsl >= 1 && L.bsl <= 4, id + ' 的 bsl 非法：' + L.bsl);
    ok(['trypsin', 'scrape', 'edta', 'accutase', 'none'].indexOf(L.detachBy) >= 0, id + ' 的 detachBy 非法：' + L.detachBy);
    ok(isNum(L.cryoDensity) && L.cryoDensity > 0, id + ' 的 cryoDensity 必须 > 0');
    ok(isNum(L.thawViability) && L.thawViability > 0 && L.thawViability <= 100, id + ' 的 thawViability 非法：' + L.thawViability);
    ok(isNum(L.mediumChangePerWeek) && L.mediumChangePerWeek > 0, id + ' 的 mediumChangePerWeek 非法');
    ok(isNum(L.serumPct) && L.serumPct >= 0, id + ' 的 serumPct 非法');
    ok(L.seedDensityUnit === 'cells/cm2' || L.seedDensityUnit === 'cells/mL', id + ' 的 seedDensityUnit 非法：' + L.seedDensityUnit);

    if (L.growthMode === 'suspension') {
      ok(isNum(L.maxDensityPerMl) && L.maxDensityPerMl > 0, id + ' 为悬浮系但缺少 maxDensityPerMl');
      ok(L.rhoMax === null, id + ' 为悬浮系，rhoMax 应为 null');
      ok(L.seedDensityUnit === 'cells/mL', id + ' 为悬浮系，seedDensityUnit 应为 cells/mL');
    } else {
      ok(isNum(L.rhoMax) && L.rhoMax > 0, id + ' 为贴壁系但缺少 rhoMax');
      ok(L.seedDensityUnit === 'cells/cm2', id + ' 为贴壁系，seedDensityUnit 应为 cells/cm2');
      if (L.growthMode === 'adherent') ok(L.maxDensityPerMl === null, id + ' 为贴壁系，maxDensityPerMl 应为 null');
    }

    // personality
    if (!isStr(L.personality)) {
      fail(id + ' 缺少 personality');
    } else {
      if (personalities[L.personality]) {
        fail('personality 重复：' + id + ' 与 ' + personalities[L.personality] + ' 都是「' + L.personality + '」');
      } else {
        personalities[L.personality] = id;
      }
      var len = L.personality.length;
      if (len < 12 || len > 26) warn(id + ' 的 personality 长度 ' + len + ' 字（期望 12–24）');
    }

    colorUse[L.color] = (colorUse[L.color] || 0) + 1;
  });
}

/* ========================================================= 3. 培养基 ====== */

var MEDIA = D.MEDIA, SUPPLEMENTS = D.SUPPLEMENTS;
ok(MEDIA && typeof MEDIA === 'object', 'CC.Data.MEDIA 缺失');
ok(SUPPLEMENTS && typeof SUPPLEMENTS === 'object', 'CC.Data.SUPPLEMENTS 缺失');

EXPECT_MEDIA_IDS.forEach(function (id) {
  if (!Object.prototype.hasOwnProperty.call(MEDIA, id)) fail('MEDIA 缺少 ' + id);
});
EXPECT_SUPPLEMENT_IDS.forEach(function (id) {
  if (!Object.prototype.hasOwnProperty.call(SUPPLEMENTS, id)) fail('SUPPLEMENTS 缺少 ' + id);
});
ok(Array.isArray(D.MEDIA_LIST) && D.MEDIA_LIST.length === EXPECT_MEDIA_IDS.length,
  'MEDIA_LIST 应有 ' + EXPECT_MEDIA_IDS.length + ' 项');
ok(Array.isArray(D.SUPPLEMENT_LIST) && D.SUPPLEMENT_LIST.length === EXPECT_SUPPLEMENT_IDS.length,
  'SUPPLEMENT_LIST 应有 ' + EXPECT_SUPPLEMENT_IDS.length + ' 项');

Object.keys(MEDIA).forEach(function (id) {
  var m = MEDIA[id];
  ok(m.id === id, 'MEDIA.' + id + ' 的 id 字段不一致：' + m.id);
  ok(isStr(m.name) && isStr(m.short), 'MEDIA.' + id + ' 的 name/short 为空');
  ok(isNum(m.co2Pct) && m.co2Pct >= 0 && m.co2Pct <= 20, 'MEDIA.' + id + ' 的 co2Pct 非法：' + m.co2Pct);
  ok(Array.isArray(m.users), 'MEDIA.' + id + ' 的 users 不是数组');
  ok(HEX_RE.test(String(m.color)), 'MEDIA.' + id + ' 的 color 非法：' + m.color);
  ok(isNum(m.costPerMl) && m.costPerMl > 0, 'MEDIA.' + id + ' 的 costPerMl 非法：' + m.costPerMl);
});
Object.keys(SUPPLEMENTS).forEach(function (id) {
  var s = SUPPLEMENTS[id];
  ok(s.id === id, 'SUPPLEMENTS.' + id + ' 的 id 字段不一致：' + s.id);
  ok(isStr(s.name) && isStr(s.short) && isStr(s.conc) && isStr(s.stock), 'SUPPLEMENTS.' + id + ' 有必填字符串为空');
  ok(HEX_RE.test(String(s.color || '#19c8b9')), 'SUPPLEMENTS.' + id + ' 的 color 非法');
});

/* ======================================================= 4. pH 色卡 ====== */

ok(typeof D.pHColor === 'function', 'CC.Data.pHColor 缺失');
ok(typeof D.mixHex === 'function', 'CC.Data.mixHex 缺失');
ok(Array.isArray(D.pH_STOPS) && D.pH_STOPS.length >= 2, 'CC.Data.pH_STOPS 缺失');

if (typeof D.pHColor === 'function') {
  var first = D.pH_STOPS[0];
  var last = D.pH_STOPS[D.pH_STOPS.length - 1];
  var low = D.pHColor(5), high = D.pHColor(9);
  ok(low.color === first.color && low.status === 'acid', 'pHColor(5) 未钳制到首个色标/acid：' + JSON.stringify(low));
  ok(high.color === last.color && high.status === 'strongly-alkaline', 'pHColor(9) 未钳制到末个色标/strongly-alkaline：' + JSON.stringify(high));
  ok(D.mixHex('#000000', '#ffffff', 0.5) === '#808080', 'mixHex 插值不正确：' + D.mixHex('#000000', '#ffffff', 0.5));
  ok(HEX_RE.test(D.mixHex('#e8734a', '#b06fd0', 0.37)), 'mixHex 返回非法 hex');
}

/* pH 表 + 色相单调性 */
var pHRows = [];
if (typeof D.pHColor === 'function') {
  var prevUnwrapped = null;
  var monotonic = true;
  for (var p10 = 50; p10 <= 90; p10 += 5) {
    var p = p10 / 10;
    var r = D.pHColor(p);
    ok(HEX_RE.test(String(r.color)), 'pHColor(' + p + ') 返回非法 hex：' + r.color);
    ok(['acid', 'slightly-acid', 'optimal', 'alkaline', 'strongly-alkaline'].indexOf(r.status) >= 0,
      'pHColor(' + p + ') 的 status 非法：' + r.status);
    var hue = hueOf(r.color);
    var unwrapped = hue;
    if (prevUnwrapped !== null) {
      while (unwrapped - prevUnwrapped > 180) unwrapped -= 360;
      while (unwrapped - prevUnwrapped < -180) unwrapped += 360;
      if (unwrapped > prevUnwrapped + 1e-6) monotonic = false; // 黄→橙→红→粉→紫 应为持续下降
    }
    prevUnwrapped = unwrapped;
    pHRows.push({ pH: p, color: r.color, label: r.label, status: r.status, hue: hue, unwrapped: unwrapped });
  }
  ok(monotonic, 'pHColor 的颜色在 5→9 上不是单调地向紫端移动（色相方向不单调）');
}

/* ============================================================== 输出 ====== */

function table(header, rows) {
  var widths = header.map(function (h) { return h.length; });
  rows.forEach(function (r) {
    r.forEach(function (c, i) {
      var len = 0, s = String(c);
      for (var j = 0; j < s.length; j++) len += (s.charCodeAt(j) > 0x2e80) ? 2 : 1;
      if (len > widths[i]) widths[i] = len;
    });
  });
  function fmt(cells) {
    return cells.map(function (c, i) { return pad(c, widths[i]); }).join(' | ').replace(/\s+$/, '');
  }
  console.log(fmt(header));
  console.log(widths.map(function (w) { return line(w); }).join('-+-'));
  rows.forEach(function (r) { console.log(fmt(r)); });
}

console.log('');
console.log('== pH 色卡（酚红，domain-spec §4.3） ==');
console.log(pad('pH', 6) + pad('color', 10) + pad('label', 8) + pad('status', 20) + 'hue(°)');
pHRows.forEach(function (r) {
  console.log(pad(r.pH.toFixed(1), 6) + pad(r.color, 10) + pad(r.label, 8) + pad(r.status, 20) + r.hue.toFixed(0));
});

console.log('');
console.log('== 细胞系（' + EXPECT_LINE_IDS.length + ' 系） ==');
var lineRows = EXPECT_LINE_IDS.map(function (id) {
  var L = LINES[id] || {};
  return [
    id,
    L.name || '?',
    num(L.doublingTimeH) + 'h',
    L.rhoMax == null ? (L.maxDensityPerMl ? num(L.maxDensityPerMl) + '/mL' : '-') : num(L.rhoMax),
    L.splitMin + ':' + L.splitMax,
    L.mediumId || '?',
    (L.color || '?') + ' ' + (L.accessory || '')
  ];
});
table(['line id', 'name', 'Td', 'rhoMax', 'split', 'medium', 'color / accessory'], lineRows);

console.log('');
console.log('== 器皿（' + EXPECT_VESSEL_IDS.length + ' 种） ==');
var vesselRows = EXPECT_VESSEL_IDS.map(function (id) {
  var v = VESSELS[id] || {};
  return [
    id,
    num(v.areaCm2) + ' cm²' + (v.kind === 'plate' ? '/孔' : ''),
    num(v.volumeMl) + ' mL' + (v.kind === 'plate' ? '（' + num(v.volumePerWellMl) + '/孔）' : ''),
    v.kind === 'plate' ? (v.rows + '×' + v.cols + '=' + v.wellCount) : '1',
    num(v.cellsAtConfluence),
    '$' + v.costUsd
  ];
});
table(['vessel id', 'area', 'volume', 'wells', 'cells@100%', 'cost'], vesselRows);

console.log('');
console.log('== 培养基（' + EXPECT_MEDIA_IDS.length + ' 种） ==');
table(['media id', 'name', 'glucose', 'CO₂', 'color', '$/mL', 'users'],
  EXPECT_MEDIA_IDS.map(function (id) {
    var m = MEDIA[id] || {};
    return [id, m.name || '?', m.glucose || '?', (m.co2Pct == null ? '?' : m.co2Pct + '%'), m.color || '?', m.costPerMl, (m.users || []).join('/')];
  }));

console.log('');
console.log('== 添加剂（' + EXPECT_SUPPLEMENT_IDS.length + ' 种） ==');
table(['supplement id', 'name', 'short', 'conc', 'stock'],
  EXPECT_SUPPLEMENT_IDS.map(function (id) {
    var s = SUPPLEMENTS[id] || {};
    return [id, s.name || '?', s.short || '?', s.conc || '?', s.stock || '?'];
  }));

/* ========================================================== 结果 ====== */

if (warnings.length) {
  console.log('');
  console.log('提示（不影响判定）：');
  warnings.forEach(function (w) { console.log('  · ' + w); });
}

console.log('');
if (failures.length) {
  console.log('FAIL — ' + failures.length + ' 项问题：');
  failures.forEach(function (f, i) { console.log('  ' + (i + 1) + '. ' + f); });
  process.exit(1);
} else {
  console.log('PASS — 器皿 ' + EXPECT_VESSEL_IDS.length + ' 种、细胞系 ' + EXPECT_LINE_IDS.length +
    ' 系、培养基 ' + EXPECT_MEDIA_IDS.length + ' 种、添加剂 ' + EXPECT_SUPPLEMENT_IDS.length + ' 种，全部校验通过。');
  process.exit(0);
}
