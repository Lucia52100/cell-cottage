/* 细胞小屋 · 试剂目录校验（无依赖）
   加载 js/data/media.js、js/data/celllines.js、js/data/reagents.js（window 桩，仿 check-integration.js），
   校验 REAGENTS 数据完整性、索引安全性与 searchReagents 行为。
   用法：node tools/check-reagents.js
   退出码：全部通过 0，否则 1。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const fails = [];

function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  \u2713 ' + label); }
  else { fail++; fails.push(label + (extra ? ' \u2014 ' + extra : '')); console.log('  \u2717 ' + label + (extra ? '  [' + extra + ']' : '')); }
}
function section(t) { console.log('\n\u2500\u2500 ' + t + ' ' + '\u2500'.repeat(Math.max(0, 56 - t.length))); }

/* \u2500\u2500 极简环境桩（与 tools/check-integration.js 一致，用 vm.runInThisContext 让裸 CC / window 都能解析） \u2500\u2500 */
const win = {};
const docStub = {
  createElement: () => ({ style: {}, classList: { add() { }, remove() { }, toggle() { } }, appendChild() { }, setAttribute() { }, addEventListener() { } }),
  querySelector: () => null, querySelectorAll: () => [], addEventListener() { },
  body: { appendChild() { }, removeChild() { } }
};
const store = new Map();
const lsStub = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); }
};
win.localStorage = lsStub;
win.CC = {};
global.window = win;
global.CC = win.CC;
global.document = docStub;
global.localStorage = lsStub;

function load(rel) {
  const file = path.join(ROOT, rel);
  const code = fs.readFileSync(file, 'utf8');
  try {
    vm.runInThisContext(code, { filename: rel });
  } catch (e) {
    console.error('加载失败: ' + rel + '\n' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'));
    process.exit(2);
  }
}

section('加载模块');
['js/data/media.js', 'js/data/celllines.js', 'js/data/reagents.js'].forEach(load);
const D = win.CC.Data;
ok(!!D && Array.isArray(D.REAGENTS), 'REAGENTS 已定义');
const R = D.REAGENTS;
const VENDORS = D.REAGENT_VENDORS;
const CATS = D.REAGENT_CATEGORIES;
const LINES = D.LINE_LIST || [];
console.log('    试剂 ' + R.length + ' 种 · 厂商 ' + VENDORS.length + ' 家 · 分类 ' + CATS.length + ' 个 · 细胞系 ' + LINES.length + ' 系');

/* ══════════════════════════════════════════════════════ */
section('1. 数量与基本结构');
ok(R.length >= 120, 'REAGENTS.length >= 120', 'got ' + R.length);
ok(R.length <= 200, 'REAGENTS.length <= 200（目标区间）', 'got ' + R.length);

const idSet = new Set();
const dupIds = [];
for (const r of R) { if (idSet.has(r.id)) dupIds.push(r.id); idSet.add(r.id); }
ok(dupIds.length === 0, 'id 全部唯一', dupIds.join(', '));

const vendorSet = new Set(VENDORS);
const catSet = new Set(CATS.map(c => c.id));
const badVendor = R.filter(r => !vendorSet.has(r.vendor));
const badCat = R.filter(r => !catSet.has(r.category));
ok(badVendor.length === 0, 'vendor 全部 \u2208 REAGENT_VENDORS', badVendor.map(r => r.id + ':' + r.vendor).join(', '));
ok(badCat.length === 0, 'category 全部 \u2208 REAGENT_CATEGORIES', badCat.map(r => r.id + ':' + r.category).join(', '));

const REQUIRED = ['id', 'name', 'nameEn', 'vendor', 'cat', 'size', 'category', 'priceUsd', 'note', 'usedFor'];
const missing = [];
for (const r of R) {
  for (const f of REQUIRED) {
    if (!Object.prototype.hasOwnProperty.call(r, f) || r[f] === undefined || r[f] === null) {
      missing.push(r.id + '.' + f);
    }
  }
}
ok(missing.length === 0, '每条记录都有全部必需字段', missing.slice(0, 8).join(', '));

const badPrice = R.filter(r => typeof r.priceUsd !== 'number' || !(r.priceUsd > 0) || !isFinite(r.priceUsd));
ok(badPrice.length === 0, 'priceUsd 均为 > 0 的数字', badPrice.map(r => r.id).join(', '));

const lineSet = new Set(LINES);
const badLine = [];
for (const r of R) {
  if (!Array.isArray(r.usedFor)) { badLine.push(r.id + '.usedFor 非数组'); continue; }
  for (const u of r.usedFor) if (!lineSet.has(u)) badLine.push(r.id + ':' + u);
}
ok(badLine.length === 0, 'usedFor 全部存在于 CC.Data.LINE_LIST', badLine.slice(0, 8).join(', '));

// 同厂商货号唯一（非空 cat）
const catKey = new Set();
const dupCat = [];
for (const r of R) {
  if (!r.cat) continue;
  const k = r.vendor + '|' + String(r.cat).toLowerCase().replace(/[\s\-_]/g, '');
  if (catKey.has(k)) dupCat.push(r.vendor + ' ' + r.cat);
  catKey.add(k);
}
ok(dupCat.length === 0, '同厂商内非空货号唯一', dupCat.join(', '));

const blankCat = R.filter(r => !r.cat);
console.log('    空货号（待核实）条目 ' + blankCat.length + ' 条' + (blankCat.length ? '：' + blankCat.map(r => r.id).join(', ') : ''));

/* ══════════════════════════════════════════════════════ */
section('2. 每厂商 / 每分类计数');
const byVendor = {}, byCat = {};
for (const r of R) {
  byVendor[r.vendor] = (byVendor[r.vendor] || 0) + 1;
  byCat[r.category] = (byCat[r.category] || 0) + 1;
}
const vKeys = Object.keys(byVendor).sort((a, b) => byVendor[b] - byVendor[a]);
console.log('    厂商 | 数量');
console.log('    ' + '\u2500'.repeat(28));
for (const v of vKeys) console.log('    ' + v.padEnd(16, ' ') + ' | ' + byVendor[v]);
console.log('    分类 | 数量');
console.log('    ' + '\u2500'.repeat(28));
for (const c of CATS) console.log('    ' + (c.name + ' (' + c.id + ')').padEnd(24, ' ') + ' | ' + (byCat[c.id] || 0));
const usedVendors = vKeys.length;
ok(usedVendors >= 5, '至少覆盖 5 家厂商', 'got ' + usedVendors);
ok(CATS.every(c => byCat[c.id] > 0), '每个分类都至少有一条试剂');

/* ══════════════════════════════════════════════════════ */
section('3. 查找函数安全性');
const fb = D.REAGENT_BY_ID('nope');
ok(fb !== undefined && fb !== null && typeof fb === 'object', 'REAGENT_BY_ID("nope") 返回对象（非 undefined）');
ok(fb && fb.id === 'nope', 'REAGENT_BY_ID 回退对象保留 id', fb && fb.id);
ok(fb && typeof fb.name === 'string' && fb.name.length > 0, 'REAGENT_BY_ID 回退对象有 name');
const fb2 = D.REAGENT_BY_ID(null);
ok(fb2 && typeof fb2 === 'object', 'REAGENT_BY_ID(null) 也返回对象');
const fb3 = D.REAGENT_BY_ID('stemcell-85850');
ok(fb3 && fb3.cat === '85850', 'REAGENT_BY_ID 命中真实记录');

const dmso1 = D.REAGENT_BY_CAT('D2650');
const dmso2 = D.REAGENT_BY_CAT('d 2650');
const dmso3 = D.REAGENT_BY_CAT('d-2650');
ok(dmso1 && dmso1.id === 'sigma-d2650', 'REAGENT_BY_CAT("D2650") 找到 DMSO', dmso1 && dmso1.id);
ok(dmso2 && dmso2.id === dmso1.id, 'REAGENT_BY_CAT("d 2650") 找到同一条 DMSO', dmso2 && dmso2.id);
ok(dmso3 && dmso3.id === dmso1.id, 'REAGENT_BY_CAT("d-2650") 找到同一条 DMSO');
const catFb = D.REAGENT_BY_CAT('zzz-999');
ok(catFb && typeof catFb === 'object', 'REAGENT_BY_CAT 未知货号返回安全对象');

/* ══════════════════════════════════════════════════════ */
section('4. searchReagents 行为');
const first = (arr) => (arr && arr.length) ? arr[0] : null;

// 货号规范化：三种写法命中同一条
const s1 = D.searchReagents('100-0013');
const s2 = D.searchReagents('100 0013');
const s3 = D.searchReagents('1000013');
ok(first(s1) && first(s1).cat === '100-0013', 'searchReagents("100-0013") 命中货号 100-0013', first(s1) && first(s1).id);
ok(first(s2) && first(s1) && first(s2).id === first(s1).id, 'searchReagents("100 0013") 命中同一条');
ok(first(s3) && first(s1) && first(s3).id === first(s1).id, 'searchReagents("1000013") 命中同一条');

// mTeSR1 的真实货号为 85850（STEMCELL 官方目录）
const mtesr = D.searchReagents('85850');
ok(first(mtesr) && first(mtesr).id === 'stemcell-85850', 'searchReagents("85850") 找到 mTeSR1', first(mtesr) && first(mtesr).id);
const mtesr2 = D.searchReagents('858 50');
ok(first(mtesr2) && first(mtesr2).id === 'stemcell-85850', 'searchReagents("858 50") 同样找到 mTeSR1（规范化）');
const byName = D.searchReagents('mTeSR1');
ok(byName.some(r => r.id === 'stemcell-85850'), 'searchReagents("mTeSR1") 按名称找到 mTeSR1');
const byAlias = D.searchReagents('mtesr');
ok(byAlias.length > 0 && byAlias[0].id.indexOf('stemcell-') === 0, 'searchReagents("mtesr") 按别名找到 mTeSR 系列');

// dmem 多个
const dmem = D.searchReagents('dmem');
ok(dmem.length >= 3, 'searchReagents("dmem") 返回多条', 'got ' + dmem.length);
ok(dmem.every(r => (r.name + r.nameEn).toLowerCase().indexOf('dmem') >= 0 || (r.note || '').toLowerCase().indexOf('dmem') >= 0), 'dmem 结果均相关');

// 分类过滤
const serum = D.searchReagents('', { category: 'serum' });
ok(serum.length > 0 && serum.every(r => r.category === 'serum'), 'searchReagents("", {category:"serum"}) 只返回血清', 'got ' + serum.length);
const serumCat = R.filter(r => r.category === 'serum').length;
ok(serum.length === Math.min(serumCat, 40), '血清数量与过滤结果一致', 'got ' + serum.length + ', want ' + Math.min(serumCat, 40));

// 厂商过滤
const sc = D.searchReagents('', { vendor: 'STEMCELL' });
ok(sc.length > 0 && sc.every(r => r.vendor === 'STEMCELL'), 'searchReagents vendor 过滤生效', 'got ' + sc.length);

// limit
const limited = D.searchReagents('', { limit: 5 });
ok(limited.length === 5, 'searchReagents limit 生效', 'got ' + limited.length);
const allDefault = D.searchReagents('');
ok(allDefault.length === 40, '默认 limit 为 40', 'got ' + allDefault.length);

// 排序：货号精确优先
const exact = D.searchReagents('d2650');
ok(first(exact) && first(exact).id === 'sigma-d2650', '货号精确匹配排第一');
const dmemAll = D.searchReagents('dmem', { limit: 200 });
ok(dmemAll.length === R.filter(r => {
  const hay = (r.name + ' ' + r.nameEn + ' ' + (r.aliases || []).join(' ') + ' ' + r.note).toLowerCase();
  return hay.indexOf('dmem') >= 0;
}).length, 'dmem 结果数与人工统计一致');

// 组合过滤 + 搜索
const combo = D.searchReagents('dmem', { vendor: 'Gibco', category: 'basal-medium' });
ok(combo.length > 0 && combo.every(r => r.vendor === 'Gibco' && r.category === 'basal-medium'), 'vendor+category 组合过滤生效', 'got ' + combo.length);

/* ══════════════════════════════════════════════════════ */
section('5. reagentsForLine');
const ipsc = D.reagentsForLine('ipsc');
ok(Array.isArray(ipsc) && ipsc.length > 0, 'reagentsForLine("ipsc") 返回推荐试剂', 'got ' + ipsc.length);
ok(ipsc.every(r => (r.usedFor || []).indexOf('ipsc') >= 0), 'ipsc 推荐项均含 ipsc');
const none = D.reagentsForLine('__nope__');
ok(Array.isArray(none) && none.length === 0, 'reagentsForLine 未知细胞系返回空数组');
const hela = D.reagentsForLine('hela');
ok(hela.length > 0 && hela.some(r => r.category === 'serum'), 'HeLa 推荐里含血清');

/* ══════════════════════════════════════════════════════ */
console.log('\n\u2500\u2500 说明 ' + '\u2500'.repeat(52));
console.log('  \u26a0 任务示例把 100-0013 当作 mTeSR1 的货号，但 STEMCELL 官方目录中');
console.log('    100-0013 = STEMdiff Astrocyte Differentiation Kit；mTeSR1 的真实货号是 85850。');
console.log('    本目录按真实货号录入（mTeSR1=85850，100-0013=STEMdiff 星形胶质细胞诱导试剂盒），');
console.log('    货号规范化测试用 100-0013 / 100 0013 / 1000013 三种写法命中同一条记录来验证。');

/* ══════════════════════════════════════════════════════ */
section('结果');
console.log('  通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail) {
  console.log('  失败项：');
  for (const f of fails) console.log('   - ' + f);
  console.log('\nFAIL');
  process.exit(1);
}
console.log('\nPASS');
process.exit(0);
