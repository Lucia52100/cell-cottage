#!/usr/bin/env node
/* ==========================================================================
 * tools/check-vessels.js — 器皿美术模块自检（Node，零依赖）
 *
 *   node tools/check-vessels.js
 *
 * 检查项：
 *   1. cells.js（若存在）→ vessels.js 能在伪 window 环境下加载
 *   2. 21 种器皿 render() / icon() / shapeOnly() / aspect() 全部可调用
 *   3. 每个字符串：<svg 开头、</svg> 结尾、标签配平、无 <style、无 fetch(、
 *      除 xmlns 外无 http://
 *   4. 全部产物里的 id="..." 全局零重复
 *   5. plateMap() 的 data-well=" 数量严格等于孔数（6/12/24/48/96/384）
 *   6. 垃圾输入不抛异常；文本转义正确
 *   7. 打印 plate-96 的 render() / plateMap() 元素数
 * ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CELLS = path.join(ROOT, 'js', 'art', 'cells.js');
const VESSELS = path.join(ROOT, 'js', 'art', 'vessels.js');
const DATA = path.join(ROOT, 'js', 'data', 'vessels.js');

const TYPE_IDS = [
  'flask-t25', 'flask-t75', 'flask-t175', 'flask-t225',
  'dish-35', 'dish-60', 'dish-100', 'dish-150',
  'plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96', 'plate-384',
  'stack-1', 'stack-2', 'stack-4', 'stack-10',
  'spinner-125', 'spinner-250', 'spinner-500'
];
const PLATE_WELLS = { 'plate-6': 6, 'plate-12': 12, 'plate-24': 24, 'plate-48': 48, 'plate-96': 96, 'plate-384': 384 };

let failures = 0;
let checks = 0;
const notes = [];

function ok(msg) { checks++; }
function fail(msg) { checks++; failures++; console.log('  FAIL  ' + msg); }
function note(msg) { notes.push(msg); }
function assert(cond, msg) { if (cond) ok(msg); else fail(msg); }

/* ------------------------------------------------------------ 伪浏览器环境 */
function makeWindow() {
  const el = () => ({
    setAttribute() {}, getAttribute() { return null; }, appendChild() {},
    removeChild() {}, style: {}, dataset: {}, classList: { add() {}, remove() {} },
    innerHTML: '', textContent: '', children: [], firstChild: null
  });
  const doc = {
    createElement: el, createElementNS: el, documentElement: el(),
    body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}
  };
  const win = {
    document: doc, navigator: { userAgent: 'node' }, location: { href: 'file:///' },
    setTimeout, clearTimeout, console, Math, Date, JSON
  };
  win.window = win;
  return win;
}

function loadScript(file, win) {
  const code = fs.readFileSync(file, 'utf8');
  // 传统脚本语义：在伪 window 下执行
  const fn = new Function('window', 'document', 'navigator', 'self', 'console', code);
  fn(win, win.document, win.navigator, win, console);
}

/* ------------------------------------------------------- 结构/合法性检查 */
const TAG_RE = /<(\/?)([A-Za-z][A-Za-z0-9:_.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;

function scanTags(svg) {
  const stack = [];
  const problems = [];
  let count = 0;
  let m;
  TAG_RE.lastIndex = 0;
  const body = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<![^>]*>/g, '');
  while ((m = TAG_RE.exec(body)) !== null) {
    const closing = m[1] === '/';
    const name = m[2];
    const selfClose = m[4] === '/';
    if (closing) {
      const top = stack.pop();
      if (top !== name) problems.push('标签不匹配: </' + name + '> 对 ' + (top === undefined ? '(空栈)' : '<' + top + '>'));
    } else {
      count++;
      if (!selfClose) stack.push(name);
    }
  }
  if (stack.length) problems.push('未闭合标签: ' + stack.join(','));
  return { count, problems };
}

const idsSeen = new Map();
function collectIds(svg, label) {
  const re = /\sid\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(svg)) !== null) {
    const id = m[1];
    if (idsSeen.has(id)) idsSeen.set(id, idsSeen.get(id) + 1);
    else idsSeen.set(id, 1);
  }
}

function checkSvg(svg, label, opts) {
  opts = opts || {};
  if (typeof svg !== 'string') { fail(label + ': 返回值不是字符串 (' + typeof svg + ')'); return null; }
  if (!/^<svg[\s>]/.test(svg)) fail(label + ': 未以 <svg 开头');
  else ok();
  if (!/<\/svg>$/.test(svg)) fail(label + ': 未以 </svg> 结尾');
  else ok();
  if (!/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) fail(label + ': 根 svg 缺 xmlns');
  else ok();
  if (!/\sviewBox="/.test(svg)) fail(label + ': 根 svg 缺 viewBox');
  else ok();
  if (!/\swidth="/.test(svg) || !/\sheight="/.test(svg)) fail(label + ': 根 svg 缺 width/height');
  else ok();
  if (/<style/i.test(svg)) fail(label + ': 含 <style');
  else ok();
  if (/<filter/i.test(svg)) fail(label + ': 含 <filter');
  else ok();
  if (/<script/i.test(svg)) fail(label + ': 含 <script');
  else ok();
  if (/<img/i.test(svg)) fail(label + ': 含 <img');
  else ok();
  if (/fetch\s*\(/.test(svg)) fail(label + ': 含 fetch(');
  else ok();
  const badHttp = (svg.match(/http:\/\/[^"'\s]*/g) || []).filter(u => u !== 'http://www.w3.org/2000/svg' && u !== 'http://www.w3.org/1999/xlink');
  if (badHttp.length) fail(label + ': 含非 xmlns 的 http:// → ' + badHttp.slice(0, 2).join(', '));
  else ok();
  const sc = scanTags(svg);
  if (sc.problems.length) fail(label + ': ' + sc.problems.slice(0, 3).join(' | '));
  else ok();
  collectIds(svg, label);
  if (opts.maxElems && sc.count > opts.maxElems) fail(label + ': 元素数 ' + sc.count + ' 超过预算 ' + opts.maxElems);
  else ok();
  return sc.count;
}

/* ------------------------------------------------------------------- 主流程 */
console.log('=== Cell Cottage · vessels.js 自检 ===\n');

const win = makeWindow();

console.log('[1] 加载脚本');
if (fs.existsSync(CELLS)) {
  try { loadScript(CELLS, win); console.log('  cells.js 已加载（CC.Art.cells.population = ' + (typeof (win.CC.Art.cells || {}).population) + '）'); }
  catch (e) { console.log('  NOTE  cells.js 存在但加载失败（将使用兜底点阵）：' + e.message); }
} else {
  console.log('  NOTE  js/art/cells.js 不存在 —— 使用 vessels.js 内置兜底点阵（模块必须能独立工作）');
}
loadScript(VESSELS, win);
const V = (win.CC && win.CC.Art && win.CC.Art.vessels) || null;
if (!V) { console.log('\nFAIL: window.CC.Art.vessels 未定义'); process.exit(1); }
console.log('  vessels.js 已加载，version=' + V.version + '，types=' + V.types().length + '\n');

console.log('[2] API 存在性');
['render', 'icon', 'shapeOnly', 'plateMap', 'plateRows', 'plateCols', 'plateWellIds', 'aspect']
  .forEach(k => assert(typeof V[k] === 'function', 'API ' + k + '() 存在'));
assert(V.types().length === 21, '器皿目录 21 种（实际 ' + V.types().length + '）');
TYPE_IDS.forEach(id => assert(V.types().indexOf(id) >= 0, '目录含 ' + id));
console.log('');

console.log('[3] render()：21 种器皿 @ width 200 / confluence 0.75');
let maxFlask = 0, maxPlate96 = 0, maxAny = 0, maxAnyId = '';
TYPE_IDS.forEach(id => {
  const svg = V.render({ typeId: id, width: 200, confluence: 0.75, seed: 7, label: 'P3 · 2.1e6' });
  const n = checkSvg(svg, 'render(' + id + ')', { maxElems: 700 });
  if (n) {
    if (id === 'flask-t75' && n > maxFlask) maxFlask = n;
    if (id === 'plate-96') maxPlate96 = n;
    if (n > maxAny) { maxAny = n; maxAnyId = id; }
    const a = V.aspect(id);
    const expH = Math.round(200 * a[1] / a[0] * 100) / 100;
    const mH = /height="([\d.]+)"/.exec(svg);
    if (!mH || Math.abs(parseFloat(mH[1]) - expH) > 0.6) fail('render(' + id + ') height 与 aspect() 不一致: ' + (mH && mH[1]) + ' vs ' + expH);
    else ok();
  }
});
console.log('  render() 最大元素数：' + maxAnyId + ' = ' + maxAny);
console.log('  render(flask-t75) 元素数 = ' + maxFlask);
console.log('  render(plate-96) 元素数 = ' + maxPlate96 + '\n');

console.log('[4] render() 汇合度梯度 + 生病态 + 高亮 + 倾斜');
[0, 0.02, 0.25, 0.55, 0.85, 1, 1.2, -0.4].forEach(cf => {
  checkSvg(V.render({ typeId: 'flask-t75', width: 200, confluence: cf, seed: 3 }), 'render(t75 conf=' + cf + ')');
});
checkSvg(V.render({ typeId: 'flask-t75', confluence: 0.75, sick: true, seed: 3 }), 'render(t75 sick)');
checkSvg(V.render({ typeId: 'dish-100', confluence: 0.75, highlight: true, tilt: 4, seed: 3, label: 'HeLa P7' }), 'render(dish-100 highlight+tilt+label)');
checkSvg(V.render({ typeId: 'plate-96', confluence: 0.9, sick: true, seed: 3 }), 'render(plate-96 sick)');
checkSvg(V.render({ typeId: 'spinner-250', confluence: 0.6, morphology: 'lymphoid', mood: 'hungry', seed: 3 }), 'render(spinner-250 lymphoid)');
console.log('');

console.log('[5] icon() / shapeOnly()：全部类型 × 24 / 48 px');
TYPE_IDS.forEach(id => {
  [24, 48].forEach(sz => checkSvg(V.icon(id, sz), 'icon(' + id + ',' + sz + ')'));
  checkSvg(V.shapeOnly(id, 200), 'shapeOnly(' + id + ')');
});
console.log('');

console.log('[6] plateMap()：6 种格式，混合状态');
Object.keys(PLATE_WELLS).forEach(fmt => {
  const n = PLATE_WELLS[fmt];
  const ids = V.plateWellIds(fmt);
  assert(ids.length === n, fmt + ' plateWellIds 数量 = ' + n + '（实际 ' + ids.length + '）');
  const wells = {};
  ids.forEach((wid, i) => {
    const mode = i % 7;
    if (mode === 0) return;                                   // 空孔（无条目）
    if (mode === 1) { wells[wid] = { empty: true }; return; } // 显式空孔
    wells[wid] = {
      confluence: (i % 5) / 4,
      color: i % 3 ? '#19c8b9' : '#f2a6c0',
      mediumColor: i % 2 ? '#e8734a' : '#d8673f',
      selected: mode === 2,
      flagged: mode === 3,
      dimmed: mode === 4,
      sick: mode === 5,
      label: mode === 6 ? 'S' + i : null
    };
  });
  const svg = V.plateMap({ format: fmt, width: 300, wells: wells, seed: 11 });
  const elems = checkSvg(svg, 'plateMap(' + fmt + ')', { maxElems: 1400 });
  const got = (svg.match(/data-well="/g) || []).length;
  if (got === n) ok();
  else fail('plateMap(' + fmt + ') data-well=" 数量 = ' + got + '，应为 ' + n);
  const empties = (svg.match(/data-empty="1"/g) || []).length;
  if (empties > 0 && empties < n) ok(); else fail('plateMap(' + fmt + ') data-empty="1" 数量异常: ' + empties);
  if (fmt === 'plate-96') console.log('  plateMap(plate-96) 元素数 = ' + elems + '，data-well = ' + got + '，空孔 = ' + empties);
  else console.log('  plateMap(' + fmt + ') 元素数 = ' + elems + '，data-well = ' + got);
});
console.log('');

console.log('[7] 行列辅助函数');
assert(JSON.stringify(V.plateRows('plate-6')) === '["A","B"]', "plateRows('plate-6') = ['A','B']");
assert(V.plateRows('plate-96').length === 8, "plateRows('plate-96') 8 行");
assert(V.plateRows('plate-384')[15] === 'P', "plateRows('plate-384') 第 16 行 = 'P'");
assert(JSON.stringify(V.plateCols('plate-6')) === '[1,2,3]', "plateCols('plate-6') = [1,2,3]");
assert(V.plateCols('plate-384').length === 24, "plateCols('plate-384') 24 列");
assert(V.plateWellIds('plate-6')[0] === 'A1' && V.plateWellIds('plate-6')[5] === 'B3', "plateWellIds('plate-6') 首尾正确");
assert(V.plateWellIds('plate-24')[7] === 'B2', "plateWellIds('plate-24')[7] = 'B2'");
console.log('');

console.log('[8] 容错：未知/垃圾输入不抛异常');
const junk = [
  () => V.render(),
  () => V.render(null),
  () => V.render({}),
  () => V.render({ typeId: 'not-a-vessel' }),
  () => V.render({ typeId: 42, width: 'abc', confluence: 'x', color: 'nope', mediumColor: 5, label: 123, tilt: 999 }),
  () => V.render({ typeId: 'flask-t75', label: '<b>&"x"</b>' }),
  () => V.icon(),
  () => V.icon('nope'),
  () => V.shapeOnly(),
  () => V.shapeOnly('nope', 0),
  () => V.plateMap(),
  () => V.plateMap({ format: 'nope' }),
  () => V.plateMap({ format: 'plate-96', wells: null, showLabels: false }),
  () => V.plateMap({ format: 'plate-6', wells: { A1: null, A2: 'x', A3: { confluence: 'y', color: 7, label: '<img src=x>' } } }),
  () => V.aspect(),
  () => V.aspect('nope'),
  () => V.plateRows(),
  () => V.plateCols(null),
  () => V.plateWellIds(undefined)
];
junk.forEach((fn, i) => {
  try { const r = fn(); assert(typeof r === 'string' || Array.isArray(r), '垃圾输入 #' + i + ' 返回字符串/数组'); }
  catch (e) { fail('垃圾输入 #' + i + ' 抛异常: ' + e.message); }
});
const escSvg = V.render({ typeId: 'flask-t75', label: '<b>&"x"</b>' });
assert(escSvg.indexOf('<b>') < 0 && escSvg.indexOf('&amp;') >= 0, '标签文本转义（< 与 &）');
const unknownSvg = V.render({ typeId: 'not-a-vessel' });
assert(unknownSvg.indexOf('?') >= 0 && /^<svg/.test(unknownSvg), '未知 typeId 退化为 ? 盒子');
console.log('');

console.log('[9] id 全局唯一性');
const dupes = [];
idsSeen.forEach((count, id) => { if (count > 1) dupes.push(id + ' ×' + count); });
assert(dupes.length === 0, 'id 无重复（共 ' + idsSeen.size + ' 个，重复 ' + dupes.length + ' 个' + (dupes.length ? ' → ' + dupes.slice(0, 5).join(', ') : '') + '）');
// 同一器皿重复渲染也必须拿到新 id
const a = V.render({ typeId: 'flask-t75', seed: 1 });
const b = V.render({ typeId: 'flask-t75', seed: 1 });
assert(a !== b, '两次相同参数的 render() 仍生成不同 id（可同页重复注入）');
console.log('');

console.log('[10] info() / types()（增量便利方法）');
assert(V.info('plate-96').wells === 96, "info('plate-96').wells = 96");
assert(V.info('flask-t75').area === 75, "info('flask-t75').area = 75");
assert(V.info('nope').kind === 'unknown', "info('nope') 退化为 unknown");
console.log('');

console.log('------------------------------------------------------------------');
console.log('检查项 ' + checks + ' 个，失败 ' + failures + ' 个');
if (notes.length) notes.forEach(n => console.log('NOTE: ' + n));
if (failures === 0) {
  console.log('PASS  vessels.js 全部自检通过');
  console.log('      元素数报告：render(flask-t75) = ' + maxFlask + '，render(plate-96) = ' + maxPlate96 + '，全类型最大 = ' + maxAnyId + '(' + maxAny + ')');
  process.exit(0);
} else {
  console.log('FAIL  ' + failures + ' 项未通过');
  process.exit(1);
}
