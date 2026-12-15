/* ==========================================================================
 * 细胞小屋 · Cell Cottage — js/art/vessels.js
 * 器皿美术模块：培养瓶 / 培养皿 / 孔板 / 细胞工厂 / 转瓶 的内联 SVG 生成器
 *
 * 硬约束（见 PLAN.md §8.3 与模块契约）：
 *   1. 只返回内联 SVG 字符串，不 fetch、不用 <img>、不依赖任何外部文件
 *   2. 所有 id 由模块级计数器生成（ccv-xxx-N），同页注入上百次也不冲突
 *   3. 不写 <style>，不写 <filter>，全部内联属性
 *   4. 合法 XML：空标签自闭合、& 与引号转义；根 <svg> 带 xmlns/viewBox/width/height
 *   5. 任何输入都不抛异常（未知 typeId 退化为「? 盒子」）
 *
 * 跨模块依赖：CC.Art.cells.population({...}) —— 存在则用于瓶/皿的细胞群，
 * 不存在时本模块自带的点阵散布兜底，因此单独加载也不会崩。
 * ========================================================================== */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  root.CC = root.CC || {};
  var CC = root.CC;
  CC.Art = CC.Art || {};

  /* ---------------------------------------------------------------- 色板 */
  var INK = '#794f27';        // 主描边（暖棕，绝不用纯黑）
  var INK_SOFT = '#a08d76';
  var GLASS = '#fbfaf4';      // 玻璃/塑料本体
  var GLASS_EDGE = '#e4ddc9';
  var CARD = '#f7f3df';       // 卡片奶油
  var MINT = '#19c8b9';       // 主色薄荷
  var WARN = '#f5c31c';
  var DANGER = '#e05a5a';
  var WELL_EMPTY = '#efe9da';
  var WELL_EDGE = '#d5cbb2';
  var SICK = '#8a9a72';       // 污染灰绿
  var SHADOW = '#3d3428';     // 暖色阴影（用 fill-opacity 控制）
  var FONT = 'Nunito, Segoe UI, system-ui, -apple-system, sans-serif';

  /* ---------------------------------------------------------------- 工具 */
  var _uid = 0;
  function nid(prefix) { _uid += 1; return 'ccv-' + prefix + '-' + _uid; }
  function nextId(prefix) { return nid(prefix); }

  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function int(v, d) { var n = parseInt(v, 10); return isFinite(n) ? n : d; }
  function clamp(v, a, b) { v = num(v, a); return v < a ? a : (v > b ? b : v); }
  function r2(v) { return Math.round(num(v, 0) * 100) / 100; }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseHex(c) {
    var s = String(c === null || c === undefined ? '' : c).trim();
    if (s.charAt(0) === '#') s = s.slice(1);
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }
  function hex(r, g, b) {
    var f = function (v) {
      var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length < 2 ? '0' + s : s;
    };
    return '#' + f(r) + f(g) + f(b);
  }
  // 把 a 向 b 混 t（0..1）；非法颜色安全退化
  function mixHex(a, b, t) {
    var A = parseHex(a), B = parseHex(b);
    if (!A) return B ? b : '#cccccc';
    if (!B) return a;
    t = clamp(t, 0, 1);
    return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }

  // mulberry32：稳定的种子随机
  function rng(seed) {
    var a = (int(seed, 1) >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------- 几何/路径工具 */
  function scalePt(p, k, cx, cy) { return [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]; }
  function scalePoly(pts, k, cx, cy) {
    var out = [], i;
    for (i = 0; i < pts.length; i++) out.push(scalePt(pts[i], k, cx, cy));
    return out;
  }
  function bbox(pts) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, i;
    for (i = 0; i < pts.length; i++) {
      x0 = Math.min(x0, pts[i][0]); y0 = Math.min(y0, pts[i][1]);
      x1 = Math.max(x1, pts[i][0]); y1 = Math.max(y1, pts[i][1]);
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  }
  function insetPoly(pts, kx, ky, dx, dy) {
    var b = bbox(pts), out = [], i;
    for (i = 0; i < pts.length; i++) {
      out.push([b.cx + (pts[i][0] - b.cx) * kx + dx, b.cy + (pts[i][1] - b.cy) * ky + dy]);
    }
    return out;
  }
  function lerpPt(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  function polyD(pts) {
    var s = 'M' + r2(pts[0][0]) + ' ' + r2(pts[0][1]), i;
    for (i = 1; i < pts.length; i++) s += 'L' + r2(pts[i][0]) + ' ' + r2(pts[i][1]);
    return s + 'Z';
  }
  // 圆角多边形（每个顶点用二次贝塞尔倒角）
  function roundedPolyD(pts, rad) {
    var n = pts.length, i, starts = [], quads = [];
    rad = num(rad, 6);
    for (i = 0; i < n; i++) {
      var p = pts[(i - 1 + n) % n], v = pts[i], q = pts[(i + 1) % n];
      var d1 = Math.sqrt((p[0] - v[0]) * (p[0] - v[0]) + (p[1] - v[1]) * (p[1] - v[1])) || 1;
      var d2 = Math.sqrt((q[0] - v[0]) * (q[0] - v[0]) + (q[1] - v[1]) * (q[1] - v[1])) || 1;
      var d = Math.min(rad, d1 / 2, d2 / 2);
      starts.push([v[0] + (p[0] - v[0]) / d1 * d, v[1] + (p[1] - v[1]) / d1 * d]);
      quads.push([v, [v[0] + (q[0] - v[0]) / d2 * d, v[1] + (q[1] - v[1]) / d2 * d]]);
    }
    var out = 'M' + r2(starts[0][0]) + ' ' + r2(starts[0][1]);
    for (i = 0; i < n; i++) {
      var s2 = starts[(i + 1) % n], qd = quads[(i + 1) % n];
      out += 'L' + r2(s2[0]) + ' ' + r2(s2[1]);
      out += 'Q' + r2(qd[0][0]) + ' ' + r2(qd[0][1]) + ' ' + r2(qd[1][0]) + ' ' + r2(qd[1][1]);
    }
    return out + 'Z';
  }
  function ellipseD(cx, cy, rx, ry) {
    cx = r2(cx); cy = r2(cy); rx = r2(Math.max(0.1, rx)); ry = r2(Math.max(0.1, ry));
    return 'M' + (cx - rx) + ' ' + cy +
      'a' + rx + ' ' + ry + ' 0 1 0 ' + (rx * 2) + ' 0' +
      'a' + rx + ' ' + ry + ' 0 1 0 ' + (-rx * 2) + ' 0Z';
  }
  function rectPathD(x, y, w, h, rx) {
    x = r2(x); y = r2(y); w = r2(w); h = r2(h); rx = r2(Math.min(num(rx, 0), w / 2, h / 2));
    if (rx <= 0) return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z';
    return 'M' + (x + rx) + ' ' + y +
      'h' + r2(w - rx * 2) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + rx + ' ' + rx +
      'v' + r2(h - rx * 2) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + (-rx) + ' ' + rx +
      'h' + r2(-(w - rx * 2)) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + (-rx) + ' ' + (-rx) +
      'v' + r2(-(h - rx * 2)) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + rx + ' ' + (-rx) + 'Z';
  }
  // 一串小圆合成单条 path（图标纹理用，1 个元素画上百个点）
  function dotsPathD(list, r) {
    var d = '', rr = r2(Math.max(0.05, r)), dd = r2(rr * 2);
    for (var i = 0; i < list.length; i++) {
      d += 'M' + r2(list[i][0]) + ' ' + r2(list[i][1] - rr) + 'a' + rr + ' ' + rr + ' 0 1 0 0 ' + dd +
        'a' + rr + ' ' + rr + ' 0 1 0 0 ' + (-dd);
    }
    return d;
  }

  /* ------------------------------------------------------- 器皿几何数据表
   * 数值来源：docs/domain-spec.md §1（器皿几何）。
   * 若 CC.Data.VESSELS 在调用时可用，则用它的数值覆盖（见 extGeom）。 */
  var GEO = {
    'flask-t25': { kind: 'flask', name: 'T-25 培养瓶', area: 25, vol: 5, cells: 2.5e6, s: 0.68 },
    'flask-t75': { kind: 'flask', name: 'T-75 培养瓶', area: 75, vol: 12, cells: 7.5e6, s: 0.89 },
    'flask-t175': { kind: 'flask', name: 'T-175 培养瓶', area: 175, vol: 30, cells: 1.75e7, s: 1.15 },
    'flask-t225': { kind: 'flask', name: 'T-225 培养瓶', area: 225, vol: 60, cells: 2.25e7, s: 1.25 },

    'dish-35': { kind: 'dish', name: '35 mm 培养皿', area: 9, vol: 2.5, cells: 0.9e6, s: 0.68 },
    'dish-60': { kind: 'dish', name: '60 mm 培养皿', area: 21, vol: 5, cells: 2.1e6, s: 0.80 },
    'dish-100': { kind: 'dish', name: '100 mm 培养皿', area: 55, vol: 12, cells: 5.5e6, s: 1.00 },
    'dish-150': { kind: 'dish', name: '150 mm 培养皿', area: 150, vol: 28, cells: 1.5e7, s: 1.25 },

    'plate-6': { kind: 'plate', name: '6 孔板', wells: 6, rows: 2, cols: 3, areaWell: 9.6, volWell: 2.5 },
    'plate-12': { kind: 'plate', name: '12 孔板', wells: 12, rows: 3, cols: 4, areaWell: 3.8, volWell: 1.5 },
    'plate-24': { kind: 'plate', name: '24 孔板', wells: 24, rows: 4, cols: 6, areaWell: 1.9, volWell: 0.8 },
    'plate-48': { kind: 'plate', name: '48 孔板', wells: 48, rows: 6, cols: 8, areaWell: 1.1, volWell: 0.35 },
    'plate-96': { kind: 'plate', name: '96 孔板', wells: 96, rows: 8, cols: 12, areaWell: 0.32, volWell: 0.15 },
    'plate-384': { kind: 'plate', name: '384 孔板', wells: 384, rows: 16, cols: 24, areaWell: 0.084, volWell: 0.04 },

    'stack-1': { kind: 'stack', name: '细胞工厂 1 层', layers: 1, area: 636, vol: 200, cells: 6.4e7 },
    'stack-2': { kind: 'stack', name: '细胞工厂 2 层', layers: 2, area: 1272, vol: 400, cells: 1.3e8 },
    'stack-4': { kind: 'stack', name: '细胞工厂 4 层', layers: 4, area: 2544, vol: 800, cells: 2.5e8 },
    'stack-10': { kind: 'stack', name: '细胞工厂 10 层', layers: 10, area: 6360, vol: 2000, cells: 6.4e8 },

    'spinner-125': { kind: 'spinner', name: '转瓶 125 mL', nominal: 125, vol: 75, area: null, cells: 1e8, s: 0.80 },
    'spinner-250': { kind: 'spinner', name: '转瓶 250 mL', nominal: 250, vol: 125, area: null, cells: 2e8, s: 0.92 },
    'spinner-500': { kind: 'spinner', name: '转瓶 500 mL', nominal: 500, vol: 275, area: null, cells: 4.5e8, s: 1.06 }
  };

  var PLATE_DIMS = { 6: [2, 3], 12: [3, 4], 24: [4, 6], 48: [6, 8], 96: [8, 12], 384: [16, 24] };

  var TYPE_IDS = (function () {
    var out = [], k;
    for (k in GEO) if (Object.prototype.hasOwnProperty.call(GEO, k)) out.push(k);
    return out;
  })();

  function shallow(o) {
    var out = {}, k;
    for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
    return out;
  }

  // 宽容读取 CC.Data.VESSELS（结构未知：数组或字典都吃，只取数值字段，出错静默）
  // 注意：孔板的 areaCm2 是「每孔」面积、volumeMl 是整板体积；培养瓶/皿的
  // wellCount 恒为 1（不代表孔板），所以按 kind 分别取字段。
  function extGeom(typeId) {
    try {
      var d = CC.Data && CC.Data.VESSELS;
      if (!d || !typeId) return null;
      var rec = null, i;
      if (Object.prototype.toString.call(d) === '[object Array]') {
        for (i = 0; i < d.length; i++) {
          var it = d[i];
          if (it && (it.id === typeId || it.typeId === typeId || it.key === typeId)) { rec = it; break; }
        }
      } else if (typeof d === 'object') {
        rec = d[typeId] || null;
      }
      if (!rec || typeof rec !== 'object') return null;
      var pick = function () {
        for (var a = 0; a < arguments.length; a++) {
          var v = rec[arguments[a]];
          if (typeof v === 'number' && isFinite(v) && v > 0) return v;
        }
        return null;
      };
      var out = {};
      var kind = (typeof rec.kind === 'string') ? rec.kind : '';
      var area = pick('areaCm2', 'area', 'surfaceAreaCm2', 'surfaceArea', 'area_cm2');
      var vol = pick('volumeMl', 'volume', 'workingVolumeMl', 'recommendedVolumeMl', 'volMl');
      var total = pick('totalAreaCm2', 'totalArea');
      var volWell = pick('volumePerWellMl', 'volumePerWell');
      var wc = pick('wellCount', 'wells', 'nWells');
      var layers = pick('layers', 'layerCount', 'nLayers', 'chambers');
      var nominal = pick('nominalMl', 'nominal', 'sizeMl');
      if (kind === 'plate') {
        if (wc) out.wells = Math.round(wc);
        if (area) out.areaWell = area;
        if (volWell) out.volWell = volWell;
        if (total) out.area = total;
        if (vol) out.vol = vol;
      } else {
        if (wc && wc > 1) out.wells = Math.round(wc);
        if (area) out.area = area;
        if (vol) out.vol = vol;
        var cells = pick('cellsAtConfluence');
        if (cells) out.cells = cells;
      }
      if (layers) out.layers = Math.round(layers);
      if (nominal) out.nominal = Math.round(nominal);
      if (typeof rec.name === 'string' && rec.name) out.name = rec.name;
      return out;
    } catch (e) { return null; }
  }

  // 统一的几何查询：永不返回 null，未知 id 退化为 unknown 盒子
  function geom(typeId) {
    var id = (typeof typeId === 'string' && typeId) ? typeId : '';
    var base = GEO[id];
    var g;
    if (base) {
      g = shallow(base);
      g.id = id;
      g.known = true;
    } else {
      g = { id: id || 'unknown', kind: 'unknown', name: id ? String(id) : '未知器皿', s: 1, known: false };
    }
    var ext = extGeom(id);
    if (ext) {
      var k;
      for (k in ext) if (Object.prototype.hasOwnProperty.call(ext, k)) g[k] = ext[k];
    }
    if (g.kind === 'plate') {
      if (!g.wells && g.rows && g.cols) g.wells = g.rows * g.cols;
      var d = PLATE_DIMS[g.wells];
      if (d) { g.rows = d[0]; g.cols = d[1]; }
      if (!g.rows || !g.cols) { g.rows = 8; g.cols = 12; g.wells = 96; }
      g.wells = g.rows * g.cols;
      if (!g.areaWell) g.areaWell = 0.32;
      if (!g.volWell) g.volWell = 0.15;
      g.area = (ext && ext.area) ? ext.area : Math.round(g.wells * g.areaWell * 100) / 100;
      g.vol = (ext && ext.vol) ? ext.vol : Math.round(g.wells * g.volWell * 100) / 100;
    }
    if (g.kind === 'stack' && !g.layers) g.layers = 1;
    if (g.kind === 'spinner' && !g.s) g.s = 1;
    if (g.kind !== 'spinner' && !g.s) g.s = 1;
    return g;
  }

  /* ------------------------------------------------------------ 孔板行列 */
  function colLetters(n) {
    var out = [], i;
    for (i = 0; i < n; i++) {
      var v = i, s = '';
      do { s = String.fromCharCode(65 + (v % 26)) + s; v = Math.floor(v / 26) - 1; } while (v >= 0);
      out.push(s);
    }
    return out;
  }
  function plateGeom(format) {
    var g = geom(format);
    if (g.kind !== 'plate') g = geom('plate-96'); // 非孔板格式 → 退化到 96 孔
    return g;
  }

  /* -------------------------------------------------------- 共享部件计算 */
  // 培养瓶：略微透视的圆角梯形瓶身 + 左上斜颈 + 螺旋盖
  function flaskParts(s) {
    var k = clamp(num(s, 1) / 1.25, 0.45, 1);
    var cx = 104, cy = 94;
    var body = scalePoly([[44, 52], [184, 42], [178, 136], [32, 144]], k, cx, cy);
    var nb = scalePt([74, 50], k, cx, cy);
    var dir = [-0.82, -0.572];
    var L = 32 * k;
    var nt = [nb[0] + dir[0] * L, nb[1] + dir[1] * L];
    var ang = Math.atan2(dir[1], dir[0]) * 180 / Math.PI;
    var capC = [nt[0] + dir[0] * 9.5 * k, nt[1] + dir[1] * 9.5 * k];
    var surface = insetPoly(body, 0.90, 0.82, 0, 3 * k);
    return {
      k: k, body: body, surface: surface, neck: [nb, nt], dir: dir,
      cap: { cx: capC[0], cy: capC[1], ang: ang, w: 20 * k, h: 25 * k },
      neckW: 20 * k
    };
  }

  function dishParts(s) {
    var k = clamp(num(s, 1) / 1.25, 0.42, 1);
    var rx = 76 * k, ry = 56 * k;
    return { k: k, cx: 100, cy: 82, rx: rx, ry: ry, innerRx: rx - 5.5 * k, innerRy: ry - 4.5 * k, surfRx: rx - 13 * k, surfRy: ry - 10.5 * k };
  }

  // 孔板：外框 + 内圈 + 盖缝 + 井阵
  function plateLayout(g, frame, field) {
    var cw = field[2] / g.cols, ch = field[3] / g.rows;
    var r = Math.min(cw, ch) * 0.40;
    var wells = [], ri, ci;
    for (ri = 0; ri < g.rows; ri++) {
      for (ci = 0; ci < g.cols; ci++) {
        wells.push({ id: colLetters(g.rows)[ri] + (ci + 1), row: ri, col: ci, cx: field[0] + cw * (ci + 0.5), cy: field[1] + ch * (ri + 0.5), r: r });
      }
    }
    return { frame: frame, field: field, cw: cw, ch: ch, r: r, wells: wells, cols: colLetters(g.rows) };
  }

  function stackParts(g) {
    var n = clamp(int(g.layers, 1), 1, 10);
    var body = [48, 30, 116, 112];       // x,y,w,h
    var cav = [56, 38, 100, 96];
    var gap = cav[3] / n;
    var th = Math.max(4.5, Math.min(gap * (n <= 4 ? 0.60 : 0.56), 58));
    var slabs = [], i;
    for (i = 0; i < n; i++) {
      var y = cav[1] + gap * (i + 0.5);
      slabs.push({ y: y, th: th });
    }
    return { n: n, body: body, cav: cav, gap: gap, th: th, slabs: slabs };
  }

  function spinnerParts(g) {
    var k = clamp(num(g.s, 1), 0.7, 1.2);
    var cx = 100;
    var bw = 84 * k, bh = 174 * k;
    var x = cx - bw / 2, y = 232 * k - bh;
    var top = y;
    var capW = 44 * k, capH = 18 * k;
    return {
      k: k, cx: cx, x: x, y: top, w: bw, h: bh, top: top,
      bot: top + bh, inner: [x + 7 * k, top + 10 * k, bw - 14 * k, bh - 20 * k],
      cap: [cx - capW / 2, top - capH - 12 * k, capW, capH],
      base: [cx - 50 * k, 232 * k, 100 * k, 18 * k],
      arm: [[x + 12 * k, top + 22 * k], [x - 22 * k, top + 34 * k], [x - 22 * k, top - 4 * k]],
      liquidTop: top + 46 * k
    };
  }

  /* ------------------------------------------------- 细胞群：population 桥接 */
  function sanitizeFragment(s) {
    if (typeof s !== 'string' || !s) return '';
    if (/<\s*script/i.test(s) || /javascript:/i.test(s) || /<\s*foreignObject/i.test(s)) return '';
    return s;
  }
  // 把外部片段里的 id / url(#..) 统一加前缀，保证全局唯一（跨模块 id 冲突免疫）
  function namespaceIds(s, pfx) {
    return String(s)
      .replace(/\sid\s*=\s*"([^"]*)"/g, ' id="' + pfx + '$1"')
      .replace(/url\(#([^)"']*)\)/g, 'url(#' + pfx + '$1)')
      .replace(/(xlink:href|href)\s*=\s*"#([^"]*)"/g, '$1="#' + pfx + '$2"');
  }
  // 嵌套 <svg> 必须带确定的尺寸，否则内层会撑满整个 viewport
  function fixNestedSvg(s, w, h) {
    var m = /^<svg\b([^>]*)>/.exec(s);
    if (!m) return { svg: false, out: s };
    var head = m[1]
      .replace(/\swidth\s*=\s*"[^"]*"/g, '')
      .replace(/\sheight\s*=\s*"[^"]*"/g, '');
    var add = ' width="' + r2(w) + '" height="' + r2(h) + '"';
    if (!/\bviewBox\s*=/i.test(head)) add += ' viewBox="0 0 ' + r2(w) + ' ' + r2(h) + '"';
    return { svg: true, out: '<svg' + add + head + '>' + s.slice(m[0].length) };
  }

  function popRadius(w, h, conf) {
    var target = 9 + 76 * clamp(conf, 0, 1);
    var a = Math.max(1, w * h);
    return clamp(Math.sqrt(a * 0.82 / (Math.PI * target)), 2.2, 11);
  }

  // 兜底点阵：抖动网格散布，避免细胞重叠，像一层铺满的单层细胞
  function scatterFallback(c, area, r) {
    var conf = clamp(c.conf, 0, 1);
    var R = rng(int(c.seed, 1) + 1013);
    var want = Math.max(1, Math.round(8 + 74 * conf));
    var sp = Math.sqrt(Math.max(1, area.w * area.h) / want);
    var cols = Math.max(1, Math.floor(area.w / sp));
    var rows = Math.max(1, Math.floor(area.h / sp));
    var slots = Math.max(1, cols * rows);
    var take = Math.min(want, slots);
    var idx = [], i, j, t;
    for (i = 0; i < slots; i++) idx.push(i);
    for (i = slots - 1; i > 0; i--) { j = Math.floor(R() * (i + 1)); t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    var ox = area.x + (area.w - cols * sp) / 2 + sp / 2;
    var oy = area.y + (area.h - rows * sp) / 2 + sp / 2;
    var rr = Math.min(r, sp * 0.47);

    var col = c.color, acc = c.accent;
    if (c.mood === 'sick') col = mixHex(col, SICK, 0.35);
    else if (c.mood === 'hungry' || c.mood === 'starved') col = mixHex(col, '#c9a86a', 0.22);
    else if (c.mood === 'stressed' || c.mood === 'crowded' || c.mood === 'tired') col = mixHex(col, '#b08a6a', 0.18);

    var fibro = /fibro|spindle/.test(String(c.morphology));
    var colony = /colon|clone|ipsc|stem/.test(String(c.morphology));
    var out = [];
    for (i = 0; i < take; i++) {
      var s = idx[i];
      var px = ox + (s % cols) * sp + (R() - 0.5) * sp * 0.42;
      var py = oy + Math.floor(s / cols) * sp + (R() - 0.5) * sp * 0.42;
      var op = r2(0.9 + R() * 0.1);
      if (fibro) {
        var ang = r2(R() * 180 - 90);
        out.push('<ellipse cx="' + r2(px) + '" cy="' + r2(py) + '" rx="' + r2(rr * 1.5) + '" ry="' + r2(rr * 0.76) +
          '" transform="rotate(' + ang + ' ' + r2(px) + ' ' + r2(py) + ')" fill="' + col + '" fill-opacity="' + op + '"/>');
        out.push('<circle cx="' + r2(px) + '" cy="' + r2(py) + '" r="' + r2(rr * 0.30) + '" fill="' + acc + '" fill-opacity="0.55"/>');
      } else if (colony) {
        out.push('<circle cx="' + r2(px) + '" cy="' + r2(py) + '" r="' + r2(rr * 1.05) + '" fill="' + col + '" fill-opacity="' + op + '"/>');
        out.push('<circle cx="' + r2(px + rr * 0.85) + '" cy="' + r2(py - rr * 0.5) + '" r="' + r2(rr * 0.8) + '" fill="' + col + '" fill-opacity="' + r2(op * 0.9) + '"/>');
        out.push('<circle cx="' + r2(px - rr * 0.7) + '" cy="' + r2(py + rr * 0.7) + '" r="' + r2(rr * 0.72) + '" fill="' + mixHex(col, acc, 0.35) + '" fill-opacity="' + r2(op * 0.85) + '"/>');
      } else {
        out.push('<circle cx="' + r2(px) + '" cy="' + r2(py) + '" r="' + r2(rr) + '" fill="' + col + '" fill-opacity="' + op + '"/>');
        out.push('<circle cx="' + r2(px - rr * 0.18) + '" cy="' + r2(py - rr * 0.2) + '" r="' + r2(rr * 0.42) + '" fill="' + acc + '" fill-opacity="0.6"/>');
      }
    }
    return '<g>' + out.join('') + '</g>';
  }

  // 细胞群（优先 CC.Art.cells.population，缺失时用兜底点阵），整体裁在 clipPath 内
  function crowd(c, area, clipId) {
    var r = popRadius(area.w, area.h, c.conf);
    var inner = '';
    var pop = (CC.Art && CC.Art.cells && typeof CC.Art.cells.population === 'function') ? CC.Art.cells.population : null;
    if (pop) {
      try {
        inner = pop({
          w: area.w, h: area.h,
          confluence: clamp(c.conf, 0, 1),
          color: c.color, accent: c.accent,
          morphology: c.morphology, mood: c.mood,
          seed: int(c.seed, 1), radius: r,
          showFaces: clamp(c.conf, 0, 1) <= 0.4,
          sick: !!c.sick
        });
      } catch (e) { inner = ''; }
      inner = sanitizeFragment(inner);
      if (inner) {
        inner = namespaceIds(inner, nextId('ns') + '-');
        var fixed = fixNestedSvg(inner, area.w, area.h);
        inner = fixed.svg
          ? '<g transform="translate(' + r2(area.x) + ' ' + r2(area.y) + ')">' + fixed.out + '</g>'
          : '<g transform="translate(' + r2(area.x) + ' ' + r2(area.y) + ')">' + fixed.out + '</g>';
      }
    }
    if (!inner) inner = scatterFallback(c, area, r);
    var extra = c.sick ? sickSpecks(c, area) : '';
    return '<g clip-path="url(#' + clipId + ')">' + inner + extra + '</g>';
  }

  function bugMark(cx, cy, s) {
    var leg = mixHex(SICK, '#4d5a3c', 0.4);
    return '<g stroke="' + leg + '" stroke-width="' + r2(0.9 * s) + '" stroke-linecap="round" fill="none">' +
      '<path d="M' + r2(cx - 1.7 * s) + ' ' + r2(cy - 1.5 * s) + 'L' + r2(cx + 1.7 * s) + ' ' + r2(cy + 1.5 * s) + '"/>' +
      '<path d="M' + r2(cx + 1.7 * s) + ' ' + r2(cy - 1.5 * s) + 'L' + r2(cx - 1.7 * s) + ' ' + r2(cy + 1.5 * s) + '"/>' +
      '</g>' +
      '<circle cx="' + r2(cx) + '" cy="' + r2(cy) + '" r="' + r2(1.6 * s) + '" fill="' + mixHex(SICK, '#3f4a30', 0.5) + '" fill-opacity="0.9"/>';
  }

  // 污染：灰绿斑点 + 两只小虫
  function sickSpecks(c, area) {
    var R = rng(int(c.seed, 1) + 7717);
    var out = ['<g fill="' + SICK + '" fill-opacity="0.78">'];
    var i;
    for (i = 0; i < 9; i++) {
      out.push('<circle cx="' + r2(area.x + 4 + R() * Math.max(1, area.w - 8)) + '" cy="' + r2(area.y + 4 + R() * Math.max(1, area.h - 8)) +
        '" r="' + r2(1.5 + R() * 1.9) + '"/>');
    }
    out.push('</g>');
    for (i = 0; i < 2; i++) {
      out.push(bugMark(area.x + 10 + R() * Math.max(1, area.w - 20), area.y + 10 + R() * Math.max(1, area.h - 20), 1.15));
    }
    return out.join('');
  }

  /* ------------------------------------------------------------ 装饰部件 */
  function shadowEllipse(cx, cy, rx, ry, op) {
    return '<ellipse cx="' + r2(cx) + '" cy="' + r2(cy) + '" rx="' + r2(rx) + '" ry="' + r2(ry) +
      '" fill="' + SHADOW + '" fill-opacity="' + r2(num(op, 0.09)) + '"/>';
  }
  function glowRing(vbw, vbh) {
    var m = 5;
    return '<rect x="' + m + '" y="' + m + '" width="' + r2(vbw - m * 2) + '" height="' + r2(vbh - m * 2) + '" rx="22" fill="' + WARN + '" fill-opacity="0.10" stroke="' + WARN + '" stroke-width="9" stroke-opacity="0.20"/>' +
      '<rect x="' + m + '" y="' + m + '" width="' + r2(vbw - m * 2) + '" height="' + r2(vbh - m * 2) + '" rx="22" fill="none" stroke="' + WARN + '" stroke-width="3.5" stroke-opacity="0.9"/>';
  }
  function labelPill(text, y) {
    var t = String(text === null || text === undefined ? '' : text);
    if (!t) return '';
    var fs = 9.5;
    var pw = Math.min(188, Math.max(34, t.length * fs * 0.58 + 16));
    var x = 100 - pw / 2;
    return '<rect x="' + r2(x) + '" y="' + r2(y) + '" width="' + r2(pw) + '" height="14" rx="7" fill="' + CARD +
      '" stroke="' + WELL_EDGE + '" stroke-width="1.5"/>' +
      '<text x="100" y="' + r2(y + 10.3) + '" text-anchor="middle" font-family="' + FONT + '" font-size="' + fs +
      '" font-weight="700" fill="' + INK + '">' + esc(t) + '</text>';
  }
  function textEl(x, y, str, size, color, anchor, weight) {
    return '<text x="' + r2(x) + '" y="' + r2(y) + '" text-anchor="' + (anchor || 'middle') +
      '" font-family="' + FONT + '" font-size="' + r2(size) + '" font-weight="' + (weight || '700') +
      '" fill="' + color + '">' + esc(str) + '</text>';
  }

  /* ------------------------------------------------------------- 各器皿画法
   * draw(c) 返回设计坐标系内的元素串；c.defs 收集 clipPath。 */
  var KIND = {};

  KIND.flask = {
    aspect: [5, 4], vb: [200, 160], labelY: 142,
    draw: function (c) {
      var P = flaskParts(c.g.s);
      var out = [];
      // 影子 + 玻璃高光
      out.push(shadowEllipse(102, 146, 74, 8, 0.08));
      // 颈部（先画，被瓶身压住接口）
      out.push('<path d="M' + r2(P.neck[0][0]) + ' ' + r2(P.neck[0][1]) + 'L' + r2(P.neck[1][0]) + ' ' + r2(P.neck[1][1]) +
        '" stroke="' + INK + '" stroke-width="' + r2(P.neckW) + '" stroke-linecap="round" fill="none"/>');
      out.push('<path d="M' + r2(P.neck[0][0]) + ' ' + r2(P.neck[0][1]) + 'L' + r2(P.neck[1][0]) + ' ' + r2(P.neck[1][1]) +
        '" stroke="' + GLASS + '" stroke-width="' + r2(P.neckW - 4.6) + '" stroke-linecap="round" fill="none"/>');
      // 瓶身
      out.push('<path d="' + roundedPolyD(P.body, 13) + '" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>');
      // 生长面
      var surfD = roundedPolyD(P.surface, 10);
      out.push('<path d="' + surfD + '" fill="#f7f4e9" stroke="' + GLASS_EDGE + '" stroke-width="1.5"/>');
      if (c.showCells) {
        var clipId = nid('clip');
        c.defs.push('<clipPath id="' + clipId + '"><path d="' + surfD + '"/></clipPath>');
        var tint = 0.20 + 0.14 * clamp(c.conf, 0, 1);
        out.push('<path d="' + surfD + '" fill="' + c.medium + '" fill-opacity="' + r2(tint) + '"/>');
        // 细胞
        var sb = bbox(P.surface);
        out.push(crowd(c, { x: sb.x0 + 2, y: sb.y0 + 2, w: Math.max(2, sb.w - 4), h: Math.max(2, sb.h - 4) }, clipId));
        // 培养基液层（下 55%）
        var TL = P.surface[0], TR = P.surface[1], BR = P.surface[2], BL = P.surface[3];
        var liq = [lerpPt(TL, BL, 0.44), lerpPt(TR, BR, 0.40), BR, BL];
        var liqCol = c.sick ? mixHex(c.medium, SICK, 0.18) : c.medium;
        out.push('<path d="' + roundedPolyD(liq, 12) + '" fill="' + liqCol + '" fill-opacity="0.34"/>');
        out.push('<path d="M' + r2(liq[0][0]) + ' ' + r2(liq[0][1]) + 'Q' + r2((liq[0][0] + liq[1][0]) / 2) + ' ' + r2(liq[0][1] - 4) +
          ' ' + r2(liq[1][0]) + ' ' + r2(liq[1][1]) + '" fill="none" stroke="#ffffff" stroke-opacity="0.42" stroke-width="2.4" stroke-linecap="round"/>');
      }
      // 玻璃反光条
      var b0 = P.body[0], b1 = P.body[1];
      out.push('<path d="' + roundedPolyD([
        [b0[0] + 9, b0[1] + 7], [b1[0] - 34, b1[1] + 6], [b1[0] - 46, b1[1] + 14], [b0[0] + 9, b0[1] + 16]
      ], 4) + '" fill="#ffffff" fill-opacity="0.5"/>');
      // 螺旋盖
      var cap = P.cap;
      out.push('<rect x="' + r2(cap.cx - cap.w / 2) + '" y="' + r2(cap.cy - cap.h / 2) + '" width="' + r2(cap.w) + '" height="' + r2(cap.h) +
        '" rx="5" transform="rotate(' + r2(cap.ang) + ' ' + r2(cap.cx) + ' ' + r2(cap.cy) + ')" fill="' + c.cap + '" stroke="' + INK + '" stroke-width="2.4"/>');
      var px = -P.dir[1], py = P.dir[0];
      var hl = cap.h / 2 - 3;
      out.push('<path d="M' + r2(cap.cx - px * hl) + ' ' + r2(cap.cy - py * hl) + 'L' + r2(cap.cx + px * hl) + ' ' + r2(cap.cy + py * hl) +
        '" stroke="' + INK + '" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>');
      return out.join('');
    }
  };

  KIND.dish = {
    aspect: [5, 4], vb: [200, 160], labelY: 143,
    draw: function (c) {
      var P = dishParts(c.g.s);
      var out = [];
      out.push(shadowEllipse(P.cx, P.cy + P.ry + 8, P.rx * 0.9, 8, 0.08));
      // 皿底 + 外沿
      out.push('<ellipse cx="' + P.cx + '" cy="' + P.cy + '" rx="' + r2(P.rx) + '" ry="' + r2(P.ry) + '" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
      // 凸起的内沿
      out.push('<ellipse cx="' + P.cx + '" cy="' + r2(P.cy - 1) + '" rx="' + r2(P.innerRx) + '" ry="' + r2(P.innerRy) + '" fill="#f4f1e6" stroke="' + GLASS_EDGE + '" stroke-width="1.6"/>');
      // 生长面
      var surfD = ellipseD(P.cx, P.cy, P.surfRx, P.surfRy);
      out.push('<path d="' + surfD + '" fill="#f9f7ee" stroke="' + GLASS_EDGE + '" stroke-width="1.4"/>');
      var med = c.sick ? mixHex(c.medium, SICK, 0.18) : c.medium;
      if (c.showCells) {
        var clipId = nid('clip');
        c.defs.push('<clipPath id="' + clipId + '"><path d="' + surfD + '"/></clipPath>');
        var tint = 0.20 + 0.14 * clamp(c.conf, 0, 1);
        out.push('<path d="' + surfD + '" fill="' + med + '" fill-opacity="' + r2(tint) + '"/>');
        out.push(crowd(c, { x: P.cx - P.surfRx, y: P.cy - P.surfRy, w: P.surfRx * 2, h: P.surfRy * 2 }, clipId));
        // 液面高光（液体贴在皿底，画一条弧形反光）
        out.push('<path d="M' + r2(P.cx - P.surfRx * 0.78) + ' ' + r2(P.cy + P.surfRy * 0.55) + 'Q' + P.cx + ' ' + r2(P.cy + P.surfRy * 0.95) + ' ' + r2(P.cx + P.surfRx * 0.78) + ' ' + r2(P.cy + P.surfRy * 0.55) +
          '" fill="none" stroke="' + med + '" stroke-opacity="0.4" stroke-width="6" stroke-linecap="round"/>');
      }
      // 皿沿高光
      out.push('<path d="M' + r2(P.cx - P.rx * 0.72) + ' ' + r2(P.cy - P.ry * 0.66) + 'A' + r2(P.rx) + ' ' + r2(P.ry) + ' 0 0 1 ' + r2(P.cx + P.rx * 0.42) + ' ' + r2(P.cy - P.ry * 0.88) +
        '" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round"/>');
      return out.join('');
    }
  };

  KIND.plate = {
    aspect: [10, 7], vb: [200, 140], labelY: 124,
    draw: function (c) {
      var g = c.g;
      var frame = [12, 8, 176, 117];
      var field = [25.6, 17.4, 148.7, 98.3];
      var L = plateLayout(g, frame, field);
      var out = [];
      out.push(shadowEllipse(100, 129, 82, 7, 0.07));
      // 盖 + 框 + 内沿
      out.push('<rect x="' + frame[0] + '" y="' + frame[1] + '" width="' + frame[2] + '" height="' + frame[3] + '" rx="14" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
      out.push('<rect x="' + (frame[0] + 5) + '" y="' + (frame[1] + 5) + '" width="' + (frame[2] - 10) + '" height="' + (frame[3] - 10) + '" rx="10" fill="#f9f6ec" stroke="' + GLASS_EDGE + '" stroke-width="1.6"/>');
      out.push('<rect x="' + (frame[0] + 11) + '" y="' + (frame[1] + 11) + '" width="' + (frame[2] - 22) + '" height="' + (frame[3] - 22) + '" rx="8" fill="none" stroke="' + GLASS_EDGE + '" stroke-width="1.2"/>');
      // 井
      var R = rng(int(c.seed, 1) + 313);
      var medTint = mixHex(c.medium, '#ffffff', 0.62);
      var conf = clamp(c.conf, 0, 1);
      var n = L.wells.length;
      var i;
      for (i = 0; i < n; i++) {
        var wl = L.wells[i];
        if (!c.showCells) {  // 空板：只留干净的孔底
          out.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r) + '" fill="#f2ede0" stroke="' + WELL_EDGE + '" stroke-width="0.9"/>');
          continue;
        }
        var cf = clamp(conf * (0.86 + R() * 0.28), 0, 1);
        var fill = mixHex(medTint, c.color, 0.10 + 0.80 * cf);
        var rim = mixHex(c.color, INK, 0.5);
        if (n > 96) {
          out.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r) + '" fill="' + fill + '" stroke="' + rim + '" stroke-width="0.5"/>');
        } else {
          out.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r) + '" fill="#f2ede0" stroke="' + WELL_EDGE + '" stroke-width="0.8"/>');
          out.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r * 0.78) + '" fill="' + fill + '" stroke="' + rim + '" stroke-width="0.7"/>');
          if (n <= 24) {
            out.push('<circle cx="' + r2(wl.cx + wl.r * 0.26) + '" cy="' + r2(wl.cy - wl.r * 0.2) + '" r="' + r2(Math.max(0.8, wl.r * 0.16)) + '" fill="' + mixHex(c.color, '#ffffff', 0.5) + '" fill-opacity="0.75"/>');
            out.push('<circle cx="' + r2(wl.cx - wl.r * 0.3) + '" cy="' + r2(wl.cy + wl.r * 0.28) + '" r="' + r2(Math.max(0.7, wl.r * 0.13)) + '" fill="' + mixHex(c.color, '#ffffff', 0.5) + '" fill-opacity="0.65"/>');
          }
        }
      }
      // 盖子高光
      out.push('<path d="M' + (frame[0] + 14) + ' ' + (frame[1] + 12) + 'L' + (frame[0] + frame[2] - 26) + ' ' + (frame[1] + 12) +
        '" stroke="#ffffff" stroke-opacity="0.75" stroke-width="3" stroke-linecap="round"/>');
      return out.join('');
    }
  };

  KIND.stack = {
    aspect: [5, 4], vb: [200, 160], labelY: 143,
    draw: function (c) {
      var g = c.g;
      var P = stackParts(g);
      var b = P.body, cav = P.cav;
      var out = [];
      out.push(shadowEllipse(104, 146, 62, 7, 0.08));
      // 侧边卡箍
      out.push('<rect x="' + (b[0] - 7) + '" y="' + (b[1] + 16) + '" width="12" height="' + (b[3] - 32) + '" rx="5" fill="#efe8d6" stroke="' + INK + '" stroke-width="2"/>');
      out.push('<rect x="' + (b[0] + b[2] - 5) + '" y="' + (b[1] + 16) + '" width="12" height="' + (b[3] - 32) + '" rx="5" fill="#efe8d6" stroke="' + INK + '" stroke-width="2"/>');
      // 箱体
      out.push('<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="13" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
      out.push('<rect x="' + cav[0] + '" y="' + cav[1] + '" width="' + cav[2] + '" height="' + cav[3] + '" rx="9" fill="#f7f4e9" stroke="' + GLASS_EDGE + '" stroke-width="1.5"/>');
      // 夹层
      var i, R = rng(int(c.seed, 1) + 517);
      var conf = clamp(c.conf, 0, 1);
      var medTint = mixHex(c.medium, '#ffffff', 0.6);
      for (i = 0; i < P.n; i++) {
        var sl = P.slabs[i];
        var y = sl.y, th = sl.th;
        var slab = [[cav[0] + 5, y - th / 2], [cav[0] + cav[2] - 2, y - th / 2 - 3.5], [cav[0] + cav[2] - 2, y + th / 2 - 3.5], [cav[0] + 5, y + th / 2]];
        out.push('<path d="' + roundedPolyD(slab, 3) + '" fill="' + (c.showCells ? medTint : '#f2eee2') + '" stroke="' + (c.showCells ? mixHex(c.color, INK, 0.35) : GLASS_EDGE) + '" stroke-width="1.1"/>');
        if (!c.showCells) continue;
        out.push('<path d="' + roundedPolyD(insetPoly(slab, 0.94, 0.62, 0, 0.6), 2.5) + '" fill="' + c.color + '" fill-opacity="' + r2(0.16 + 0.66 * conf) + '"/>');
        var dots = P.n > 4 ? 2 : 4;
        var j;
        for (j = 0; j < dots; j++) {
          var dx = cav[0] + 14 + R() * (cav[2] - 30);
          var dy = y - th / 4 - R() * th / 3;
          out.push('<circle cx="' + r2(dx) + '" cy="' + r2(dy) + '" r="' + r2(1.4 + R() * 1.1) + '" fill="' + c.accent + '" fill-opacity="0.8"/>');
        }
      }
      // 加液口 + 通气口
      out.push('<rect x="' + (b[0] + 8) + '" y="' + (b[1] - 14) + '" width="26" height="18" rx="5" fill="' + c.cap + '" stroke="' + INK + '" stroke-width="2.2"/>');
      out.push('<circle cx="' + (b[0] + 21) + '" cy="' + (b[1] - 15) + '" r="5" fill="' + c.cap + '" stroke="' + INK + '" stroke-width="2"/>');
      out.push('<circle cx="' + (b[0] + b[2] - 16) + '" cy="' + (b[1] - 6) + '" r="6" fill="#efe8d6" stroke="' + INK + '" stroke-width="2"/>');
      out.push('<path d="M' + (b[0] + b[2] - 19) + ' ' + (b[1] - 6) + 'L' + (b[0] + b[2] - 13) + ' ' + (b[1] - 6) + '" stroke="' + INK + '" stroke-width="1.3"/>');
      return out.join('');
    }
  };

  KIND.spinner = {
    aspect: [3, 4], vb: [200, 267], labelY: 250,
    draw: function (c) {
      var g = c.g;
      var P = spinnerParts(g);
      var out = [];
      out.push(shadowEllipse(P.cx, P.base[1] + P.base[3] + 3, 56 * P.k, 6, 0.08));
      // 侧臂（描边套描边做出管子）
      var armD = 'M' + r2(P.arm[0][0]) + ' ' + r2(P.arm[0][1]) + 'L' + r2(P.arm[1][0]) + ' ' + r2(P.arm[1][1]) + 'L' + r2(P.arm[2][0]) + ' ' + r2(P.arm[2][1]);
      out.push('<path d="' + armD + '" fill="none" stroke="' + INK + '" stroke-width="' + r2(17 * P.k) + '" stroke-linejoin="round" stroke-linecap="round"/>');
      out.push('<path d="' + armD + '" fill="none" stroke="' + GLASS + '" stroke-width="' + r2(12.4 * P.k) + '" stroke-linejoin="round" stroke-linecap="round"/>');
      out.push('<circle cx="' + r2(P.arm[2][0]) + '" cy="' + r2(P.arm[2][1]) + '" r="' + r2(9 * P.k) + '" fill="' + c.cap + '" stroke="' + INK + '" stroke-width="2.2"/>');
      // 瓶肩 + 瓶颈
      out.push('<path d="' + roundedPolyD([
        [P.x + 8 * P.k, P.top + 4 * P.k], [P.x + P.w - 8 * P.k, P.top + 4 * P.k],
        [P.cx + 17 * P.k, P.top - 22 * P.k], [P.cx - 17 * P.k, P.top - 22 * P.k]
      ], 6) + '" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
      // 瓶身
      out.push('<rect x="' + r2(P.x) + '" y="' + r2(P.top) + '" width="' + r2(P.w) + '" height="' + r2(P.h) + '" rx="' + r2(16 * P.k) + '" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
      // 内腔 + 培养液 + 细胞云
      var inD = rectPathD(P.inner[0], P.inner[1], P.inner[2], P.inner[3], 12 * P.k);
      var med = c.sick ? mixHex(c.medium, SICK, 0.18) : c.medium;
      if (c.showCells) {
        var clipId = nid('clip');
        c.defs.push('<clipPath id="' + clipId + '"><path d="' + inD + '"/></clipPath>');
        out.push('<g clip-path="url(#' + clipId + ')">');
        out.push('<rect x="' + r2(P.inner[0]) + '" y="' + r2(P.liquidTop) + '" width="' + r2(P.inner[2]) + '" height="' + r2(P.inner[1] + P.inner[3] - P.liquidTop) + '" fill="' + med + '" fill-opacity="' + r2(0.26 + 0.10 * clamp(c.conf, 0, 1)) + '"/>');
        out.push('<ellipse cx="' + r2(P.cx) + '" cy="' + r2(P.liquidTop) + '" rx="' + r2(P.inner[2] / 2) + '" ry="' + r2(6 * P.k) + '" fill="#ffffff" fill-opacity="0.22"/>');
        out.push(spinnerCloud(c, P, clipId));
        out.push('</g>');
      } else {
        out.push('<path d="' + inD + '" fill="#f7f4e9" fill-opacity="0.7"/>');
      }
      // 搅拌子 + 涡流
      var barY = P.bot - 14 * P.k;
      out.push('<rect x="' + r2(P.cx - 19 * P.k) + '" y="' + r2(barY) + '" width="' + r2(38 * P.k) + '" height="' + r2(8 * P.k) + '" rx="' + r2(4 * P.k) + '" fill="#f4efe0" stroke="' + INK + '" stroke-width="1.8"/>');
      out.push('<rect x="' + r2(P.cx - 5 * P.k) + '" y="' + r2(barY + 2 * P.k) + '" width="' + r2(10 * P.k) + '" height="' + r2(4 * P.k) + '" rx="2" fill="' + INK_SOFT + '" fill-opacity="0.7"/>');
      out.push('<path d="M' + r2(P.cx - 26 * P.k) + ' ' + r2(barY - 9 * P.k) + 'Q' + r2(P.cx - 12 * P.k) + ' ' + r2(barY - 17 * P.k) + ' ' + r2(P.cx) + ' ' + r2(barY - 9 * P.k) +
        'Q' + r2(P.cx + 12 * P.k) + ' ' + r2(barY - 1 * P.k) + ' ' + r2(P.cx + 26 * P.k) + ' ' + r2(barY - 9 * P.k) +
        '" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2.2" stroke-linecap="round"/>');
      // 底座（磁力搅拌器）
      out.push('<rect x="' + r2(P.base[0]) + '" y="' + r2(P.base[1]) + '" width="' + r2(P.base[2]) + '" height="' + r2(P.base[3]) + '" rx="' + r2(8 * P.k) + '" fill="#efe8d6" stroke="' + INK + '" stroke-width="2.5"/>');
      out.push('<circle cx="' + r2(P.cx + 30 * P.k) + '" cy="' + r2(P.base[1] + 9 * P.k) + '" r="' + r2(3.4 * P.k) + '" fill="' + MINT + '" stroke="' + INK + '" stroke-width="1.2"/>');
      // 瓶盖
      out.push('<rect x="' + r2(P.cap[0]) + '" y="' + r2(P.cap[1]) + '" width="' + r2(P.cap[2]) + '" height="' + r2(P.cap[3]) + '" rx="6" fill="' + c.cap + '" stroke="' + INK + '" stroke-width="2.4"/>');
      var k;
      for (k = -1; k <= 1; k++) {
        var lx = P.cx + k * 11 * P.k;
        out.push('<path d="M' + r2(lx) + ' ' + r2(P.cap[1] + 4) + 'L' + r2(lx) + ' ' + r2(P.cap[1] + P.cap[3] - 4) + '" stroke="' + INK + '" stroke-opacity="0.4" stroke-width="1.5"/>');
      }
      // 玻璃反光
      out.push('<path d="M' + r2(P.x + 13 * P.k) + ' ' + r2(P.top + 16 * P.k) + 'L' + r2(P.x + 13 * P.k) + ' ' + r2(P.bot - 30 * P.k) +
        '" stroke="#ffffff" stroke-opacity="0.6" stroke-width="5" stroke-linecap="round"/>');
      return out.join('');
    }
  };

  // 悬浮细胞：松散云团 + 少量团簇（不铺面）
  function spinnerCloud(c, P, clipId) {
    var conf = clamp(c.conf, 0, 1);
    var R = rng(int(c.seed, 1) + 4409);
    var n = Math.round(6 + 62 * conf);
    var x0 = P.inner[0] + 6, x1 = P.inner[0] + P.inner[2] - 6;
    var y0 = P.liquidTop + 6, y1 = P.inner[1] + P.inner[3] - 10;
    var out = [];
    var i;
    for (i = 0; i < n; i++) {
      var t = R();
      var px = x0 + R() * Math.max(1, x1 - x0);
      var py = y0 + Math.pow(t, 0.8) * Math.max(1, y1 - y0);
      // 涡流：越靠底部横向偏移越大
      px += Math.sin((py - y0) / 18) * 4;
      px = clamp(px, x0, x1);
      var rr = 2.3 + R() * 1.9;
      out.push('<circle cx="' + r2(px) + '" cy="' + r2(py) + '" r="' + r2(rr) + '" fill="' + c.color + '" fill-opacity="' + r2(0.82 + R() * 0.18) + '"/>');
      out.push('<circle cx="' + r2(px - rr * 0.25) + '" cy="' + r2(py - rr * 0.28) + '" r="' + r2(rr * 0.4) + '" fill="' + c.accent + '" fill-opacity="0.65"/>');
    }
    // 几个小团簇（淋巴/单核系爱抱团）
    var clumps = Math.round(1 + 3 * conf);
    for (i = 0; i < clumps; i++) {
      var cxp = x0 + 8 + R() * Math.max(1, x1 - x0 - 16);
      var cyp = y0 + 10 + R() * Math.max(1, y1 - y0 - 20);
      var j;
      for (j = 0; j < 3; j++) {
        out.push('<circle cx="' + r2(cxp + (R() - 0.5) * 7) + '" cy="' + r2(cyp + (R() - 0.5) * 7) + '" r="' + r2(2.2 + R() * 1.2) + '" fill="' + mixHex(c.color, c.accent, 0.3) + '" fill-opacity="0.9"/>');
      }
    }
    if (c.sick) out.push(sickSpecks(c, { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) }));
    return out.join('');
  }

  KIND.unknown = {
    aspect: [5, 4], vb: [200, 160], labelY: 143,
    draw: function (c) {
      var out = [];
      out.push(shadowEllipse(100, 144, 56, 7, 0.08));
      out.push('<rect x="46" y="34" width="108" height="106" rx="20" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5" stroke-dasharray="9 7"/>');
      out.push('<circle cx="80" cy="66" r="5.4" fill="' + INK + '"/>');
      out.push('<circle cx="120" cy="66" r="5.4" fill="' + INK + '"/>');
      out.push('<circle cx="82" cy="64" r="1.9" fill="#ffffff"/>');
      out.push('<circle cx="122" cy="64" r="1.9" fill="#ffffff"/>');
      out.push(textEl(100, 130, '?', 56, '#cfc4ad', 'middle', '900'));
      return out.join('');
    }
  };

  /* ------------------------------------------------------------------ 图标
   * 24×24 设计坐标系，2px 描边，扁平可辨。
   * 描边/文字用 currentColor（PLAN §8.3：可换色部分走 currentColor），
   * 因此在深色 chip 与奶油卡片上都可读；细胞点保持固定薄荷色。 */
  function iconBody(kind, g) {
    var o = [];
    var SW = '1.8';
    var INK = 'currentColor';      // 局部遮蔽：图标描边跟随宿主 color
    var INK_SOFT = 'currentColor';
    if (kind === 'flask') {
      // T-25 → T-225 在图标里也要一眼分得出大小
      var fk = clamp(0.60 + 0.40 * (num(g.s, 1) / 1.25), 0.5, 1.02);
      o.push('<g transform="translate(12 13) scale(' + r2(fk) + ') translate(-12 -13)">');
      o.push('<rect x="5" y="11.4" width="16" height="9.6" rx="2.8" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '"/>');
      o.push('<path d="M9 12.2L5.6 5.6" stroke="' + INK + '" stroke-width="4.6" stroke-linecap="round" fill="none"/>');
      o.push('<path d="M9 12.2L5.6 5.6" stroke="' + GLASS + '" stroke-width="2.4" stroke-linecap="round" fill="none"/>');
      o.push('<rect x="2.1" y="2.4" width="5.6" height="5" rx="1.7" transform="rotate(-32 4.9 4.9)" fill="' + MINT + '" stroke="' + INK + '" stroke-width="1.5"/>');
      o.push('<circle cx="9" cy="18" r="1.25" fill="' + MINT + '"/>');
      o.push('<circle cx="13" cy="16.4" r="1.25" fill="' + MINT + '"/>');
      o.push('<circle cx="17" cy="18.4" r="1.25" fill="' + MINT + '"/>');
      o.push('</g>');
    } else if (kind === 'dish') {
      var k = clamp(num(g.s, 1) / 1.25, 0.42, 1);
      var r = 5.4 + 3.5 * k;
      var ir = r - 1.7;
      o.push('<circle cx="12" cy="12.6" r="' + r2(r) + '" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '"/>');
      o.push('<ellipse cx="12" cy="12.9" rx="' + r2(ir) + '" ry="' + r2(ir * 0.76) + '" fill="' + MINT + '" fill-opacity="0.30" stroke="' + INK_SOFT + '" stroke-width="1.1"/>');
      o.push('<circle cx="10.6" cy="12.4" r="0.95" fill="' + MINT + '"/>');
      o.push('<circle cx="13.6" cy="13.6" r="0.95" fill="' + MINT + '"/>');
    } else if (kind === 'plate') {
      o.push('<rect x="2.4" y="5" width="19.2" height="14" rx="3.2" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '"/>');
      var dense = (g.wells || 0) > 96;
      var cols = Math.min(g.cols || 12, dense ? 12 : 12);
      var rows = Math.min(g.rows || 8, dense ? 16 : 8);
      var fw = 14.4, fh = 9.4, cw = fw / cols, ch = fh / rows;
      var rr = Math.max(0.16, Math.min(cw, ch) * (dense ? 0.42 : 0.32));
      var pts = [], i, j;
      for (i = 0; i < rows; i++) for (j = 0; j < cols; j++) pts.push([12 - fw / 2 + cw * (j + 0.5), 12 - fh / 2 + ch * (i + 0.5)]);
      o.push('<path d="' + dotsPathD(pts, rr) + '" fill="' + MINT + '" fill-opacity="' + (dense ? '0.75' : '0.85') + '"/>');
    } else if (kind === 'stack') {
      o.push('<rect x="4.4" y="4.6" width="15.2" height="14.8" rx="2.8" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '"/>');
      var n = clamp(int(g.layers, 1), 1, 10), m;
      for (m = 0; m < n; m++) {
        var y = 7.4 + (n === 1 ? 4.4 : m * (9.4 / (n - 1)));
        o.push('<path d="M7 ' + r2(y) + 'L17 ' + r2(y - 0.7) + '" stroke="' + (m % 2 ? INK_SOFT : MINT) + '" stroke-width="1.5" stroke-linecap="round"/>');
      }
      o.push('<circle cx="7.4" cy="3.9" r="1.5" fill="' + MINT + '" stroke="' + INK + '" stroke-width="1"/>');
    } else if (kind === 'spinner') {
      var sk = clamp(0.58 + 0.42 * (num(g.s, 1) / 1.06), 0.5, 1.02);
      o.push('<g transform="translate(12 13) scale(' + r2(sk) + ') translate(-12 -13)">');
      o.push('<rect x="7.2" y="7.4" width="9.6" height="13.6" rx="3" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '"/>');
      o.push('<path d="M9.6 8L10.6 4.6L13.4 4.6L14.4 8Z" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="1.5"/>');
      o.push('<rect x="9.2" y="2.2" width="5.6" height="3" rx="1.2" fill="' + MINT + '" stroke="' + INK + '" stroke-width="1.3"/>');
      o.push('<rect x="8.6" y="18.4" width="6.8" height="1.8" rx="0.9" fill="' + INK_SOFT + '"/>');
      o.push('<circle cx="10.4" cy="12" r="0.95" fill="' + MINT + '"/>');
      o.push('<circle cx="13.6" cy="13.8" r="0.95" fill="' + MINT + '"/>');
      o.push('<circle cx="11.4" cy="16.2" r="0.95" fill="' + MINT + '"/>');
      o.push('</g>');
    } else {
      o.push('<rect x="3" y="3" width="18" height="18" rx="5" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="' + SW + '" stroke-dasharray="3.4 2.6"/>');
      o.push(textEl(12, 16.6, '?', 12, INK_SOFT, 'middle', '900'));
    }
    return o.join('');
  }

  /* ------------------------------------------------------------ 轮廓剪影 */
  function silhouette(kind, g) {
    var ST = 'fill="none" stroke="' + INK + '" stroke-opacity="0.55" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="8 6"';
    var ST2 = 'fill="none" stroke="' + INK_SOFT + '" stroke-opacity="0.5" stroke-width="1.6"';
    var o = [];
    if (kind === 'flask') {
      var P = flaskParts(g.s);
      o.push('<path d="M' + r2(P.neck[0][0]) + ' ' + r2(P.neck[0][1]) + 'L' + r2(P.neck[1][0]) + ' ' + r2(P.neck[1][1]) + '" ' + ST + ' stroke-width="16" stroke-dasharray="none" stroke-opacity="0.28" stroke-linecap="round"/>');
      o.push('<path d="' + roundedPolyD(P.body, 13) + '" ' + ST + '/>');
      o.push('<rect x="' + r2(P.cap.cx - P.cap.w / 2) + '" y="' + r2(P.cap.cy - P.cap.h / 2) + '" width="' + r2(P.cap.w) + '" height="' + r2(P.cap.h) +
        '" rx="5" transform="rotate(' + r2(P.cap.ang) + ' ' + r2(P.cap.cx) + ' ' + r2(P.cap.cy) + ')" ' + ST + '/>');
      o.push('<path d="' + roundedPolyD(P.surface, 10) + '" ' + ST2 + '/>');
    } else if (kind === 'dish') {
      var D = dishParts(g.s);
      o.push('<ellipse cx="' + D.cx + '" cy="' + D.cy + '" rx="' + r2(D.rx) + '" ry="' + r2(D.ry) + '" ' + ST + '/>');
      o.push('<ellipse cx="' + D.cx + '" cy="' + r2(D.cy - 1) + '" rx="' + r2(D.innerRx) + '" ry="' + r2(D.innerRy) + '" ' + ST2 + '/>');
      o.push('<ellipse cx="' + D.cx + '" cy="' + D.cy + '" rx="' + r2(D.surfRx) + '" ry="' + r2(D.surfRy) + '" ' + ST2 + ' stroke-dasharray="5 5"/>');
    } else if (kind === 'plate') {
      var L = plateLayout(g, [12, 8, 176, 117], [25.6, 17.4, 148.7, 98.3]);
      o.push('<rect x="12" y="8" width="176" height="117" rx="14" ' + ST + '/>');
      var i;
      for (i = 0; i < L.wells.length; i++) {
        var wl = L.wells[i];
        // 高密度板（384）用极细的点阵代替虚线圆，否则会糊成一团
        if (wl.r < 3.5) {
          o.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r) + '" fill="' + INK + '" fill-opacity="0.16"/>');
        } else {
          o.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(wl.r) + '" ' + ST2 + '/>');
        }
      }
    } else if (kind === 'stack') {
      var S = stackParts(g);
      o.push('<rect x="' + S.body[0] + '" y="' + S.body[1] + '" width="' + S.body[2] + '" height="' + S.body[3] + '" rx="13" ' + ST + '/>');
      o.push('<rect x="' + S.cav[0] + '" y="' + S.cav[1] + '" width="' + S.cav[2] + '" height="' + S.cav[3] + '" rx="9" ' + ST2 + '/>');
      var j;
      for (j = 0; j < S.n; j++) {
        o.push('<path d="M' + (S.cav[0] + 6) + ' ' + r2(S.slabs[j].y) + 'L' + (S.cav[0] + S.cav[2] - 4) + ' ' + r2(S.slabs[j].y - 3) + '" ' + ST2 + '/>');
      }
      o.push('<rect x="' + (S.body[0] + 8) + '" y="' + (S.body[1] - 14) + '" width="26" height="18" rx="5" ' + ST + '/>');
    } else if (kind === 'spinner') {
      var Q = spinnerParts(g);
      o.push('<rect x="' + r2(Q.x) + '" y="' + r2(Q.top) + '" width="' + r2(Q.w) + '" height="' + r2(Q.h) + '" rx="' + r2(16 * Q.k) + '" ' + ST + '/>');
      o.push('<rect x="' + r2(Q.cap[0]) + '" y="' + r2(Q.cap[1]) + '" width="' + r2(Q.cap[2]) + '" height="' + r2(Q.cap[3]) + '" rx="6" ' + ST + '/>');
      o.push('<rect x="' + r2(Q.base[0]) + '" y="' + r2(Q.base[1]) + '" width="' + r2(Q.base[2]) + '" height="' + r2(Q.base[3]) + '" rx="' + r2(8 * Q.k) + '" ' + ST + '/>');
      o.push('<path d="M' + r2(Q.arm[0][0]) + ' ' + r2(Q.arm[0][1]) + 'L' + r2(Q.arm[1][0]) + ' ' + r2(Q.arm[1][1]) + 'L' + r2(Q.arm[2][0]) + ' ' + r2(Q.arm[2][1]) + '" ' + ST2 + '/>');
      o.push('<rect x="' + r2(Q.cx - 19 * Q.k) + '" y="' + r2(Q.bot - 14 * Q.k) + '" width="' + r2(38 * Q.k) + '" height="' + r2(8 * Q.k) + '" rx="' + r2(4 * Q.k) + '" ' + ST2 + '/>');
    } else {
      o.push('<rect x="46" y="34" width="108" height="106" rx="20" ' + ST + '/>');
      o.push(textEl(100, 130, '?', 56, INK_SOFT, 'middle', '900'));
    }
    return o.join('');
  }

  /* ------------------------------------------------------------ 参数归一化 */
  function normOpts(opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    var g = geom(opts.typeId);
    var c = {
      g: g,
      conf: clamp(opts.confluence === undefined || opts.confluence === null ? 0.75 : opts.confluence, 0, 1),
      color: parseHex(opts.color) ? opts.color : MINT,
      morphology: typeof opts.morphology === 'string' && opts.morphology ? opts.morphology : 'epithelial',
      mood: typeof opts.mood === 'string' && opts.mood ? opts.mood : 'happy',
      seed: int(opts.seed, 1),
      medium: parseHex(opts.mediumColor) ? opts.mediumColor : '#e8734a',
      cap: parseHex(opts.capColor) ? opts.capColor : MINT,
      sick: !!opts.sick,
      showCells: opts.showCells === false ? false : true,
      highlight: !!opts.highlight,
      tilt: clamp(num(opts.tilt, 0), -30, 30),
      label: (typeof opts.label === 'string' && opts.label) ? opts.label : '',
      defs: []
    };
    c.accent = parseHex(opts.accent) ? opts.accent : mixHex(c.color, '#ffffff', 0.42);
    return c;
  }

  function svgRoot(vbw, vbh, w, h, inner, extraAttrs) {
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' +
      r2(vbw) + ' ' + r2(vbh) + '" width="' + r2(w) + '" height="' + r2(h) + '" preserveAspectRatio="xMidYMid meet"' +
      (extraAttrs ? ' ' + extraAttrs : '') + '>' + inner + '</svg>';
  }

  /* ================================================================ 公开 API */
  var vessels = {

    /* 器皿全身像（可带细胞），返回内联 SVG 字符串 */
    render: function (opts) {
      try {
        var c = normOpts(opts);
        var art = KIND[c.g.kind] || KIND.unknown;
        var vb = art.vb;
        var w = clamp(num(opts && opts.width, 200), 16, 4000);
        var h = w * vb[1] / vb[0];
        var body = art.draw(c);
        var transforms = [];
        if (c.tilt) transforms.push('rotate(' + r2(c.tilt) + ' ' + r2(vb[0] / 2) + ' ' + r2(vb[1] / 2) + ')');
        var out = [];
        if (c.highlight) out.push(glowRing(vb[0], vb[1]));
        out.push('<g' + (transforms.length ? ' transform="' + transforms.join(' ') + '"' : '') + '>' + body + '</g>');
        var pill = c.label ? labelPill(c.label, art.labelY) : '';
        if (pill) out.push(pill);
        var defs = c.defs.length ? '<defs>' + c.defs.join('') + '</defs>' : '';
        var attrs = 'class="cc-vessel-svg" data-vessel="' + esc(c.g.id) + '"' + (c.sick ? ' data-sick="1"' : '');
        return svgRoot(vb[0], vb[1], w, h, defs + out.join(''), attrs);
      } catch (e) {
        return svgRoot(200, 160, 200, 160, KIND.unknown.draw(normOpts({ typeId: 'unknown' }), ''));
      }
    },

    /* 小扁平图标：正方形，24px 可辨 */
    icon: function (typeId, size) {
      try {
        var g = geom(typeId);
        var s = clamp(num(size, 24), 8, 512);
        var inner = iconBody(g.kind, g);
        return svgRoot(24, 24, s, s, inner, 'class="cc-vessel-icon" data-vessel="' + esc(g.id) + '"');
      } catch (e) {
        return svgRoot(24, 24, 24, 24, iconBody('unknown', {}), 'class="cc-vessel-icon"');
      }
    },

    /* 只有轮廓的剪影（空位 / 添加器皿占位） */
    shapeOnly: function (typeId, size) {
      try {
        var g = geom(typeId);
        var art = KIND[g.kind] || KIND.unknown;
        var s = clamp(num(size, 200), 16, 4000);
        var vb = art.vb;
        return svgRoot(vb[0], vb[1], s, s * vb[1] / vb[0], silhouette(g.kind, g),
          'class="cc-vessel-ghost" data-vessel="' + esc(g.id) + '"');
      } catch (e) {
        return svgRoot(200, 160, 200, 160, silhouette('unknown', {}), 'class="cc-vessel-ghost"');
      }
    },

    /* 孔板地图：每孔一个可点圆，带 data-well / data-empty */
    plateMap: function (opts) {
      try {
        opts = opts && typeof opts === 'object' ? opts : {};
        var g = plateGeom(opts.format);
        var W = clamp(num(opts.width, 300), 60, 4000);
        var VBW = 200, VBH = 134;
        var H = W * VBH / VBW;
        var showLabels = opts.showLabels !== false;
        var wells = (opts.wells && typeof opts.wells === 'object') ? opts.wells : {};
        var seed = int(opts.seed, 1);
        var L = plateLayout(g, [12, 8, 176, 117], [25.6, 17.4, 148.7, 98.3]);
        var R = rng(seed + 9001);
        var out = [];
        // 板框
        out.push(shadowEllipse(100, 128, 82, 5, 0.07));
        out.push('<rect x="12" y="8" width="176" height="117" rx="14" fill="' + GLASS + '" stroke="' + INK + '" stroke-width="2.5"/>');
        out.push('<rect x="17" y="13" width="166" height="107" rx="10" fill="#f9f6ec" stroke="' + GLASS_EDGE + '" stroke-width="1.6"/>');
        var r = L.r;
        var speck = r >= 3.5;
        var showWellLabel = r >= 5.5;
        var i;
        for (i = 0; i < L.wells.length; i++) {
          var wl = L.wells[i];
          var e = wells[wl.id];
          if (!e || typeof e !== 'object') e = null;
          var empty = !e || e.empty === true;
          var dim = e && e.dimmed ? 0.38 : 1;
          if (e && e.selected) {
            out.push('<circle cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(r + 2.4) + '" fill="none" stroke="' + WARN +
              '" stroke-width="2.2" stroke-opacity="' + r2(0.95 * dim) + '" pointer-events="none"/>');
          }
          if (empty) {
            out.push('<circle class="cc-well" data-well="' + esc(wl.id) + '" data-empty="1" cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) +
              '" r="' + r2(r) + '" fill="' + WELL_EMPTY + '" stroke="' + WELL_EDGE + '" stroke-width="0.9" opacity="' + r2(dim) + '"/>');
            continue;
          }
          var conf = clamp(e.confluence === undefined || e.confluence === null ? 0.6 : e.confluence, 0, 1.2);
          var col = parseHex(e.color) ? e.color : MINT;
          var med = parseHex(e.mediumColor) ? e.mediumColor : '#e8734a';
          var medTint = mixHex(med, '#ffffff', 0.62);
          var fill = mixHex(medTint, col, clamp(0.10 + 0.80 * conf, 0, 1));
          var rim = mixHex(col, INK, 0.5);
          if (e.sick) { fill = mixHex(fill, SICK, 0.35); rim = mixHex(rim, SICK, 0.4); }
          out.push('<circle class="cc-well" data-well="' + esc(wl.id) + '" cx="' + r2(wl.cx) + '" cy="' + r2(wl.cy) + '" r="' + r2(r) +
            '" fill="' + fill + '" stroke="' + rim + '" stroke-width="' + r2(Math.max(0.7, r * 0.14)) + '" opacity="' + r2(dim) + '"/>');
          if (speck) {
            var j;
            for (j = 0; j < 2; j++) {
              var a = R() * Math.PI * 2, d = R() * r * 0.5;
              out.push('<circle cx="' + r2(wl.cx + Math.cos(a) * d) + '" cy="' + r2(wl.cy + Math.sin(a) * d) + '" r="' + r2(Math.max(0.55, r * 0.20)) +
                '" fill="' + mixHex(col, '#ffffff', 0.5) + '" fill-opacity="' + r2(0.7 * dim) + '" pointer-events="none"/>');
            }
          }
          if (showWellLabel && typeof e.label === 'string' && e.label) {
            out.push(textEl(wl.cx, wl.cy + r * 0.36, e.label.slice(0, 3), clamp(r * 1.05, 5, 9), '#4a3c2a', 'middle', '700'));
          }
          if (e.flagged) {
            out.push('<circle cx="' + r2(wl.cx + r * 0.78) + '" cy="' + r2(wl.cy - r * 0.78) + '" r="' + r2(Math.max(1.7, r * 0.32)) +
              '" fill="' + DANGER + '" stroke="#fffdf6" stroke-width="0.9" stroke-opacity="' + r2(dim) + '" fill-opacity="' + r2(dim) + '" pointer-events="none"/>');
          }
        }
        // 行列标签
        if (showLabels) {
          var letters = colLetters(g.rows);
          var fs = clamp(Math.min(L.cw, L.ch) * 0.62, 4.2, 8);
          var step = g.cols > 16 ? 2 : 1;
          var ri, ci;
          for (ri = 0; ri < g.rows; ri += (g.rows > 12 ? 2 : 1)) {
            out.push(textEl(9.4, L.wells[ri * g.cols].cy + fs * 0.36, letters[ri], fs, INK, 'end', '700'));
          }
          for (ci = 0; ci < g.cols; ci += step) {
            out.push(textEl(L.wells[ci].cx, 6, String(ci + 1), fs, INK, 'middle', '700'));
          }
        }
        return svgRoot(VBW, VBH, W, H, out.join(''), 'class="cc-platemap" data-format="' + esc(g.id) + '"');
      } catch (err) {
        return svgRoot(200, 134, 300, 201, '', 'class="cc-platemap"');
      }
    },

    /* 行字母：plateMapRows('plate-6') -> ['A','B'] */
    plateRows: function (format) {
      try { return colLetters(plateGeom(format).rows); } catch (e) { return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']; }
    },

    /* 列号：plateMapCols('plate-6') -> [1,2,3] */
    plateCols: function (format) {
      try {
        var n = plateGeom(format).cols, out = [], i;
        for (i = 0; i < n; i++) out.push(i + 1);
        return out;
      } catch (e) {
        var o2 = [], j;
        for (j = 0; j < 12; j++) o2.push(j + 1);
        return o2;
      }
    },

    /* 全部孔 id，行优先：['A1','A2',...,'B1',...] */
    plateWellIds: function (format) {
      try {
        var g = plateGeom(format), letters = colLetters(g.rows), out = [], ri, ci;
        for (ri = 0; ri < g.rows; ri++) for (ci = 0; ci < g.cols; ci++) out.push(letters[ri] + (ci + 1));
        return out;
      } catch (e) { return []; }
    },

    /* render() 使用的宽高比 [w,h] */
    aspect: function (typeId) {
      try {
        var g = geom(typeId);
        var art = KIND[g.kind] || KIND.unknown;
        return [art.vb[0], art.vb[1]];
      } catch (e) { return [200, 160]; }
    },

    /* 附加便利方法（非契约的一部分，纯增量）：器皿元数据，用于卡片文案 */
    info: function (typeId) {
      try {
        var g = geom(typeId);
        return {
          id: g.id, kind: g.kind, name: g.name, known: !!g.known,
          area: (typeof g.area === 'number' ? g.area : null),
          volumeMl: (typeof g.vol === 'number' ? g.vol : null),
          wells: g.wells || null, rows: g.rows || null, cols: g.cols || null,
          layers: g.layers || null, nominalMl: g.nominal || null,
          areaPerWell: g.areaWell || null, volumePerWell: g.volWell || null,
          cellsAtConfluence: g.cells || null
        };
      } catch (e) { return { id: 'unknown', kind: 'unknown', name: '未知器皿', known: false, area: null, volumeMl: null, wells: null, rows: null, cols: null, layers: null, nominalMl: null, areaPerWell: null, volumePerWell: null, cellsAtConfluence: null }; }
    },

    /* 附加：全部已知 typeId（顺序即器皿目录顺序） */
    types: function () { return TYPE_IDS.slice(); },

    /* 附加：模块版本，便于预览页显示 */
    version: '1.0.0'
  };

  CC.Art.vessels = vessels;
})();
