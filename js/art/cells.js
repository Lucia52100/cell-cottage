/* ==========================================================================
 * 细胞小屋 · Cell Cottage — js/art/cells.js
 * 细胞角色生成器（经典脚本，无模块、无依赖、无网络，file:// 下可用）
 *
 * 对外 API（挂到 window.CC.Art.cells）：
 *   MORPHOLOGIES  7 种形态
 *   MOODS         9 种心情
 *   character(o)  完整角色（可带阴影 / 名牌）
 *   face(o)       只有头身，用于小徽章与列表行
 *   population(o) 一区域内散布一群细胞（培养瓶/皿/孔填充）
 *   divider(o)    分裂中的细胞（两个叶 + 缢缩）
 *   rng(seed)     确定性伪随机数发生器
 *
 * 硬约束：
 *   - 返回内联 SVG 字符串，绝不发 id=""、绝不发 <style>、绝不发 <filter>
 *   - 全部为合法 XML：空标签自闭合、双引号属性、& 转义
 *   - 描边统一 2.5（120 单位 viewBox），暖棕 #794f27，绝不用纯黑
 *   - 任何字段缺失都不抛异常，一律回落到默认值
 * ========================================================================== */
(function (root) {
  'use strict';

  var CC = root.CC = root.CC || {};
  CC.Art = CC.Art || {};

  /* ------------------------------------------------------------------ *
   * 0. 设计 token（PLAN.md §8.1）
   * ------------------------------------------------------------------ */
  var OUTLINE = '#794f27';        // 暖棕描边
  var CREAM = '#f8f8f0';          // 奶油底（名牌用）
  var INK = '#3b2a1a';            // 瞳孔 / 五官：极深暖棕
  var BLUSH = '#f28ba8';          // 腮红
  var MOUTH = '#b85c66';          // 口腔
  var SW = 2.5;                   // 描边宽度（viewBox 单位）
  var VB = 120;                   // 角色坐标系
  var FACE_VB = '10 2 100 100';   // face() 紧凑裁剪窗
  var DEFAULT_COLOR = '#19c8b9';
  var PALETTE = ['#19c8b9', '#6fba2c', '#f5c31c', '#e05a5a', '#f28ba8', '#a98cf0',
    '#7ec8f2', '#ffb56b', '#b7e07a', '#f2d16b', '#8fe3d8', '#d7a3e0', '#ffd6a5'];
  var MORPHOLOGIES = ['epithelial', 'fibroblast', 'lymphoblast', 'monocyte', 'neuron', 'colony', 'spindle'];
  var MOODS = ['happy', 'sleepy', 'hungry', 'crowded', 'stressed', 'sick', 'frozen', 'dead', 'proud'];
  var ACCESSORIES = ['none', 'bow', 'glasses', 'cap', 'headphones', 'crown', 'leaf',
    'flask', 'star', 'bandage', 'scarf', 'goggles'];

  /* ------------------------------------------------------------------ *
   * 1. 小工具
   * ------------------------------------------------------------------ */
  function num(v, dflt) { v = parseFloat(v); return isFinite(v) ? v : dflt; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function f(v) { return String(Math.round(v * 100) / 100); }
  function r2(v) { return Math.round(v * 100) / 100; }

  function pick(v, allowed, dflt) {
    if (typeof v === 'string') {
      var s = v.toLowerCase();
      for (var i = 0; i < allowed.length; i++) { if (allowed[i] === s) { return s; } }
    }
    return dflt;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /* --- 颜色 --- */
  function normHex(c, dflt) {
    if (typeof c !== 'string') { return dflt; }
    var s = c.replace(/^\s+|\s+$/g, '');
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      return ('#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3)).toLowerCase();
    }
    if (/^#[0-9a-fA-F]{6}$/.test(s)) { return s.toLowerCase(); }
    return dflt;
  }
  function hexRgb(h) {
    return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
  }
  function rgbHex(r, g, b) {
    function p(v) { var n = Math.round(clamp(v, 0, 255)).toString(16); return n.length < 2 ? '0' + n : n; }
    return '#' + p(r) + p(g) + p(b);
  }
  function mix(a, b, t) {
    var A = hexRgb(a), B = hexRgb(b);
    t = clamp(t, 0, 1);
    return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function lighten(c, t) { return mix(c, '#ffffff', t); }
  function darken(c, t) { return mix(c, '#3f2a12', t); }
  function desat(c, t) {
    var A = hexRgb(c), L = A[0] * 0.299 + A[1] * 0.587 + A[2] * 0.114;
    return mix(c, rgbHex(L, L, L), t);
  }

  /* 心情 → 体色偏移（饥饿发灰、应激发橙、生病发绿灰、冻存发蓝、死亡发灰） */
  var MOOD_TINT = {
    hungry: ['#c9b98f', 0.30],
    stressed: ['#ffb56b', 0.34],
    sick: ['#8f9a80', 0.52],
    frozen: ['#bfe4f7', 0.58],
    dead: ['#b3b0a8', 0.78]
  };
  function moodColor(color, mood) {
    var t = MOOD_TINT[mood];
    return t ? mix(color, t[0], t[1]) : color;
  }

  /* ------------------------------------------------------------------ *
   * 2. 确定性随机（mulberry32）
   * ------------------------------------------------------------------ */
  function rng(seed) {
    var s = (Math.floor(num(seed, 1)) >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ *
   * 3. 形状描述 → SVG
   *    形状 = ['path', d] | ['circle', cx, cy, r] | ['ellipse', cx, cy, rx, ry, rot]
   *         | ['limb', d, w]  细突起：棕描边 + 体色内芯（两根叠画，永远带描边）
   * ------------------------------------------------------------------ */
  function renderShapes(shapes, attrs, color) {
    var out = '';
    for (var i = 0; i < shapes.length; i++) {
      var s = shapes[i], t = s[0];
      if (t === 'path') {
        out += '<path d="' + s[1] + '" ' + attrs + ' />';
      } else if (t === 'limb') {
        var w = s[2] || 7.2;
        out += '<path d="' + s[1] + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + f(w) + '" stroke-linecap="round" stroke-linejoin="round" />';
        out += '<path d="' + s[1] + '" fill="none" stroke="' + (color || DEFAULT_COLOR) + '" stroke-width="' + f(w * 0.5) + '" stroke-linecap="round" stroke-linejoin="round" />';
      } else if (t === 'circle') {
        out += '<circle cx="' + f(s[1]) + '" cy="' + f(s[2]) + '" r="' + f(s[3]) + '" ' + attrs + ' />';
      } else if (t === 'ellipse') {
        var tr = s[5] ? ' transform="rotate(' + f(s[5]) + ' ' + f(s[1]) + ' ' + f(s[2]) + ')"' : '';
        out += '<ellipse cx="' + f(s[1]) + '" cy="' + f(s[2]) + '" rx="' + f(s[3]) + '" ry="' + f(s[4]) + '"' + tr + ' ' + attrs + ' />';
      }
    }
    return out;
  }
  function paint(fill, stroke, sw, extra) {
    var s = 'fill="' + fill + '"';
    if (stroke) { s += ' stroke="' + stroke + '" stroke-width="' + f(sw === undefined ? SW : sw) + '" stroke-linejoin="round" stroke-linecap="round"'; }
    if (extra) { s += ' ' + extra; }
    return s;
  }

  /* ------------------------------------------------------------------ *
   * 4. 形态定义：身体轮廓 + 细胞核 + 脸部锚点
   *    face:{cx,cy,s} 脸部中心与缩放；halfW 眼部高度的半宽（约束腮红）
   *    bottom 身体底部 y；bandage/scarf 是装饰锚点
   * ------------------------------------------------------------------ */
  var MORPH = {
    /* 上皮：鹅卵石，略方，趴得平 */
    epithelial: {
      face: { cx: 60, cy: 50, s: 1.00 }, halfW: 33, bottom: 87,
      bandage: { x: 76, y: 74, r: -20 }, scarf: { y: 68, w: 64 },
      body: [['path', 'M 30,45 C 29,33 39,26 53,25 C 68,24 85,29 89,41 C 92,50 92,64 87,73 C 82,82 71,87 58,87 C 44,87 33,83 28,73 C 24,65 26,53 30,45 Z']],
      nucleus: [['ellipse', 60, 46, 17, 12, -10]]
    },
    /* 成纤维：拉长的纺锤/泪滴，横向铺开，带两根细突起 */
    fibroblast: {
      face: { cx: 60, cy: 52, s: 0.95 }, halfW: 41, bottom: 73,
      bandage: { x: 82, y: 62, r: -16 }, scarf: { y: 58, w: 56 },
      body: [
        ['path', 'M 25,42 C 17,38 13,31 11,24 C 17,30 24,35 31,38 Z'],
        ['path', 'M 95,62 C 103,66 107,73 109,80 C 103,74 96,69 89,65 Z'],
        ['path', 'M 18,52 C 26,36 42,31 60,32 C 78,33 94,40 101,52 C 94,65 78,71 60,72 C 42,73 26,65 18,52 Z']
      ],
      nucleus: [['ellipse', 60, 52, 24, 10, -4]]
    },
    /* 淋巴母细胞：正圆，漂浮，常 2–3 个成团 */
    lymphoblast: {
      face: { cx: 60, cy: 54, s: 1.00 }, halfW: 30, bottom: 84,
      bandage: { x: 77, y: 76, r: -24 }, scarf: { y: 70, w: 52 },
      body: [
        ['circle', 35, 73, 12],
        ['circle', 85, 71, 10],
        ['circle', 60, 54, 30]
      ],
      nucleus: [['circle', 60, 52, 17]]
    },
    /* 单核：圆而大，肾形/凹陷核 */
    monocyte: {
      face: { cx: 60, cy: 52, s: 1.00 }, halfW: 33, bottom: 88,
      bandage: { x: 78, y: 78, r: -24 }, scarf: { y: 74, w: 56 },
      body: [
        ['circle', 32, 34, 9],
        ['circle', 88, 46, 7.5],
        ['circle', 60, 55, 33]
      ],
      nucleus: [['path', 'M 36,46 A 22,22 0 1 1 44,78 A 24,24 0 0 0 36,46 Z']]
    },
    /* 神经：小圆胞体 + 2–3 根短树突 */
    neuron: {
      face: { cx: 60, cy: 52, s: 0.90 }, halfW: 24, bottom: 81,
      bandage: { x: 74, y: 72, r: -20 }, scarf: { y: 66, w: 46 },
      body: [
        ['path', 'M 78,34 C 86,25 91,19 96,14 C 92,21 88,28 82,38 Z'],
        ['path', 'M 78,72 C 86,81 91,87 96,92 C 92,85 88,78 82,68 Z'],
        ['path', 'M 42,74 C 34,83 29,88 24,93 C 28,86 32,79 38,70 Z'],
        ['circle', 96, 14, 3],
        ['circle', 96, 92, 3],
        ['circle', 24, 93, 3],
        ['circle', 60, 54, 27]
      ],
      nucleus: [['circle', 60, 56, 16]]
    },
    /* 克隆团（iPSC）：4–7 个小圆堆成穹顶 */
    colony: {
      face: { cx: 60, cy: 46, s: 0.80 }, halfW: 20, bottom: 87,
      bandage: { x: 74, y: 74, r: -22 }, scarf: { y: 76, w: 54 },
      body: [
        ['circle', 60, 72, 15],
        ['circle', 36, 70, 13],
        ['circle', 84, 70, 13],
        ['circle', 40, 56, 14],
        ['circle', 80, 56, 14],
        ['circle', 60, 46, 19]
      ],
      nucleus: [['ellipse', 60, 48, 14, 11, 0]]
    },
    /* 纺锤：比成纤维更长更细，中轴略呈 S 形 */
    spindle: {
      face: { cx: 60, cy: 51, s: 0.70 }, halfW: 22, bottom: 64,
      bandage: { x: 80, y: 60, r: -12 }, scarf: { y: 58, w: 40 },
      body: [['path', 'M 12,54 C 28,36 44,42 58,38 C 74,34 92,38 108,50 C 94,66 76,68 60,64 C 44,60 28,62 12,54 Z']],
      nucleus: [['ellipse', 60, 50, 21, 8, -3]]
    }
  };

  function morphOf(name) { return MORPH[pick(name, MORPHOLOGIES, 'epithelial')]; }

  /* 眼部几何：所有形态共用同一套比例，只按 face.s 缩放 */
  function eyeGeom(F) {
    var s = F.s;
    return {
      er: 10.5 * s, edx: 15.5 * s, ey: F.cy,
      lx: F.cx - 15.5 * s, rx: F.cx + 15.5 * s,
      pr: 5.0 * s, hr: 1.9 * s
    };
  }

  /* ------------------------------------------------------------------ *
   * 5. 五官
   * ------------------------------------------------------------------ */
  function eyes(mood, F, sw) {
    var G = eyeGeom(F), out = '';
    var st = 'stroke="' + OUTLINE + '" stroke-width="' + f(sw) + '" stroke-linecap="round" stroke-linejoin="round"';
    var sides = [G.lx, G.rx];

    function openEye(x) {
      var s = '';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey) + '" r="' + f(G.er) + '" fill="#ffffff" ' + st + ' />';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey + G.pr * 0.18) + '" r="' + f(G.pr) + '" fill="' + INK + '" />';
      s += '<circle cx="' + f(x - G.pr * 0.42) + '" cy="' + f(G.ey - G.pr * 0.42) + '" r="' + f(G.hr) + '" fill="#ffffff" />';
      return s;
    }
    function halfEye(x) { // 困：下半圆 + 小瞳
      var s = '';
      s += '<path d="M ' + f(x - G.er) + ',' + f(G.ey) + ' A ' + f(G.er) + ',' + f(G.er) + ' 0 0 0 ' + f(x + G.er) + ',' + f(G.ey) + ' Z" fill="#ffffff" ' + st + ' />';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey + G.er * 0.42) + '" r="' + f(G.pr * 0.62) + '" fill="' + INK + '" />';
      s += '<circle cx="' + f(x - G.pr * 0.26) + '" cy="' + f(G.ey + G.er * 0.3) + '" r="' + f(G.hr * 0.8) + '" fill="#ffffff" />';
      return s;
    }
    function squintEye(x) { // 饿：压扁的眼 + 眼皮弧
      var s = '';
      s += '<ellipse cx="' + f(x) + '" cy="' + f(G.ey) + '" rx="' + f(G.er) + '" ry="' + f(G.er * 0.62) + '" fill="#ffffff" ' + st + ' />';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey + G.er * 0.1) + '" r="' + f(G.pr * 0.8) + '" fill="' + INK + '" />';
      s += '<circle cx="' + f(x - G.pr * 0.34) + '" cy="' + f(G.ey - G.pr * 0.3) + '" r="' + f(G.hr * 0.85) + '" fill="#ffffff" />';
      return s;
    }
    function angleEye(x, dir) { // 挤：> <
      return '<path d="M ' + f(x - 5.2 * F.s * dir) + ',' + f(G.ey - 5.6 * F.s) + ' L ' + f(x + 4.4 * F.s * dir) + ',' + f(G.ey) + ' L ' + f(x - 5.2 * F.s * dir) + ',' + f(G.ey + 5.6 * F.s) + '" fill="none" ' + st + ' />';
    }
    function spiralEye(x) { // 应激：蚊香眼
      var pts = [], n = 22;
      for (var i = 0; i <= n; i++) {
        var t = i / n, a = t * 1.75 * Math.PI * 2 - Math.PI / 2, r = (1.1 + t * 5.6) * F.s;
        pts.push(f(x + Math.cos(a) * r) + ',' + f(G.ey + Math.sin(a) * r));
      }
      return '<path d="M ' + pts.join(' L ') + '" fill="none" stroke="' + INK + '" stroke-width="' + f(Math.max(1.4, 2.1 * F.s)) + '" stroke-linecap="round" stroke-linejoin="round" />';
    }
    function xEye(x) { // 死：X 眼
      var r = 5.4 * F.s;
      return '<path d="M ' + f(x - r) + ',' + f(G.ey - r) + ' L ' + f(x + r) + ',' + f(G.ey + r) +
        ' M ' + f(x + r) + ',' + f(G.ey - r) + ' L ' + f(x - r) + ',' + f(G.ey + r) + '" fill="none" stroke="' + INK +
        '" stroke-width="' + f(Math.max(1.6, 3.1 * F.s)) + '" stroke-linecap="round" />';
    }
    function atEye(x) { // 病：@ 眼
      var s = '';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey) + '" r="' + f(6.6 * F.s) + '" fill="none" stroke="' + INK + '" stroke-width="' + f(Math.max(1.4, 2.4 * F.s)) + '" />';
      s += '<circle cx="' + f(x) + '" cy="' + f(G.ey) + '" r="' + f(2.3 * F.s) + '" fill="' + INK + '" />';
      return s;
    }
    function closedEye(x, up) { // 眯眼笑（^）／安然闭眼
      var r = G.er * 0.95;
      return '<path d="M ' + f(x - r) + ',' + f(G.ey + r * 0.35) + ' Q ' + f(x) + ',' + f(G.ey - r * (up ? 0.85 : 0.6)) + ' ' + f(x + r) + ',' + f(G.ey + r * 0.35) + '" fill="none" stroke="' + INK + '" stroke-width="' + f(Math.max(1.6, 2.9 * F.s)) + '" stroke-linecap="round" />';
    }

    if (mood === 'sleepy') {
      out += halfEye(G.lx) + halfEye(G.rx);
      out += '<path d="M ' + f(G.lx - G.er) + ',' + f(G.ey - 1) + ' L ' + f(G.lx + G.er) + ',' + f(G.ey - 1) + '" fill="none" ' + st + ' />';
      out += '<path d="M ' + f(G.rx - G.er) + ',' + f(G.ey - 1) + ' L ' + f(G.rx + G.er) + ',' + f(G.ey - 1) + '" fill="none" ' + st + ' />';
    } else if (mood === 'hungry') {
      out += squintEye(G.lx) + squintEye(G.rx);
      out += '<path d="M ' + f(G.lx - G.er - 1.5) + ',' + f(G.ey - G.er * 0.62) + ' L ' + f(G.lx + G.er * 0.6) + ',' + f(G.ey - G.er * 1.02) + '" fill="none" ' + st + ' />';
      out += '<path d="M ' + f(G.rx + G.er + 1.5) + ',' + f(G.ey - G.er * 0.62) + ' L ' + f(G.rx - G.er * 0.6) + ',' + f(G.ey - G.er * 1.02) + '" fill="none" ' + st + ' />';
    } else if (mood === 'crowded') {
      out += angleEye(G.lx, 1) + angleEye(G.rx, -1);
    } else if (mood === 'stressed') {
      out += spiralEye(G.lx) + spiralEye(G.rx);
    } else if (mood === 'sick') {
      out += atEye(G.lx) + atEye(G.rx);
    } else if (mood === 'dead') {
      out += xEye(G.lx) + xEye(G.rx);
    } else if (mood === 'frozen' || mood === 'proud') {
      out += closedEye(G.lx, true) + closedEye(G.rx, true);
    } else {
      out += openEye(G.lx) + openEye(G.rx);
    }
    return out;
  }

  function blush(F, strong, color) {
    var s = F.s;
    var dx = Math.min(24 * s, F.halfW * 0.66);
    var rx = Math.min(7.2 * s, F.halfW * 0.25);
    var ry = rx * 0.62;
    var y = F.cy + 12.5 * s;
    // 腮红由体色推出来，保证在任何体色上都读得出是"粉"
    var bc = mix(color, '#ff5f7e', 0.72);
    var op = strong ? 0.82 : 0.60;
    return '<ellipse cx="' + f(F.cx - dx) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="' + bc + '" opacity="' + op + '" />' +
      '<ellipse cx="' + f(F.cx + dx) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="' + bc + '" opacity="' + op + '" />';
  }

  function mouth(mood, F) {
    var mx = F.cx, my = F.cy + 13 * F.s, s = F.s;
    var st = 'stroke="' + OUTLINE + '" stroke-width="' + f(Math.max(1.8, SW * 0.92)) + '" stroke-linecap="round" stroke-linejoin="round"';
    var w = 8 * s, dip = 13 * s;
    if (mood === 'hungry') { // 张开的波浪嘴
      return '<path d="M ' + f(mx - w) + ',' + f(my) + ' q ' + f(w * 0.5) + ',' + f(-3.4 * s) + ' ' + f(w) + ',0 q ' + f(w * 0.5) + ',' + f(3.4 * s) + ' ' + f(w) + ',0 q ' + f(-w) + ',' + f(11 * s) + ' ' + f(-w * 2) + ',0 Z" fill="' + MOUTH + '" ' + st + ' />';
    }
    if (mood === 'crowded' || mood === 'sick') { // 波浪线嘴
      return '<path d="M ' + f(mx - w * 0.72) + ',' + f(my + 1) + ' q ' + f(w * 0.36) + ',' + f(-3 * s) + ' ' + f(w * 0.72) + ',0 q ' + f(w * 0.36) + ',' + f(3 * s) + ' ' + f(w * 0.72) + ',0" fill="none" ' + st + ' />';
    }
    if (mood === 'stressed') { // 惊呆的圆嘴
      return '<ellipse cx="' + f(mx) + '" cy="' + f(my + 1) + '" rx="' + f(3.6 * s) + '" ry="' + f(4.2 * s) + '" fill="' + MOUTH + '" ' + st + ' />';
    }
    if (mood === 'dead') { // 一条平线
      return '<path d="M ' + f(mx - 5.4 * s) + ',' + f(my + 1.5) + ' L ' + f(mx + 5.4 * s) + ',' + f(my + 1.5) + '" fill="none" ' + st + ' />';
    }
    if (mood === 'frozen') { // 轻轻一笑
      return '<path d="M ' + f(mx - 5 * s) + ',' + f(my + 1) + ' Q ' + f(mx) + ',' + f(my + 4.6 * s) + ' ' + f(mx + 5 * s) + ',' + f(my + 1) + '" fill="none" ' + st + ' />';
    }
    if (mood === 'sleepy') { // 小小的 o
      return '<ellipse cx="' + f(mx) + '" cy="' + f(my + 1) + '" rx="' + f(3 * s) + '" ry="' + f(2.6 * s) + '" fill="' + MOUTH + '" ' + st + ' />';
    }
    // happy / proud：开口笑（半月的嘴）
    var ww = (mood === 'proud' ? 7 : 8) * s;
    return '<path d="M ' + f(mx - ww) + ',' + f(my - 1) + ' Q ' + f(mx) + ',' + f(my + dip) + ' ' + f(mx + ww) + ',' + f(my - 1) + ' Z" fill="' + MOUTH + '" ' + st + ' />';
  }

  /* ------------------------------------------------------------------ *
   * 6. 心情外挂件（读一眼就知道它怎么了）
   * ------------------------------------------------------------------ */
  function moodPre(mood, F, color, accent) { // 画在身体之上、脸之下
    var out = '';
    if (mood === 'proud') { // 头顶暖光
      out += '<ellipse cx="' + f(F.cx) + '" cy="' + f(F.cy - 24 * F.s) + '" rx="' + f(34 * F.s) + '" ry="' + f(15 * F.s) + '" fill="#f5c31c" opacity="0.22" />';
    }
    return out;
  }

  function moodPost(mood, F, color, accent) { // 画在最上层
    var out = '';
    var st = 'stroke="' + OUTLINE + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
    var i;
    if (mood === 'sleepy') { // 两个 z
      out += '<path d="M 90,20 L 100,20 L 90,30 L 100,30" fill="none" stroke="#8a7a63" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />';
      out += '<path d="M 101,9 L 108,9 L 101,16 L 108,16" fill="none" stroke="#8a7a63" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />';
    } else if (mood === 'hungry') { // 空碗
      out += '<path d="M 11,16 a 9,7.5 0 0 0 18,0 Z" fill="#ffd6a5" ' + st + ' />';
      out += '<path d="M 9.6,16 L 30.4,16" fill="none" stroke="' + OUTLINE + '" stroke-width="2.2" stroke-linecap="round" />';
    } else if (mood === 'crowded') { // 汗滴
      out += '<path d="M 96,20 C 96,26 101,28.5 101,32.5 C 101,36 98.6,38.5 96,38.5 C 93.4,38.5 91,36 91,32.5 C 91,28.5 96,26 96,20 Z" fill="#7ec8f2" ' + st + ' />';
    } else if (mood === 'stressed') { // 三道波浪
      var sq = [[95, 13], [20, 88], [99, 86]];
      for (i = 0; i < sq.length; i++) {
        out += '<path d="M ' + sq[i][0] + ',' + sq[i][1] + ' q 4,3.2 0,6.4 q -4,3.2 0,6.4" fill="none" stroke="#e0a03a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />';
      }
    } else if (mood === 'sick') { // 三只小菌
      var gm = [[20, 90], [99, 24], [97, 86]];
      for (i = 0; i < gm.length; i++) {
        var gx = gm[i][0], gy = gm[i][1];
        out += '<circle cx="' + gx + '" cy="' + gy + '" r="3.4" fill="#8fa87a" stroke="#5f7a4e" stroke-width="1.8" />';
        out += '<path d="M ' + (gx - 5.4) + ',' + (gy - 3) + ' L ' + (gx - 2.6) + ',' + (gy - 1.2) +
          ' M ' + (gx + 5.4) + ',' + (gy - 3) + ' L ' + (gx + 2.6) + ',' + (gy - 1.2) +
          ' M ' + (gx - 5.4) + ',' + (gy + 3) + ' L ' + (gx - 2.6) + ',' + (gy + 1.2) +
          ' M ' + (gx + 5.4) + ',' + (gy + 3) + ' L ' + (gx + 2.6) + ',' + (gy + 1.2) +
          '" fill="none" stroke="#5f7a4e" stroke-width="1.8" stroke-linecap="round" />';
      }
    } else if (mood === 'frozen') { // 三片冰晶
      var cr = [[20, 20], [100, 24], [18, 90]];
      for (i = 0; i < cr.length; i++) {
        var cx = cr[i][0], cy = cr[i][1], L = 7;
        out += '<path d="M ' + cx + ',' + (cy - L) + ' L ' + cx + ',' + (cy + L) +
          ' M ' + (cx - L * 0.87) + ',' + (cy - L * 0.5) + ' L ' + (cx + L * 0.87) + ',' + (cy + L * 0.5) +
          ' M ' + (cx - L * 0.87) + ',' + (cy + L * 0.5) + ' L ' + (cx + L * 0.87) + ',' + (cy - L * 0.5) +
          '" fill="none" stroke="#7ec8f2" stroke-width="2.4" stroke-linecap="round" />';
        out += '<circle cx="' + cx + '" cy="' + cy + '" r="1.7" fill="#bfe4f7" />';
      }
    } else if (mood === 'dead') { // 头顶光环
      out += '<ellipse cx="60" cy="13" rx="17" ry="5.6" fill="#f5c31c" opacity="0.25" />';
      out += '<ellipse cx="60" cy="13" rx="17" ry="5.6" fill="none" stroke="#f5c31c" stroke-width="3.4" />';
    } else if (mood === 'proud') { // 三颗闪光
      var sp = [[22, 20], [100, 26], [97, 88]];
      for (i = 0; i < sp.length; i++) {
        var px = sp[i][0], py = sp[i][1], R = 7;
        out += '<path d="M ' + px + ',' + (py - R) + ' Q ' + (px + 1.5) + ',' + (py - 1.5) + ' ' + (px + R) + ',' + py +
          ' Q ' + (px + 1.5) + ',' + (py + 1.5) + ' ' + px + ',' + (py + R) +
          ' Q ' + (px - 1.5) + ',' + (py + 1.5) + ' ' + (px - R) + ',' + py +
          ' Q ' + (px - 1.5) + ',' + (py - 1.5) + ' ' + px + ',' + (py - R) + ' Z" fill="#f5c31c" ' + st + ' />';
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 7. 配件（每个细胞系的辨识度来源；都不遮眼睛）
   * ------------------------------------------------------------------ */
  function accessory(kind, F, color, accent) {
    var G = eyeGeom(F), out = '';
    var st = 'stroke="' + OUTLINE + '" stroke-width="' + SW + '" stroke-linecap="round" stroke-linejoin="round"';
    if (kind === 'bow') {
      out += '<path d="M 88,24 C 78,12 68,14 70,24 C 68,34 78,36 88,24 Z" fill="#e05a5a" ' + st + ' />';
      out += '<path d="M 88,24 C 98,12 107,14 105,24 C 107,34 98,36 88,24 Z" fill="#e05a5a" ' + st + ' />';
      out += '<circle cx="88" cy="24" r="4.2" fill="#f28ba8" ' + st + ' />';
    } else if (kind === 'glasses') {
      var r = G.er + 3.6;
      out += '<circle cx="' + f(G.lx) + '" cy="' + f(G.ey) + '" r="' + f(r) + '" fill="none" stroke="#5a4634" stroke-width="2.6" />';
      out += '<circle cx="' + f(G.rx) + '" cy="' + f(G.ey) + '" r="' + f(r) + '" fill="none" stroke="#5a4634" stroke-width="2.6" />';
      out += '<path d="M ' + f(G.lx + r) + ',' + f(G.ey) + ' Q 60,' + f(G.ey - 3.4) + ' ' + f(G.rx - r) + ',' + f(G.ey) + '" fill="none" stroke="#5a4634" stroke-width="2.6" stroke-linecap="round" />';
      out += '<path d="M ' + f(G.lx - r) + ',' + f(G.ey - 1) + ' L ' + f(F.cx - F.halfW * 0.94) + ',' + f(G.ey - 4) + '" fill="none" stroke="#5a4634" stroke-width="2.6" stroke-linecap="round" />';
      out += '<path d="M ' + f(G.rx + r) + ',' + f(G.ey - 1) + ' L ' + f(F.cx + F.halfW * 0.94) + ',' + f(G.ey - 4) + '" fill="none" stroke="#5a4634" stroke-width="2.6" stroke-linecap="round" />';
    } else if (kind === 'cap') {
      out += '<path d="M 34,29 A 26,21 0 0 1 86,29 Z" fill="#7ec8f2" ' + st + ' />';
      out += '<path d="M 84,26 Q 105,25 106,32 Q 106,36 98,36 L 84,33 Z" fill="#5aa8dd" ' + st + ' />';
      out += '<circle cx="60" cy="9" r="3.4" fill="#5aa8dd" ' + st + ' />';
    } else if (kind === 'headphones') {
      out += '<path d="M 30,44 C 30,12 90,12 90,44" fill="none" stroke="' + OUTLINE + '" stroke-width="7.6" stroke-linecap="round" />';
      out += '<path d="M 30,44 C 30,12 90,12 90,44" fill="none" stroke="#7ec8f2" stroke-width="4.2" stroke-linecap="round" />';
      out += '<rect x="21" y="36" width="15" height="21" rx="7.5" fill="#f28ba8" ' + st + ' />';
      out += '<rect x="84" y="36" width="15" height="21" rx="7.5" fill="#f28ba8" ' + st + ' />';
    } else if (kind === 'crown') {
      out += '<path d="M 40,24 L 45,8 L 54,19 L 60,6 L 66,19 L 75,8 L 80,24 Z" fill="#f5c31c" ' + st + ' />';
      out += '<circle cx="45" cy="10" r="2.4" fill="#e05a5a" />';
      out += '<circle cx="60" cy="8" r="2.4" fill="#e05a5a" />';
      out += '<circle cx="75" cy="10" r="2.4" fill="#e05a5a" />';
    } else if (kind === 'leaf') {
      out += '<path d="M 60,26 C 60,17 60,12 60,7" fill="none" stroke="#6fba2c" stroke-width="3" stroke-linecap="round" />';
      out += '<path d="M 60,16 C 49,16 44,9 46,4 C 56,4 60,9 60,16 Z" fill="#b7e07a" ' + st + ' />';
      out += '<path d="M 60,16 C 71,16 76,9 74,4 C 64,4 60,9 60,16 Z" fill="#b7e07a" ' + st + ' />';
    } else if (kind === 'flask') {
      out += '<path d="M 89,66 L 98,66 L 98,78 L 104,90 Q 106,95 100,95 L 87,95 Q 81,95 83,90 L 89,78 Z" fill="#bfe4f7" ' + st + ' />';
      out += '<path d="M 86,87 L 101,87" fill="none" stroke="#19c8b9" stroke-width="4.4" stroke-linecap="round" />';
    } else if (kind === 'star') {
      out += '<path d="M 29,18 L 32,26 L 40,27 L 34,32 L 36,40 L 29,36 L 22,40 L 24,32 L 18,27 L 26,26 Z" fill="#f5c31c" ' + st + ' />';
      out += '<circle cx="29" cy="29" r="2" fill="currentColor" />';
    } else if (kind === 'bandage') {
      var b = MORPH_bandage(F);
      out += '<g transform="rotate(' + f(b.r) + ' ' + f(b.x) + ' ' + f(b.y) + ')">';
      out += '<rect x="' + f(b.x - 14) + '" y="' + f(b.y - 6.5) + '" width="28" height="13" rx="6.5" fill="#ffd6a5" ' + st + ' />';
      out += '<circle cx="' + f(b.x - 6) + '" cy="' + f(b.y) + '" r="1.5" fill="#c9a97e" />';
      out += '<circle cx="' + f(b.x) + '" cy="' + f(b.y) + '" r="1.5" fill="#c9a97e" />';
      out += '<circle cx="' + f(b.x + 6) + '" cy="' + f(b.y) + '" r="1.5" fill="#c9a97e" />';
      out += '</g>';
    } else if (kind === 'scarf') {
      var sc = MORPH_scarf(F), x0 = F.cx - sc.w / 2, x1 = F.cx + sc.w / 2, y0 = sc.y;
      out += '<path d="M ' + f(x0) + ',' + f(y0) + ' Q ' + f(F.cx) + ',' + f(y0 + 9) + ' ' + f(x1) + ',' + f(y0) +
        ' L ' + f(x1) + ',' + f(y0 + 8) + ' Q ' + f(F.cx) + ',' + f(y0 + 17) + ' ' + f(x0) + ',' + f(y0 + 8) + ' Z" fill="#e05a5a" ' + st + ' />';
      out += '<circle cx="' + f(x1 - 6) + '" cy="' + f(y0 + 9) + '" r="4.6" fill="#f28ba8" ' + st + ' />';
      out += '<path d="M ' + f(x1 - 6) + ',' + f(y0 + 13) + ' L ' + f(x1 - 2) + ',' + f(y0 + 24) + ' L ' + f(x1 - 10) + ',' + f(y0 + 21) + ' Z" fill="#e05a5a" ' + st + ' />';
    } else if (kind === 'goggles') {
      out += '<g transform="rotate(-8 60 22)">';
      out += '<rect x="37" y="13" width="21" height="17" rx="7.5" fill="#bfe4f7" ' + st + ' />';
      out += '<rect x="62" y="13" width="21" height="17" rx="7.5" fill="#bfe4f7" ' + st + ' />';
      out += '<path d="M 58,21 L 62,21" fill="none" stroke="' + OUTLINE + '" stroke-width="2.6" stroke-linecap="round" />';
      out += '<path d="M 37,20 L 27,25 M 83,20 L 93,25" fill="none" stroke="' + OUTLINE + '" stroke-width="2.6" stroke-linecap="round" />';
      out += '</g>';
    }
    return out;
  }
  /* 绷带 / 围巾的锚点（按形态硬编码，避免跑到身体外） */
  function MORPH_bandage(F) { return { x: F._b ? F._b.x : 76, y: F._b ? F._b.y : 74, r: F._b ? F._b.r : -20 }; }
  function MORPH_scarf(F) { return { y: F._s ? F._s.y : 70, w: F._s ? F._s.w : 60 }; }

  /* ------------------------------------------------------------------ *
   * 8. 组装角色
   * ------------------------------------------------------------------ */
  function bodyShapes(m, color) {
    return renderShapes(m.body, paint(color, OUTLINE, SW));
  }
  function nucleusShapes(m, color) {
    var nf = darken(color, 0.28);
    return renderShapes(m.nucleus, paint(nf, null, 0, 'opacity="0.5"'));
  }

  function coreGroup(m, morphName, color, accent, mood, sw, opts) {
    var F = m.face;
    F = { cx: F.cx, cy: F.cy, s: F.s, halfW: m.halfW, _b: m.bandage, _s: m.scarf };
    var out = '';
    out += bodyShapes(m, color);
    out += nucleusShapes(m, color);
    out += moodPre(mood, F, color, accent);
    out += accessory(opts.accessory, F, color, accent);
    out += blush(F, mood === 'proud', color);
    out += eyes(mood, F, sw);
    out += mouth(mood, F);
    if (opts.accessory === 'glasses') { out += accessory('glasses', F, color, accent); }
    return out;
  }

  function character(opts) {
    opts = opts || {};
    var morphName = pick(opts.morphology, MORPHOLOGIES, 'epithelial');
    var m = MORPH[morphName];
    var mood = pick(opts.mood, MOODS, 'happy');
    var color = moodColor(normHex(opts.color, DEFAULT_COLOR), mood);
    var accent = normHex(opts.accent, lighten(normHex(opts.color, DEFAULT_COLOR), 0.42));
    var size = clamp(num(opts.size, VB), 16, 4096);
    var accessoryName = pick(opts.accessory, ACCESSORIES, 'none');
    var seed = Math.floor(num(opts.seed, 1));
    var showShadow = opts.showShadow === undefined ? true : !!opts.showShadow;
    var label = (opts.label === null || opts.label === undefined || opts.label === '') ? null : String(opts.label);
    var F = m.face;

    var inner = '';
    if (showShadow) {
      inner += '<ellipse cx="' + f(F.cx) + '" cy="' + f(Math.min(m.bottom + 6, 96)) + '" rx="' + f(m.halfW * 0.82) +
        '" ry="5.5" fill="' + OUTLINE + '" opacity="0.13" />';
    }
    var core = coreGroup(m, morphName, color, accent, mood, SW, { accessory: accessoryName });
    if (mood === 'crowded') { // 被挤扁
      core = '<g transform="translate(-4.2,7.84) scale(1.07,0.86)">' + core + '</g>';
    }
    inner += core;
    inner += moodPost(mood, F, color, accent);
    if (label) { inner += labelTag(label); }

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VB + ' ' + VB +
      '" width="' + f(size) + '" height="' + f(size) + '" role="img">' + inner + '</svg>';
    void seed; void accent;
    return svg;
  }

  function labelTag(label) {
    var fs = 11;
    var inner = labelWidth(label, fs);
    var maxInner = 100;
    if (inner > maxInner) { fs = Math.max(7, fs * (maxInner / inner)); inner = labelWidth(label, fs); }
    var w = clamp(inner + 16, 34, 112);
    var x = 60 - w / 2, y = 100, h = 17;
    return '<rect x="' + f(x) + '" y="' + y + '" width="' + f(w) + '" height="' + h + '" rx="' + f(h / 2) + '" fill="' + CREAM + '" stroke="' + OUTLINE + '" stroke-width="2" />' +
      '<text x="60" y="' + (y + 12.2) + '" text-anchor="middle" font-family="Nunito, &apos;Segoe UI&apos;, system-ui, -apple-system, sans-serif" font-size="' + f(fs) +
      '" font-weight="700" fill="' + OUTLINE + '">' + esc(label) + '</text>';
  }
  function labelWidth(s, fs) {
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      w += (c > 0x2e80) ? fs : fs * 0.56;
    }
    return w;
  }

  function face(opts) {
    opts = opts || {};
    var morphName = pick(opts.morphology, MORPHOLOGIES, 'epithelial');
    var m = MORPH[morphName];
    var mood = pick(opts.mood, MOODS, 'happy');
    var color = moodColor(normHex(opts.color, DEFAULT_COLOR), mood);
    var accent = normHex(opts.accent, lighten(normHex(opts.color, DEFAULT_COLOR), 0.42));
    var size = clamp(num(opts.size, 48), 12, 2048);
    var accessoryName = pick(opts.accessory, ACCESSORIES, 'none');
    var inner = coreGroup(m, morphName, color, accent, mood, SW, { accessory: accessoryName });
    inner += moodPost(mood, m.face, color, accent);
    void accent;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + FACE_VB + '" width="' + f(size) + '" height="' + f(size) + '" role="img">' + inner + '</svg>';
  }

  /* ------------------------------------------------------------------ *
   * 9. divider()：分裂中的细胞（两叶 + 缢缩）
   *    外轮廓 = 两个交叠圆的并集，用两段大弧精确表达，随 progress 连续变形
   * ------------------------------------------------------------------ */
  var DIV = {
    epithelial: { sx: 1.00, sy: 1.00, r: 27 },
    fibroblast: { sx: 1.14, sy: 0.82, r: 26 },
    lymphoblast: { sx: 1.00, sy: 1.00, r: 29 },
    monocyte: { sx: 1.04, sy: 1.02, r: 29 },
    neuron: { sx: 1.00, sy: 1.00, r: 24 },
    colony: { sx: 0.94, sy: 0.94, r: 23 },
    spindle: { sx: 1.20, sy: 0.74, r: 25 }
  };

  function divider(opts) {
    opts = opts || {};
    var morphName = pick(opts.morphology, MORPHOLOGIES, 'epithelial');
    var d = DIV[morphName] || DIV.epithelial;
    var mood = 'happy';
    var color = moodColor(normHex(opts.color, DEFAULT_COLOR), mood);
    var accent = normHex(opts.accent, lighten(normHex(opts.color, DEFAULT_COLOR), 0.42));
    var size = clamp(num(opts.size, VB), 16, 4096);
    var p = clamp(num(opts.progress, 0.5), 0, 1);
    var seed = Math.floor(num(opts.seed, 1));
    var rnd = rng(seed);
    void rnd;

    var cy = 56, R = d.r, D = 8 + 18 * p;
    var hh = Math.sqrt(Math.max(1, R * R - D * D));
    var y1 = cy - hh, y2 = cy + hh;
    var body = 'M 60,' + f(y1) + ' A ' + f(R) + ',' + f(R) + ' 0 1 1 60,' + f(y2) +
      ' A ' + f(R) + ',' + f(R) + ' 0 1 1 60,' + f(y1) + ' Z';

    var st = 'stroke="' + OUTLINE + '" stroke-width="' + SW + '" stroke-linejoin="round" stroke-linecap="round"';
    var inner = '';
    inner += '<path d="' + body + '" fill="' + color + '" ' + st + ' />';
    // 两个核
    inner += '<ellipse cx="' + f(60 - D) + '" cy="' + f(cy) + '" rx="' + f(R * 0.42) + '" ry="' + f(R * 0.34) +
      '" fill="' + darken(color, 0.28) + '" opacity="0.45" />';
    inner += '<ellipse cx="' + f(60 + D) + '" cy="' + f(cy) + '" rx="' + f(R * 0.42) + '" ry="' + f(R * 0.34) +
      '" fill="' + darken(color, 0.28) + '" opacity="0.45" />';
    // 脸：随两叶分开
    var edx = 7 + D * 0.55, er = 8.5 - 1.5 * p, ey = cy - 2;
    var gs = 1 - 0.12 * p;
    inner += '<ellipse cx="' + f(60 - edx - 9) + '" cy="' + f(cy + 2) + '" rx="' + f(6 * gs) + '" ry="' + f(3.6 * gs) + '" fill="' + BLUSH + '" opacity="0.55" />';
    inner += '<ellipse cx="' + f(60 + edx + 9) + '" cy="' + f(cy + 2) + '" rx="' + f(6 * gs) + '" ry="' + f(3.6 * gs) + '" fill="' + BLUSH + '" opacity="0.55" />';
    var lx = 60 - edx, rx2 = 60 + edx;
    inner += '<circle cx="' + f(lx) + '" cy="' + f(ey) + '" r="' + f(er) + '" fill="#ffffff" stroke="' + OUTLINE + '" stroke-width="' + SW + '" />';
    inner += '<circle cx="' + f(rx2) + '" cy="' + f(ey) + '" r="' + f(er) + '" fill="#ffffff" stroke="' + OUTLINE + '" stroke-width="' + SW + '" />';
    inner += '<circle cx="' + f(lx) + '" cy="' + f(ey + er * 0.18) + '" r="' + f(er * 0.48) + '" fill="' + INK + '" />';
    inner += '<circle cx="' + f(rx2) + '" cy="' + f(ey + er * 0.18) + '" r="' + f(er * 0.48) + '" fill="' + INK + '" />';
    inner += '<circle cx="' + f(lx - er * 0.2) + '" cy="' + f(ey - er * 0.2) + '" r="' + f(er * 0.18) + '" fill="#ffffff" />';
    inner += '<circle cx="' + f(rx2 - er * 0.2) + '" cy="' + f(ey - er * 0.2) + '" r="' + f(er * 0.18) + '" fill="#ffffff" />';
    var my = cy + hh * 0.45;
    inner += '<path d="M ' + f(60 - 4.5 * gs) + ',' + f(my) + ' Q 60,' + f(my + 5.5 * gs) + ' ' + f(60 + 4.5 * gs) + ',' + f(my) + ' Z" fill="' + MOUTH + '" stroke="' + OUTLINE + '" stroke-width="' + f(SW * 0.9) + '" stroke-linejoin="round" />';

    var core = '<g transform="translate(60,56) scale(' + f(d.sx) + ',' + f(d.sy) + ') translate(-60,-56)">' + inner + '</g>';
    void accent;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VB + ' ' + VB + '" width="' + f(size) + '" height="' + f(size) + '" role="img">' + core + '</svg>';
  }

  /* ------------------------------------------------------------------ *
   * 10. population()：一群细胞铺满一个圆角矩形区域
   *     网格抖动散布 + 确定性随机；硬上限 220 个形状；无 id、无 clipPath
   * ------------------------------------------------------------------ */
  var SHAPE_CAP = 220;

  function population(opts) {
    opts = opts || {};
    var w = Math.round(clamp(num(opts.w, 120), 8, 4096));
    var h = Math.round(clamp(num(opts.h, 80), 8, 4096));
    var conf = clamp(num(opts.confluence, 0.5), 0, 1);
    var radius = clamp(num(opts.radius, 12), 0, Math.min(w, h) / 2);
    var color = normHex(opts.color, DEFAULT_COLOR);
    var accent = normHex(opts.accent, lighten(color, 0.42));
    var morphName = pick(opts.morphology, MORPHOLOGIES, 'epithelial');
    var mood = pick(opts.mood, MOODS, 'happy');
    var seed = Math.floor(num(opts.seed, 1));
    var sick = !!opts.sick;
    var tintOn = opts.confluentTint === undefined ? true : !!opts.confluentTint;
    var rnd = rng(seed);

    var bodyColor = moodColor(color, mood);
    var variants = [bodyColor, lighten(bodyColor, 0.13), mix(bodyColor, darken(bodyColor, 0.2), 0.55)];
    var weight = [0.6, 0.25, 0.15];

    // 容量：cellRadius ≈ 9 按区域缩放
    var scale = clamp(Math.sqrt(w * h) / 200, 0.55, 2.2);
    var cellR = 9 * scale;
    var capacity = Math.floor((w * h) / (Math.pow(2 * cellR, 2) * 1.55));
    capacity = Math.max(1, capacity);
    if (capacity > SHAPE_CAP) { // 区域太大 → 放大细胞，仍能铺满
      cellR *= Math.sqrt(capacity / SHAPE_CAP);
      capacity = SHAPE_CAP;
    }
    var count = clamp(Math.round(conf * capacity), 0, SHAPE_CAP);

    var showFaces = opts.showFaces === undefined ? (count > 0 && count <= 24) : !!opts.showFaces;
    if (showFaces && (cellR < 6 || count * 4 > SHAPE_CAP)) { showFaces = false; }
    var wantGlint = !showFaces && count > 0 && count <= 40;

    var out = '';
    // 圆角矩形内缩，保证细胞不越界（免去 clipPath）
    var margin = cellR * 0.85;
    var step = Math.sqrt((w * h) / capacity);
    var cols = Math.max(1, Math.round(w / step));
    var rows = Math.max(1, Math.round(h / step));
    var sx = w / cols, sy = h / rows;
    var slots = [];
    for (var iy = 0; iy < rows; iy++) {
      for (var ix = 0; ix < cols; ix++) {
        var px = (ix + 0.5) * sx, py = (iy + 0.5) * sy;
        var nx = (px - w / 2) / (w / 2), ny = (py - h / 2) / (h / 2);
        slots.push({ x: px, y: py, d: nx * nx + ny * ny, i: slots.length });
      }
    }
    slots.sort(function (a, b) { return (a.d - b.d) || (a.i - b.i); }); // 由中心向外生长

    var jit = sick ? 0.56 : 0.40;
    var n = Math.min(count, slots.length);
    for (var k = 0; k < n; k++) {
      var s0 = slots[k];
      var x = s0.x + (rnd() - 0.5) * sx * jit;
      var y = s0.y + (rnd() - 0.5) * sy * jit;
      var cr = cellR * (0.86 + rnd() * 0.26);
      var ang = rnd() * 180;
      var fit = fitRounded(x, y, w, h, radius, margin);
      var v = rnd(), fill = variants[v < weight[0] ? 0 : (v < weight[0] + weight[1] ? 1 : 2)];
      out += crowdShape(morphName, fit[0], fit[1], cr, ang, fill);
      if (wantGlint) {
        out += '<ellipse cx="' + f(fit[0] - cr * 0.32) + '" cy="' + f(fit[1] - cr * 0.34) + '" rx="' + f(cr * 0.30) +
          '" ry="' + f(cr * 0.20) + '" fill="' + accent + '" opacity="0.55" />';
      } else if (showFaces) {
        out += crowdFace(morphName, mood, fit[0], fit[1], cr, rnd);
      }
    }
    if (sick) { // 几粒灰黑小点 + 松散感
      for (var q = 0; q < 6; q++) {
        out += '<circle cx="' + f(rnd() * w) + '" cy="' + f(rnd() * h) + '" r="' + f(Math.max(1.2, cellR * 0.2)) +
          '" fill="#6b6357" opacity="0.72" />';
      }
    }
    if (tintOn && conf > 0.55) { // 高汇合度：一层柔和的密度色
      var op = ((conf - 0.55) / 0.45) * 0.13;
      out += '<rect x="0" y="0" width="' + w + '" height="' + h + '" rx="' + f(radius) + '" fill="' + OUTLINE + '" opacity="' + r2(op) + '" />';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img">' + out + '</svg>';
  }

  function fitRounded(x, y, w, h, r, m) {
    var x0 = m, x1 = w - m, y0 = m, y1 = h - m;
    if (x1 < x0) { x0 = x1 = w / 2; }
    if (y1 < y0) { y0 = y1 = h / 2; }
    x = clamp(x, x0, x1); y = clamp(y, y0, y1);
    var rr = Math.max(0, r - m);
    if (rr <= 0.01) { return [x, y]; }
    var cx0 = x0 + rr, cx1 = x1 - rr, cy0 = y0 + rr, cy1 = y1 - rr;
    var ccx = null, ccy = null;
    if (x < cx0) { ccx = cx0; } else if (x > cx1) { ccx = cx1; }
    if (y < cy0) { ccy = cy0; } else if (y > cy1) { ccy = cy1; }
    if (ccx === null || ccy === null) { return [x, y]; }
    var dx = x - ccx, dy = y - ccy, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd <= rr || dd === 0) { return [x, y]; }
    return [ccx + dx / dd * rr, ccy + dy / dd * rr];
  }

  function crowdShape(morph, x, y, r, ang, fill) {
    var sw = r < 6 ? 1.6 : 2.1;
    var attrs = paint(fill, OUTLINE, sw);
    var rot = ' transform="rotate(' + f(ang) + ' ' + f(x) + ' ' + f(y) + ')"';
    if (morph === 'fibroblast') {
      return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(r * 1.42) + '" ry="' + f(r * 0.64) + '"' + rot + ' ' + attrs + ' />';
    }
    if (morph === 'spindle') {
      return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(r * 1.7) + '" ry="' + f(r * 0.5) + '"' + rot + ' ' + attrs + ' />';
    }
    if (morph === 'monocyte') {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * 1.06) + '" ' + attrs + ' />';
    }
    if (morph === 'neuron') {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * 0.9) + '" ' + attrs + ' />';
    }
    if (morph === 'colony') {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * 1.04) + '" ' + attrs + ' />';
    }
    if (morph === 'lymphoblast') {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '" ' + attrs + ' />';
    }
    // 上皮：圆角方块 = 鹅卵石
    var rx = r * 0.62;
    return '<rect x="' + f(x - r * 0.94) + '" y="' + f(y - r * 0.9) + '" width="' + f(r * 1.88) + '" height="' + f(r * 1.8) +
      '" rx="' + f(rx) + '"' + rot + ' ' + attrs + ' />';
  }

  function crowdFace(morph, mood, x, y, r, rnd) {
    var dr = Math.max(1.1, r * 0.17);
    var ex = r * 0.34, ey = y - r * 0.12;
    var sw = Math.max(1.2, r * 0.13);
    var st = 'stroke="' + INK + '" stroke-width="' + f(sw) + '" stroke-linecap="round" stroke-linejoin="round"';
    var out = '';
    if (mood === 'sleepy' || mood === 'frozen') { // 眯眼
      out += '<path d="M ' + f(x - ex - dr) + ',' + f(ey) + ' q ' + f(dr) + ',' + f(-dr * 1.5) + ' ' + f(dr * 2) + ',0' +
        ' M ' + f(x + ex - dr) + ',' + f(ey) + ' q ' + f(dr) + ',' + f(-dr * 1.5) + ' ' + f(dr * 2) + ',0" fill="none" ' + st + ' />';
    } else if (mood === 'sick' || mood === 'dead' || mood === 'crowded' || mood === 'stressed' || mood === 'hungry') {
      out += '<path d="M ' + f(x - ex - dr) + ',' + f(ey - dr * 0.7) + ' L ' + f(x - ex + dr) + ',' + f(ey + dr * 0.7) +
        ' M ' + f(x - ex + dr) + ',' + f(ey - dr * 0.7) + ' L ' + f(x - ex - dr) + ',' + f(ey + dr * 0.7) + '" fill="none" ' + st + ' />';
      out += '<path d="M ' + f(x + ex - dr) + ',' + f(ey - dr * 0.7) + ' L ' + f(x + ex + dr) + ',' + f(ey + dr * 0.7) +
        ' M ' + f(x + ex + dr) + ',' + f(ey - dr * 0.7) + ' L ' + f(x + ex - dr) + ',' + f(ey + dr * 0.7) + '" fill="none" ' + st + ' />';
    } else { // happy / proud：点眼 + 笑
      out += '<circle cx="' + f(x - ex) + '" cy="' + f(ey) + '" r="' + f(dr) + '" fill="' + INK + '" />';
      out += '<circle cx="' + f(x + ex) + '" cy="' + f(ey) + '" r="' + f(dr) + '" fill="' + INK + '" />';
      out += '<path d="M ' + f(x - dr * 1.5) + ',' + f(y + r * 0.32) + ' q ' + f(dr * 1.5) + ',' + f(dr * 1.7) + ' ' + f(dr * 3) + ',0" fill="none" ' + st + ' />';
    }
    void rnd;
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 11. 导出
   * ------------------------------------------------------------------ */
  CC.Art.cells = {
    MORPHOLOGIES: MORPHOLOGIES.slice(),
    MOODS: MOODS.slice(),
    ACCESSORIES: ACCESSORIES.slice(),
    PALETTE: PALETTE.slice(),
    OUTLINE: OUTLINE,
    character: character,
    face: face,
    population: population,
    divider: divider,
    rng: rng
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
