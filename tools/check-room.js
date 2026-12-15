#!/usr/bin/env node
/* =============================================================================
 * 细胞小屋 · Cell Cottage — tools/check-room.js
 * 零依赖校验器：把 js/art/ui.js 与 js/art/room.js 用假 window 载入，逐项调用所有
 * 公开 API，并对每个返回的 SVG 字符串做结构断言。
 *
 *   node tools/check-room.js
 *
 * 断言：
 *   1. 以 <svg 开头、以 </svg> 结尾
 *   2. 标签配对（自建微型栈检查器）
 *   3. 不含 <style、不含 fetch(、不含除 xmlns 以外的 http://
 *   4. 全流程 id=" 值不重复（不写 id 即为通过）
 *   5. iconNames() 覆盖规范列出的全部图标名
 * 失败打印 FAIL 并以非零码退出。
 * ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILES = [path.join(ROOT, 'js', 'art', 'ui.js'), path.join(ROOT, 'js', 'art', 'room.js')];

const REQUIRED_ICONS = [
  'flask', 'dish', 'plate', 'spinner', 'syringe', 'snowflake', 'thermometer', 'chart', 'book', 'gear',
  'clock', 'warning', 'check', 'plus', 'x', 'play', 'pause', 'fast', 'dna', 'drop', 'trash', 'freeze',
  'thaw', 'count', 'magnifier', 'heart', 'star', 'bug', 'moon', 'sun', 'download', 'upload', 'edit',
  'chevron-right', 'chevron-down', 'chevron-left', 'search', 'filter', 'calendar', 'beaker', 'pipette',
  'glove', 'mask', 'incubator', 'freezer', 'tank', 'lab', 'cells', 'passage', 'media', 'split', 'lineage',
  'stats', 'home', 'settings', 'log', 'info', 'alert', 'minus', 'refresh', 'target', 'grid', 'list', 'lock'
];
const FURNITURE_KEYS = ['incubator', 'bench', 'freezer', 'tank', 'microscope', 'cabinet', 'shelf',
  'waste', 'sink', 'cart', 'centrifuge', 'hood'];
const DECO_KEYS = ['plant', 'poster', 'window', 'mug', 'lamp', 'rug', 'clock', 'cart', 'books',
  'bottle', 'tubeRack', 'petriStack', 'sign', 'rugSmall', 'confetti'];

const errors = [];
const allIds = new Map();          // id 值 -> 首次出现处
let svgCount = 0;

/* ------------------------------------------------------------ 断言工具 --- */
const TAG_RE = /<(\/?)([a-zA-Z][\w:.-]*)((?:"[^"]*"|[^>"])*?)(\/?)>/g;

function checkTags(svg, label) {
  const stack = [];
  let m;
  TAG_RE.lastIndex = 0;
  while ((m = TAG_RE.exec(svg)) !== null) {
    const closing = m[1] === '/';
    const name = m[2];
    const selfClose = m[4] === '/';
    if (closing) {
      const top = stack.pop();
      if (top !== name) {
        errors.push(`${label}: 标签不配对，期望 </${top}> 实得 </${name}>（偏移 ${m.index}）`);
        return;
      }
    } else if (!selfClose) {
      stack.push(name);
    }
  }
  if (stack.length) errors.push(`${label}: 有未闭合标签 ${stack.join(' > ')}`);
}

function checkSvg(svg, label) {
  svgCount++;
  if (typeof svg !== 'string') { errors.push(`${label}: 返回值不是字符串（${typeof svg}）`); return; }
  if (svg.indexOf('<svg') !== 0) errors.push(`${label}: 不以 <svg 开头 → ${svg.slice(0, 40)}`);
  if (!/<\/svg>$/.test(svg)) errors.push(`${label}: 不以 </svg> 结尾`);
  if (!/^<svg[^>]*\bxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) errors.push(`${label}: 根 <svg> 缺少 xmlns`);
  if (!/^<svg[^>]*\bviewBox="/.test(svg)) errors.push(`${label}: 根 <svg> 缺少 viewBox`);
  if (!/^<svg[^>]*\bwidth="/.test(svg)) errors.push(`${label}: 根 <svg> 缺少 width`);
  if (!/^<svg[^>]*\bheight="/.test(svg)) errors.push(`${label}: 根 <svg> 缺少 height`);
  if (/<style/i.test(svg)) errors.push(`${label}: 含 <style`);
  if (/fetch\s*\(/.test(svg)) errors.push(`${label}: 含 fetch(`);
  if (/<filter/i.test(svg)) errors.push(`${label}: 含 <filter`);
  const stripped = svg.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
  if (/http:\/\//.test(stripped)) errors.push(`${label}: 含 xmlns 以外的 http://`);
  if (/&(?!amp;|lt;|gt;|quot;|#\d+;|#x[0-9a-fA-F]+;)/.test(svg)) errors.push(`${label}: 存在未转义的 &`);
  checkTags(svg, label);
  /* id 去重 */
  const idRe = /\sid="([^"]*)"/g;
  let im;
  while ((im = idRe.exec(svg)) !== null) {
    const v = im[1];
    if (allIds.has(v)) errors.push(`${label}: 重复 id="${v}"（首次出现于 ${allIds.get(v)}）`);
    else allIds.set(v, label);
  }
  /* 数值健全性：不应出现 NaN / undefined */
  if (/NaN|undefined/.test(svg)) errors.push(`${label}: 输出中出现 NaN 或 undefined`);
}

function expect(cond, msg) {
  if (!cond) errors.push(msg);
}

/* ------------------------------------------------------------ 载入模块 --- */
const win = {};
for (const f of FILES) {
  const src = fs.readFileSync(f, 'utf8');
  try {
    new Function('window', src)(win);          // eslint-disable-line no-new-func
  } catch (e) {
    errors.push(`载入 ${path.basename(f)} 失败: ${e && e.message}`);
  }
}

const ui = win.CC && win.CC.Art && win.CC.Art.ui;
const room = win.CC && win.CC.Art && win.CC.Art.room;
expect(!!ui, 'window.CC.Art.ui 未定义');
expect(!!room, 'window.CC.Art.room 未定义');

if (ui && room) {
  /* -------------------------------------------------- 1) iconNames 覆盖 -- */
  const names = ui.iconNames();
  expect(Array.isArray(names), 'iconNames() 未返回数组');
  const missing = REQUIRED_ICONS.filter((n) => names.indexOf(n) < 0);
  if (missing.length) errors.push(`iconNames() 缺少图标: ${missing.join(', ')}`);
  const extra = names.filter((n) => REQUIRED_ICONS.indexOf(n) < 0);
  if (extra.length) errors.push(`iconNames() 出现规范外的名字: ${extra.join(', ')}`);

  /* -------------------------------------------------- 2) 图标逐个体检 --- */
  for (const n of names) {
    checkSvg(ui.icon(n), `ui.icon('${n}')`);
    checkSvg(ui.icon(n, { size: 40, stroke: 2.5, fill: '#19c8b9' }), `ui.icon('${n}',{fill})`);
  }
  /* 未知 key 不应抛错 */
  checkSvg(ui.icon('__no_such_icon__'), "ui.icon('__no_such_icon__')");

  /* -------------------------------------------------- 3) 吉祥物 / 徽章 --- */
  for (const mood of ['happy', 'wave', 'think', 'sleep']) {
    checkSvg(ui.mascot({ size: 160, mood }), `ui.mascot({mood:'${mood}'})`);
  }
  checkSvg(ui.mascot({ size: 96, mood: 'wave', name: 'HeLa-P12' }), 'ui.mascot({name})');
  checkSvg(ui.mascot({ size: 96, mood: 'nonsense' }), 'ui.mascot({mood:未知})');
  checkSvg(ui.mascot(), 'ui.mascot()');

  for (const c of ['#19c8b9', '#6fba2c', '#f5c31c', '#e05a5a', '#f28ba8', '#794f27']) {
    checkSvg(ui.badge({ text: 'N 个器皿', color: c, size: 11 }), `ui.badge(${c})`);
    checkSvg(ui.badge({ text: 'T75', color: c, size: 11, dark: true }), `ui.badge(${c},dark)`);
  }
  checkSvg(ui.badge({ text: '' }), 'ui.badge(空文本)');
  checkSvg(ui.badge({ text: 'a & b < c' }), 'ui.badge(转义)');

  for (const t of ['bottom-left', 'bottom', 'bottom-right']) {
    checkSvg(ui.bubble({ width: 120, height: 56, tail: t }), `ui.bubble({tail:'${t}'})`);
    checkSvg(ui.bubble({ width: 48, height: 34, tail: t }), `ui.bubble({tail:'${t}',小尺寸})`);
    checkSvg(ui.bubble({ width: 240, height: 90, tail: t, color: '#19c8b9' }), `ui.bubble({tail:'${t}',大尺寸})`);
  }
  checkSvg(ui.bubble(), 'ui.bubble()');
  checkSvg(ui.bubble({ tail: 'nope' }), 'ui.bubble({tail:未知})');

  for (let v = 1; v <= 5; v++) checkSvg(ui.rating({ value: v, max: 5, size: 14 }), `ui.rating({value:${v}})`);
  checkSvg(ui.rating({ value: 0 }), 'ui.rating({value:0})');

  for (const v of [0.1, 0.5, 0.9, 0, 1, 2, -1]) checkSvg(ui.meter({ value: v }), `ui.meter({value:${v}})`);
  checkSvg(ui.meter({ value: 0.62, label: '汇合度' }), 'ui.meter({label})');

  /* -------------------------------------------------- 4) 房间背景 ------- */
  checkSvg(room.labBackground(), 'room.labBackground()');
  checkSvg(room.labBackground({ theme: 'day', tint: '#f8f8f0' }), "room.labBackground({theme:'day'})");
  const nightBg = room.labBackground({ theme: 'night' });
  checkSvg(nightBg, "room.labBackground({theme:'night'})");
  expect(/preserveAspectRatio="xMidYMid slice"/.test(room.labBackground()), 'labBackground 缺少 preserveAspectRatio="xMidYMid slice"');
  expect(/viewBox="0 0 1200 720"/.test(room.labBackground()), 'labBackground viewBox 不是 0 0 1200 720');
  expect(nightBg.indexOf('#3f4a63') >= 0, 'night 主题未使用深蓝青墙面 #3f4a63');

  /* -------------------------------------------------- 5) 家具 ----------- */
  const STATES = ['idle', 'active', 'alert'];
  for (const k of FURNITURE_KEYS) {
    const asp = room.furnitureAspect(k);
    expect(Array.isArray(asp) && asp.length === 2 && asp[0] > 0 && asp[1] > 0,
      `furnitureAspect('${k}') 不是合法 [w,h]`);
    for (const st of STATES) {
      checkSvg(room.furniture(k, { width: 180, state: st, count: st === 'alert' ? 7 : 0 }), `room.furniture('${k}',${st})`);
    }
    checkSvg(room.furniture(k, { width: 220, theme: 'night' }), `room.furniture('${k}',night)`);
    checkSvg(room.furniture(k, { width: 120, open: true }), `room.furniture('${k}',open)`);
  }
  checkSvg(room.furniture('__nope__'), "room.furniture('__nope__')");
  expect(JSON.stringify(room.furnitureAspect('__nope__')) === '[1,1]', 'furnitureAspect(未知) 应回退 [1,1]');

  /* -------------------------------------------------- 6) 培养箱内部 ----- */
  for (const n of [3, 4]) {
    const it = room.incubatorInterior({ width: 760, height: 440, shelves: n });
    checkSvg(it, `room.incubatorInterior({shelves:${n}})`);
    expect(/viewBox="0 0 760 440"/.test(it), `incubatorInterior shelves=${n} viewBox 不是 0 0 760 440`);
  }
  checkSvg(room.incubatorInterior({ theme: 'night', shelves: 5 }), 'room.incubatorInterior(night,5)');
  checkSvg(room.incubatorInterior({ shelves: 0 }), 'room.incubatorInterior(shelves:0)');

  /* -------------------------------------------------- 7) 装饰道具 ------- */
  for (const k of DECO_KEYS) checkSvg(room.deco(k, 64), `room.deco('${k}')`);
  checkSvg(room.deco('__nope__', 48), "room.deco('__nope__')");
  checkSvg(room.deco('plant'), 'room.deco 缺省 size');

  /* -------------------------------------------------- 8) 非 200 视口 ---- */
  for (const k of FURNITURE_KEYS) {
    const asp = room.furnitureAspect(k);
    const svg = room.furniture(k, { width: 180 });
    const m = /<svg[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"[^>]*width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    expect(!!m, `room.furniture('${k}') 的根属性无法解析`);
    if (m) {
      const vbW = +m[1], vbH = +m[2], w = +m[3], h = +m[4];
      expect(Math.abs(vbW / vbH - asp[0] / asp[1]) < 1e-6, `room.furniture('${k}') viewBox 与 furnitureAspect 不一致`);
      expect(Math.abs(w / h - vbW / vbH) < 0.02, `room.furniture('${k}') 输出 width/height 与 viewBox 比例不符`);
    }
  }
}

/* ------------------------------------------------------------ 元素计数 --- */
function countElements(svg) {
  const m = svg.match(/<(?!\/)[a-zA-Z][\w:.-]*/g);
  return m ? m.length : 0;
}

/* ----------------------------------------------------------------- 报告 --- */
const ok = errors.length === 0;
console.log('细胞小屋 · Cell Cottage — 美术模块校验');
console.log('---------------------------------------------------------');
console.log(`检查的 SVG 字符串：${svgCount}`);
console.log(`id=" 值集合：${allIds.size}（0 = 完全未使用 id，多实例注入安全）`);
if (room) {
  const bgD = room.labBackground({ theme: 'day' });
  const bgN = room.labBackground({ theme: 'night' });
  const inc3 = room.incubatorInterior({ shelves: 3 });
  const inc4 = room.incubatorInterior({ shelves: 4 });
  console.log(`labBackground(day)   元素数：${countElements(bgD)}，长度 ${bgD.length}`);
  console.log(`labBackground(night) 元素数：${countElements(bgN)}，长度 ${bgN.length}`);
  console.log(`incubatorInterior(3) 元素数：${countElements(inc3)}，长度 ${inc3.length}`);
  console.log(`incubatorInterior(4) 元素数：${countElements(inc4)}，长度 ${inc4.length}`);
  console.log('家具比例 furnitureAspect：');
  for (const k of FURNITURE_KEYS) {
    const a = room.furnitureAspect(k);
    console.log(`  ${k.padEnd(12)} ${String(a[0]).padStart(3)}×${String(a[1]).padEnd(3)}  → ${(a[0] / a[1]).toFixed(3)}`);
  }
}
console.log('---------------------------------------------------------');
if (ok) {
  console.log('PASS — 全部断言通过。');
  process.exit(0);
} else {
  console.log(`FAIL — ${errors.length} 个问题：`);
  for (const e of errors.slice(0, 60)) console.log('  · ' + e);
  if (errors.length > 60) console.log(`  … 另有 ${errors.length - 60} 条`);
  process.exit(1);
}
