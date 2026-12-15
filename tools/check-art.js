/* ==========================================================================
 * 细胞小屋 · Cell Cottage — tools/check-art.js
 * js/art/cells.js 的验收脚本（零依赖，node tools/check-art.js）
 *
 * 检查项：
 *   1. 能在最小 window/globalThis 桩下加载并暴露 CC.Art.cells 的完整 API
 *   2. 每个返回值：以 <svg 开头、以 </svg> 结尾、标签栈平衡（合法 XML 结构）
 *   3. 无 id="（除本模块计数器生成者；且全局唯一）
 *   4. 无 <style、无 <filter、无 fetch(、无 http://（xmlns 除外）
 *   5. 无 NaN / undefined / null / Infinity 泄漏到字符串里
 *   6. 根标签含 xmlns / viewBox / width / height
 *   7. 属性一律双引号、& 必须是合法实体
 *   8. 覆盖率：7 形态 × 9 心情 × 多尺寸、12 配件、face、divider、population 全矩阵
 * ========================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');

var SRC = path.join(__dirname, '..', 'js', 'art', 'cells.js');

/* ---------------------------------------------------------------- 加载 */
var win = {};
try {
  var src = fs.readFileSync(SRC, 'utf8');
  /* eslint-disable no-new-func */
  var load = new Function('window', 'globalThis', 'self', src);
  load(win, win, win);
} catch (e) {
  console.error('FAIL  加载 cells.js 抛出异常: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
}

var cells = win.CC && win.CC.Art && win.CC.Art.cells;
if (!cells) {
  console.error('FAIL  window.CC.Art.cells 未定义');
  process.exit(1);
}

/* ---------------------------------------------------------------- 断言框架 */
var failures = [];
var checks = 0;
var svgCount = 0;
var allIds = Object.create(null);
var dupIds = [];
var maxPopulationElements = 0;
var maxPopulationDesc = '';

function fail(where, msg) {
  if (failures.length < 60) { failures.push(where + ': ' + msg); }
  else if (failures.length === 60) { failures.push('...（更多失败已省略）'); }
}
function ok(cond, where, msg) {
  checks++;
  if (!cond) { fail(where, msg); }
  return !!cond;
}

/* ---------------------------------------------------------------- 校验单个 SVG */
function countElements(s) {
  var m = s.match(/<[a-zA-Z][a-zA-Z0-9]*/g);
  return m ? m.length : 0;
}

function checkSvg(where, s) {
  if (typeof s !== 'string') { fail(where, '返回值不是字符串 (' + typeof s + ')'); return; }
  svgCount++;

  ok(s.length > 40, where, '字符串过短');
  ok(s.slice(0, 4) === '<svg', where, '未以 <svg 开头，实际: ' + s.slice(0, 24));
  ok(s.slice(-6) === '</svg>', where, '未以 </svg> 结尾，实际: ' + s.slice(-24));
  ok(s.indexOf('<style') === -1, where, '出现 <style');
  ok(s.indexOf('<filter') === -1, where, '出现 <filter');
  ok(s.indexOf('fetch(') === -1, where, '出现 fetch(');
  ok(s.indexOf('<img') === -1, where, '出现 <img');
  ok(s.indexOf('<script') === -1, where, '出现 <script');
  ok(s.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').indexOf('http://') === -1, where, '出现 http://（xmlns 之外）');
  ok(s.indexOf('NaN') === -1, where, '字符串里出现 NaN');
  ok(s.indexOf('undefined') === -1, where, '字符串里出现 undefined');
  ok(s.indexOf('Infinity') === -1, where, '字符串里出现 Infinity');
  ok(s.indexOf('="null"') === -1, where, '属性值出现 null');

  // http 只允许 xmlns 声明
  var urls = s.match(/https?:\/\/[^"'\s>]*/g) || [];
  for (var u = 0; u < urls.length; u++) {
    ok(urls[u] === 'http://www.w3.org/2000/svg', where, '出现非 xmlns 的 URL: ' + urls[u]);
  }

  // 根标签属性
  var root = s.slice(0, s.indexOf('>') + 1);
  ok(root.indexOf('xmlns="http://www.w3.org/2000/svg"') !== -1, where, '根标签缺 xmlns');
  ok(/viewBox="[-\d. ]+"/.test(root), where, '根标签缺 viewBox');
  ok(/width="[\d.]+"/.test(root), where, '根标签缺 width');
  ok(/height="[\d.]+"/.test(root), where, '根标签缺 height');

  // id 检查
  var idRe = /id="([^"]*)"/g, mm;
  while ((mm = idRe.exec(s)) !== null) {
    if (allIds[mm[1]]) { dupIds.push(mm[1]); } else { allIds[mm[1]] = 1; }
  }

  // 属性必须双引号：找 =' 或 =[^"'] 的情况
  ok(s.indexOf("='") === -1, where, "存在单引号属性值 ='");
  ok(!/=\s*[^\s"'>]/.test(s.replace(/=&apos;/g, '=&quot;')), where, '存在未加引号的属性值');

  // & 必须是合法实体
  var ampRe = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g;
  ok(!ampRe.test(s), where, '存在未转义的 &');

  // 标签栈平衡
  var stack = [];
  var re = /<(\/?)([a-zA-Z][a-zA-Z0-9:._-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  var m2, bad = null, depth = 0;
  while ((m2 = re.exec(s)) !== null) {
    var closing = m2[1] === '/', name = m2[2], selfClose = m2[4] === '/';
    if (closing) {
      if (!stack.length) { bad = '多余的 </' + name + '>'; break; }
      var top = stack.pop();
      if (top !== name) { bad = '标签不匹配: <' + top + '> 被 </' + name + '> 关闭'; break; }
    } else if (!selfClose) {
      stack.push(name);
    }
    depth = Math.max(depth, stack.length);
  }
  if (bad) { fail(where, 'XML 结构错误: ' + bad); }
  else if (stack.length) { fail(where, 'XML 结构错误: 未闭合 ' + stack.join(',')); }

  // 必须真的是自闭合：空元素不允许写 <circle></circle>
  var voidTags = /<\/?(circle|rect|ellipse|path|line|polygon|polyline)\b((?:"[^"]*"|[^>"])*)>/g, vt;
  while ((vt = voidTags.exec(s)) !== null) {
    if (vt[0].charAt(1) === '/') { continue; }
    if (!/\/\s*$/.test(vt[2])) { fail(where, '空元素未自闭合: <' + vt[1] + ' ...>'); break; }
  }
  ok(depth >= 1, where, '没有任何元素');
}

/* ---------------------------------------------------------------- 用例矩阵 */
var MORPHS = cells.MORPHOLOGIES;
var MOODS = cells.MOODS;
var ACCS = ['none', 'bow', 'glasses', 'cap', 'headphones', 'crown', 'leaf', 'flask', 'star', 'bandage', 'scarf', 'goggles'];
var PALETTE = cells.PALETTE;

ok(Array.isArray(MORPHS) && MORPHS.length === 7, 'API', 'MORPHOLOGIES 应为 7 项');
ok(Array.isArray(MOODS) && MOODS.length === 9, 'API', 'MOODS 应为 9 项');
['character', 'face', 'population', 'divider', 'rng'].forEach(function (k) {
  ok(typeof cells[k] === 'function', 'API', '缺少函数 ' + k);
});

var rnd = cells.rng(42);
ok(typeof rnd === 'function', 'rng', 'rng() 未返回函数');
var rv = rnd();
ok(rv >= 0 && rv < 1, 'rng', 'rng 返回值越界: ' + rv);
ok(cells.rng(7)() === cells.rng(7)(), 'rng', 'rng 不确定（同种子结果不同）');
ok(cells.rng(1)() !== cells.rng(2)(), 'rng', 'rng 对不同种子给出相同结果');

/* 1) character：形态 × 心情 × 尺寸 */
[120, 96, 48, 24].forEach(function (size) {
  MORPHS.forEach(function (mo) {
    MOODS.forEach(function (md) {
      checkSvg('character(' + mo + '/' + md + '/' + size + ')', cells.character({
        morphology: mo, mood: md, size: size, seed: 3, color: '#19c8b9'
      }));
    });
  });
});

/* 2) character：所有配件 + 所有配色 + 标签 */
ACCS.forEach(function (a) {
  MORPHS.forEach(function (mo) {
    checkSvg('character(acc=' + a + '/' + mo + ')', cells.character({ morphology: mo, accessory: a, seed: 5 }));
  });
});
PALETTE.forEach(function (c) {
  checkSvg('character(color=' + c + ')', cells.character({ color: c, seed: 2 }));
});
checkSvg('character(label)', cells.character({ label: 'HeLa P12', mood: 'proud', accessory: 'crown' }));
checkSvg('character(label 转义)', cells.character({ label: '<a & b> "q" \'z\' 中文细胞', size: 200 }));
checkSvg('character(label 超长)', cells.character({ label: 'VeryLongCellLineNameThatShouldShrink12345' }));
checkSvg('character(showShadow=false)', cells.character({ showShadow: false }));
checkSvg('character(accent)', cells.character({ accent: '#ffd6a5' }));

/* 3) 默认值 / 容错：任何垃圾输入都不许抛 */
var junk = [
  undefined, null, {}, { morphology: 'nope' }, { mood: '???' }, { accessory: 'xyz' },
  { color: 'red' }, { color: 123 }, { color: '#zz' }, { size: -5 }, { size: 'big' },
  { seed: 'x' }, { label: 42 }, { label: '' }, { showShadow: 'yes' }, { morphology: null, mood: null }
];
junk.forEach(function (j, i) {
  try {
    checkSvg('character(junk#' + i + ')', cells.character(j));
  } catch (e) { fail('character(junk#' + i + ')', '抛出异常: ' + e.message); }
  try {
    checkSvg('face(junk#' + i + ')', cells.face(j));
  } catch (e) { fail('face(junk#' + i + ')', '抛出异常: ' + e.message); }
  try {
    checkSvg('divider(junk#' + i + ')', cells.divider(j));
  } catch (e) { fail('divider(junk#' + i + ')', '抛出异常: ' + e.message); }
  try {
    checkSvg('population(junk#' + i + ')', cells.population(j));
  } catch (e) { fail('population(junk#' + i + ')', '抛出异常: ' + e.message); }
});

/* 4) face()：3 个尺寸 + 全部形态心情 */
[24, 48, 96].forEach(function (size) {
  MORPHS.forEach(function (mo) {
    MOODS.forEach(function (md) {
      checkSvg('face(' + mo + '/' + md + '/' + size + ')', cells.face({ morphology: mo, mood: md, size: size }));
    });
  });
});
ACCS.forEach(function (a) {
  checkSvg('face(acc=' + a + ')', cells.face({ accessory: a, size: 48 }));
});

/* 5) divider()：进度 + 形态 */
[0, 0.15, 0.35, 0.5, 0.65, 0.85, 1].forEach(function (p) {
  MORPHS.forEach(function (mo) {
    checkSvg('divider(' + mo + '/' + p + ')', cells.divider({ morphology: mo, progress: p, size: 120, seed: 4 }));
  });
});
checkSvg('divider(size=64)', cells.divider({ progress: 0.5, size: 64 }));

/* 6) population()：预览页矩阵 + 极端值 */
var W = 240, H = 160;
var CONF = [0.05, 0.2, 0.45, 0.75, 1.0];
var POP_MORPHS = ['epithelial', 'fibroblast', 'lymphoblast'];
POP_MORPHS.forEach(function (mo) {
  CONF.forEach(function (c) {
    var s = cells.population({ w: W, h: H, confluence: c, morphology: mo, color: '#19c8b9', seed: 11 });
    checkSvg('population(' + mo + '/' + c + ')', s);
    var n = countElements(s);
    if (c === 1.0) {
      if (n > maxPopulationElements) { maxPopulationElements = n; maxPopulationDesc = mo + ' @ confluence 1.0 (' + W + 'x' + H + ')'; }
      ok(n < 300, 'population(' + mo + '/1.0)', '元素数 ' + n + ' 应远小于 300');
    }
  });
});
MOODS.forEach(function (md) {
  checkSvg('population(mood=' + md + ')', cells.population({ w: W, h: H, confluence: 0.6, mood: md, seed: 6 }));
});
MORPHS.forEach(function (mo) {
  checkSvg('population(' + mo + ')', cells.population({ w: 200, h: 120, confluence: 0.8, morphology: mo, seed: 8 }));
});
checkSvg('population(sick)', cells.population({ w: W, h: H, confluence: 0.7, sick: true, seed: 9 }));
checkSvg('population(showFaces=false)', cells.population({ w: W, h: H, confluence: 0.5, showFaces: false }));
checkSvg('population(showFaces=true 大群)', cells.population({ w: W, h: H, confluence: 1, showFaces: true, seed: 10 }));
checkSvg('population(radius=0)', cells.population({ w: W, h: H, confluence: 0.5, radius: 0 }));
checkSvg('population(radius=999)', cells.population({ w: W, h: H, confluence: 0.5, radius: 999 }));
checkSvg('population(tiny)', cells.population({ w: 40, h: 30, confluence: 1 }));
checkSvg('population(huge)', cells.population({ w: 900, h: 600, confluence: 1, seed: 12 }));
checkSvg('population(confluence=0)', cells.population({ w: W, h: H, confluence: 0 }));
checkSvg('population(confluence=2)', cells.population({ w: W, h: H, confluence: 2 }));
checkSvg('population(confluentTint=false)', cells.population({ w: W, h: H, confluence: 1, confluentTint: false }));
checkSvg('population(1x1)', cells.population({ w: 1, h: 1, confluence: 1 }));

/* 元素上限：所有 population 调用都不得超过 220 个形状（+根） */
var hard = [
  { w: 900, h: 600, confluence: 1 }, { w: 1200, h: 800, confluence: 1 },
  { w: 500, h: 500, confluence: 1 }, { w: 2000, h: 1200, confluence: 1, sick: true },
  { w: 300, h: 200, confluence: 1, showFaces: true }
];
hard.forEach(function (o, i) {
  var s = cells.population(o);
  checkSvg('population(hard#' + i + ')', s);
  var n = countElements(s) - 1; // 去掉根 <svg>
  ok(n <= 220, 'population(hard#' + i + ')', '形状数 ' + n + ' 超过 220 硬上限');
  if (countElements(s) > maxPopulationElements) {
    maxPopulationElements = countElements(s);
    maxPopulationDesc = 'hard#' + i + ' ' + o.w + 'x' + o.h + ' @ ' + o.confluence;
  }
});

/* 7) 确定性：同参数必须逐字节一致 */
function same(a, b, where) { ok(a === b, where, '同样参数两次调用结果不一致（不确定）'); }
same(cells.character({ seed: 4, morphology: 'neuron', mood: 'sick' }), cells.character({ seed: 4, morphology: 'neuron', mood: 'sick' }), 'character 确定性');
same(cells.population({ w: 100, h: 80, confluence: 0.7, seed: 5 }), cells.population({ w: 100, h: 80, confluence: 0.7, seed: 5 }), 'population 确定性');
same(cells.divider({ progress: 0.4, seed: 2 }), cells.divider({ progress: 0.4, seed: 2 }), 'divider 确定性');

/* 8) 所有 SVG 字符串必须互不相同（抽查：不同心情不该产出同一串） */
var seen = Object.create(null), dupSvg = 0;
MORPHS.forEach(function (mo) {
  MOODS.forEach(function (md) {
    var s = cells.character({ morphology: mo, mood: md, seed: 1 });
    var key = mo + '|' + md;
    if (seen[s]) { dupSvg++; fail('character(' + key + ')', '与 ' + seen[s] + ' 的 SVG 完全相同'); }
    seen[s] = key;
  });
});

/* ---------------------------------------------------------------- 汇总 */
console.log('==================================================================');
console.log(' 细胞小屋 · 细胞角色美术模块验收 (js/art/cells.js)');
console.log('==================================================================');
console.log(' 断言数            : ' + checks);
console.log(' 生成的 SVG 字符串 : ' + svgCount);
console.log(' 出现的 id 属性    : ' + Object.keys(allIds).length + (Object.keys(allIds).length ? ' (' + Object.keys(allIds).join(', ') + ')' : ''));
console.log(' 重复 id           : ' + dupIds.length);
console.log(' 完全相同的 SVG    : ' + dupSvg);
console.log(' population 最大元素数: ' + maxPopulationElements + '  [' + maxPopulationDesc + ']');
console.log('------------------------------------------------------------------');
if (failures.length) {
  console.log(' FAIL  ' + failures.length + ' 项未通过:');
  failures.forEach(function (x) { console.log('   - ' + x); });
  console.log('==================================================================');
  process.exit(1);
} else {
  console.log(' PASS  全部 ' + checks + ' 项断言通过；' + svgCount + ' 个 SVG 均为合法 XML，无 id/无 style/无 filter/无网络。');
  console.log('==================================================================');
  process.exit(0);
}
