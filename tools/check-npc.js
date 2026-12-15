#!/usr/bin/env node
/* =============================================================================
 * tools/check-npc.js — 神经/胶质扩展（celllines-npc.js）数据校验（Node，零依赖）
 * 用法： node tools/check-npc.js
 *
 * 做三件事：
 *   1. 造一个假的 window/document，按顺序（media → vessels → celllines →
 *      celllines-npc → art/cells）用 vm.runInThisContext 加载传统脚本；
 *   2. 校验新增 16 系的字段完整性、枚举合法性、与既有 23 系的一致性；
 *   3. 打印速览表与 PASS/FAIL，任何一项失败以非零码退出。
 * ========================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');
var FILES = [
  'js/data/media.js',
  'js/data/vessels.js',
  'js/data/celllines.js',
  'js/data/celllines-npc.js',
  'js/art/cells.js'
];

/* 本扩展必须提供的 16 个 id */
var EXPECT_IDS = [
  'hmc3', 'chme3', 'bv2',
  'astroc', 'ipsc-astro', 'svgp12',
  'u87', 'u251',
  'shsy5y-npc', 'nsc', 'ipsc-npc',
  'ht22', 'n2a', 'pc12',
  'oligodendrocyte', 'bend3'
];

var REQUIRED = [
  'id', 'name', 'alias', 'species', 'tissue', 'morphology', 'growthMode', 'doublingTimeH',
  'rhoMax', 'maxDensityPerMl', 'mediumId', 'serumPct', 'serumType', 'supplements',
  'splitMin', 'splitMax', 'seedDensity', 'seedDensityUnit', 'maxPassage', 'bsl',
  'detachBy', 'mediumChangePerWeek', 'cryoDensity', 'thawViability', 'quirk',
  'personality', 'color', 'accent', 'accessory'
];
/* 文档化可空字段 */
var NULLABLE = { rhoMax: true, maxDensityPerMl: true };
var DETACH = ['trypsin', 'scrape', 'edta', 'accutase', 'none'];
var GROWTH = ['adherent', 'suspension', 'mixed'];
var HEX_RE = /^#[0-9a-f]{6}$/i;

var failures = [];
function fail(msg) { failures.push(msg); }
function ok(cond, msg) { if (!cond) fail(msg); return !!cond; }
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function isStr(v) { return typeof v === 'string' && v.length > 0; }

/* ---------------------------------------------------------------- 载入 ---- */

var win = {};
var docStub = {
  createElement: function () {
    return { style: {}, classList: { add: function () {}, remove: function () {}, toggle: function () {} },
      appendChild: function () {}, setAttribute: function () {}, addEventListener: function () {} };
  },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  body: { appendChild: function () {}, removeChild: function () {} }
};
win.CC = {};
global.window = win;
global.CC = win.CC;
global.document = docStub;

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
    vm.runInThisContext(code, { filename: rel });
  } catch (e) {
    console.error('加载 ' + rel + ' 时抛错：' + e.message);
    process.exit(2);
  }
});

var CC = win.CC;
var D = CC && CC.Data;
if (!D || !D.LINES || !D.LINE_LIST) {
  console.error('window.CC.Data.LINES 不存在：脚本没有正确挂载');
  process.exit(2);
}
if (!CC.Art || !CC.Art.cells || !CC.Art.cells.MORPHOLOGIES) {
  console.error('CC.Art.cells.MORPHOLOGIES 不存在：art/cells.js 没有正确挂载');
  process.exit(2);
}
var MORPHOLOGIES = CC.Art.cells.MORPHOLOGIES;
var COLORS = D.LINE_COLORS;
var ACCESSORIES = D.LINE_ACCESSORIES;

/* ------------------------------------------------------------ 工具函数 ---- */

function pad(s, n) {
  s = String(s == null ? '' : s);
  var len = 0;
  for (var i = 0; i < s.length; i++) len += (s.charCodeAt(i) > 0x2e80) ? 2 : 1;
  var out = s;
  while (len < n) { out += ' '; len++; }
  return out;
}
function num(v) {
  if (!isNum(v)) return String(v);
  if (v === 0) return '0';
  var a = Math.abs(v);
  if (a >= 1e5 || a < 0.01) {
    var e = Math.floor(Math.log(a) / Math.LN10 + 1e-9);
    var m = Math.round((v / Math.pow(10, e)) * 100) / 100;
    if (Math.abs(m) >= 10) { m = Math.round((m / 10) * 100) / 100; e += 1; }
    return m + 'e' + e;
  }
  var p = Math.pow(10, a < 1 ? 4 : 3);
  return String(Math.round(v * p) / p);
}

/* =========================================================== 1. 存在性 === */

EXPECT_IDS.forEach(function (id) {
  ok(Object.prototype.hasOwnProperty.call(D.LINES, id), 'LINES 缺少记录 ' + id);
  ok(D.LINE_LIST.indexOf(id) >= 0, 'LINE_LIST 缺少 ' + id);
});

/* =========================================================== 2. 字段 === */

var rows = [];
EXPECT_IDS.forEach(function (id) {
  var L = D.LINES[id];
  if (!L) return;

  REQUIRED.forEach(function (f) {
    if (L[f] === undefined) fail(id + ' 缺少字段 ' + f);
    else if (L[f] === null && !NULLABLE[f]) fail(id + ' 的字段 ' + f + ' 为 null（不可空）');
    else if (typeof L[f] === 'number' && !isFinite(L[f])) fail(id + ' 的字段 ' + f + ' 不是有限数字');
  });

  ok(L.id === id, id + ' 的 id 字段不一致：' + L.id);
  ok(isStr(L.name) && isStr(L.alias) && isStr(L.species) && isStr(L.tissue), id + ' 的 name/alias/species/tissue 有空值');
  ok(isStr(L.quirk), id + ' 的 quirk 为空');

  ok(MORPHOLOGIES.indexOf(L.morphology) >= 0, id + ' 的 morphology 不在 art 支持集合内：' + L.morphology);
  ok(GROWTH.indexOf(L.growthMode) >= 0, id + ' 的 growthMode 非法：' + L.growthMode);
  ok(DETACH.indexOf(L.detachBy) >= 0, id + ' 的 detachBy 非法：' + L.detachBy);
  ok(ACCESSORIES.indexOf(L.accessory) >= 0, id + ' 的 accessory 非法：' + L.accessory);

  ok(COLORS.indexOf(L.color) >= 0, id + ' 的 color 不在 13 色马卡龙色板内：' + L.color);
  ok(HEX_RE.test(String(L.accent)), id + ' 的 accent 非法（应为 #rrggbb）：' + L.accent);
  if (D.LINE_ACCENT_OF && COLORS.indexOf(L.color) >= 0) {
    ok(D.LINE_ACCENT_OF[L.color] === L.accent,
      id + ' 的 accent 不是 color ' + L.color + ' 的浅色同胞（应为 ' + D.LINE_ACCENT_OF[L.color] + '）');
  }

  ok(Object.prototype.hasOwnProperty.call(D.MEDIA, L.mediumId), id + ' 的 mediumId「' + L.mediumId + '」不在 MEDIA 中');
  ok(Array.isArray(L.supplements) && L.supplements.length > 0, id + ' 的 supplements 不是非空数组');
  (L.supplements || []).forEach(function (s) {
    ok(Object.prototype.hasOwnProperty.call(D.SUPPLEMENTS, s), id + ' 的添加剂「' + s + '」不在 SUPPLEMENTS 中');
  });

  ok(isNum(L.splitMin) && isNum(L.splitMax) && L.splitMin < L.splitMax, id + ' 的 splitMin 未小于 splitMax（' + L.splitMin + '/' + L.splitMax + '）');
  ok(isNum(L.seedDensity) && L.seedDensity > 0, id + ' 的 seedDensity 必须 > 0');
  ok(isNum(L.doublingTimeH) && L.doublingTimeH > 0, id + ' 的 doublingTimeH 必须 > 0');
  ok(isNum(L.maxPassage) && L.maxPassage > 0, id + ' 的 maxPassage 必须 > 0');
  ok(isNum(L.bsl) && L.bsl >= 1 && L.bsl <= 4, id + ' 的 bsl 非法：' + L.bsl);
  ok(isNum(L.serumPct) && L.serumPct >= 0, id + ' 的 serumPct 非法：' + L.serumPct);
  ok(isStr(L.serumType), id + ' 的 serumType 为空');
  ok(L.seedDensityUnit === 'cells/cm2' || L.seedDensityUnit === 'cells/mL', id + ' 的 seedDensityUnit 非法：' + L.seedDensityUnit);
  ok(isNum(L.mediumChangePerWeek) && L.mediumChangePerWeek > 0, id + ' 的 mediumChangePerWeek 非法');
  ok(isNum(L.cryoDensity) && L.cryoDensity > 0, id + ' 的 cryoDensity 必须 > 0');
  ok(isNum(L.thawViability) && L.thawViability > 0 && L.thawViability <= 100, id + ' 的 thawViability 非法：' + L.thawViability);

  if (L.growthMode === 'suspension') {
    ok(isNum(L.maxDensityPerMl) && L.maxDensityPerMl > 0, id + ' 为悬浮系但缺少 maxDensityPerMl');
    ok(L.rhoMax === null, id + ' 为悬浮系，rhoMax 应为 null');
    ok(L.seedDensityUnit === 'cells/mL', id + ' 为悬浮系，seedDensityUnit 应为 cells/mL');
  } else {
    ok(isNum(L.rhoMax) && L.rhoMax > 0, id + ' 为贴壁/混合系但缺少 rhoMax');
    ok(L.seedDensityUnit === 'cells/cm2', id + ' 为贴壁/混合系，seedDensityUnit 应为 cells/cm2');
    if (L.growthMode === 'adherent') ok(L.maxDensityPerMl === null, id + ' 为贴壁系，maxDensityPerMl 应为 null');
  }

  ok(isStr(L.personality) && L.personality.length >= 12 && L.personality.length <= 24,
    id + ' 的 personality 长度应为 12–24 字（实为 ' + (L.personality ? L.personality.length : 0) + '）');

  rows.push([
    L.id, L.name, num(L.doublingTimeH) + 'h',
    L.rhoMax == null ? (L.maxDensityPerMl ? num(L.maxDensityPerMl) + '/mL' : '-') : num(L.rhoMax),
    L.mediumId, L.bsl, L.color, L.accessory
  ]);
});

/* ==================================================== 3. personality 唯一 === */

var seen = {}, dups = [];
D.LINE_LIST.forEach(function (id) {
  var L = D.LINES[id];
  if (!L || !isStr(L.personality)) return;
  if (Object.prototype.hasOwnProperty.call(seen, L.personality)) {
    dups.push(seen[L.personality] + ' / ' + id + ' → 「' + L.personality + '」');
  } else {
    seen[L.personality] = id;
  }
});
ok(dups.length === 0, 'personality 在全部细胞系中重复：\n    ' + dups.join('\n    '));

/* ====================================================== 4. neural 分组 === */

var g = (D.LINE_GROUPS || []).filter(function (x) { return x.id === 'neural'; })[0];
ok(!!g, "LINE_GROUPS 缺少 'neural' 分组");
if (g) {
  ok(isStr(g.name), 'neural 分组缺少 name');
  var gids = (g.ids || []).slice();
  var want = EXPECT_IDS.slice();
  var miss = want.filter(function (id) { return gids.indexOf(id) < 0; });
  var extra = gids.filter(function (id) { return want.indexOf(id) < 0; });
  ok(miss.length === 0, 'neural 分组缺少：' + miss.join(', '));
  ok(extra.length === 0, 'neural 分组多出非新增 id：' + extra.join(', '));
  ok(gids.length === EXPECT_IDS.length, 'neural 分组应恰好含 ' + EXPECT_IDS.length + ' 系，实为 ' + gids.length);
}

/* ============================================================== 输出 ===== */

function table(header, data) {
  var widths = header.map(function (h) { return h.length; });
  data.forEach(function (r) {
    r.forEach(function (c, i) {
      var len = 0, s = String(c);
      for (var j = 0; j < s.length; j++) len += (s.charCodeAt(j) > 0x2e80) ? 2 : 1;
      if (len > widths[i]) widths[i] = len;
    });
  });
  function fmt(cells) { return cells.map(function (c, i) { return pad(c, widths[i]); }).join(' | ').replace(/\s+$/, ''); }
  console.log(fmt(header));
  console.log(widths.map(function (w) { return new Array(w + 1).join('-'); }).join('-+-'));
  data.forEach(function (r) { console.log(fmt(r)); });
}

console.log('');
console.log('== 神经/胶质扩展（' + EXPECT_IDS.length + ' 系；既有 ' + (D.LINE_LIST.length - EXPECT_IDS.length) + ' 系，共 ' + D.LINE_LIST.length + ' 系） ==');
table(['id', 'name', 'Td', 'rhoMax', 'medium', 'bsl', 'color', 'accessory'], rows);

if (dups.length) {
  console.log('');
  console.log('personality 重复：');
  dups.forEach(function (d) { console.log('  · ' + d); });
}

console.log('');
if (failures.length) {
  console.log('FAIL — ' + failures.length + ' 项问题：');
  failures.forEach(function (f, i) { console.log('  ' + (i + 1) + '. ' + f); });
  process.exit(1);
} else {
  console.log('PASS — 神经/胶质 ' + EXPECT_IDS.length + ' 系全部校验通过（morphology / color / accent / mediumId / detachBy / personality / neural 分组）。');
  process.exit(0);
}
