/* =============================================================================
 * 细胞小屋 · Cell Cottage — js/art/room.js
 * 房间美术：实验室背景 / 12 件家具 / 培养箱内部 / 小装饰道具。
 * 传统脚本（无模块、无构建、无外部文件），所有函数返回内联 SVG 字符串。
 *
 * 硬约束：不写 <style>、不写 id="…"、不写 <filter>、不 fetch、不联网。
 * 全部用平涂 + 半透明叠层伪造柔和感；描边暖棕 #794f27（绝不用纯黑）。
 *
 * 坐标系说明：家具不是全部正方形。每件家具用自己的 viewBox（见 FURN[key].vb），
 * 并配套 furnitureAspect(key) 返回 [w,h] 比例，宿主按该比例开按钮盒子即可
 * 满铺无留白。返回的 <svg> width=opts.width，height 由比例算出。
 * ========================================================================== */
(function () {
  'use strict';

  var CC = (window.CC = window.CC || {});
  CC.Art = CC.Art || {};

  /* ---------------------------------------------------------------- tokens */
  var OUTLINE = '#794f27';
  var CREAM   = '#f8f8f0';
  var CARD    = 'rgb(247,243,223)';
  var TEAL    = '#19c8b9';
  var GREEN   = '#6fba2c';
  var YELLOW  = '#f5c31c';
  var RED     = '#e05a5a';
  var TEXT    = '#725d42';
  var PINK    = '#f28ba8';
  var SHADOW  = 'rgba(61,52,40,.10)';
  var FONT    = "Nunito, 'Segoe UI', system-ui, sans-serif";

  /* --------------------------------------------------------------- helpers */
  function el(name, a, inner) {
    var s = '<' + name, k, v;
    if (a) {
      for (k in a) {
        v = a[k];
        if (v === null || v === undefined || v === false || v === '') continue;
        s += ' ' + k + '="' + v + '"';
      }
    }
    if (inner === undefined || inner === null || inner === '') return s + '/>';
    return s + '>' + inner + '</' + name + '>';
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function wrap(vbW, vbH, w, h, inner, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vbW + ' ' + vbH +
      '" width="' + w + '" height="' + h + '"' + (extra || '') + '>' + inner + '</svg>';
  }
  function txt(x, y, str, size, fill, anchor, weight, op) {
    return el('text', {
      x: x, y: y, 'text-anchor': anchor || 'middle', 'font-family': FONT, 'font-size': size,
      'font-weight': weight || 700, fill: fill, opacity: op
    }, esc(str));
  }
  function rr(x, y, w, h, r, fill, stroke, sw, op) {
    return el('rect', { x: x, y: y, width: w, height: h, rx: r, fill: fill, stroke: stroke, 'stroke-width': sw, opacity: op });
  }
  function shadow(cx, cy, rx, ry) {
    return el('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, fill: SHADOW });
  }
  function line(d, stroke, sw, op, transform) {
    return el('path', { d: d, fill: 'none', stroke: stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op, transform: transform });
  }
  /* 小锥形瓶（颈 + 斜肩 + 平底），bx = 底部中心 x，y = 瓶口 y，h = 总高 */
  function flaskD(bx, y, w, h) {
    var nw = w * 0.3, dx = (w * 0.68 - nw) / 2, h1 = h * 0.3;
    return 'M' + (bx - nw / 2) + ' ' + y + 'v' + h1 + 'l' + (-dx) + ' ' + (h - h1) +
      'h' + (w * 0.68) + 'l' + (-dx) + ' ' + (-(h - h1)) + 'v' + (-h1);
  }
  function tinyFlask(bx, y, w, h, liquid) {
    var nw = w * 0.3, h1 = h * 0.3;
    var s = el('path', { d: flaskD(bx, y, w, h), fill: 'rgba(255,255,255,.5)', stroke: OUTLINE, 'stroke-width': 2.3, 'stroke-linejoin': 'round' });
    if (liquid) {
      s += el('path', {
        d: 'M' + (bx - w * 0.29) + ' ' + (y + h * 0.62) + 'h' + (w * 0.58) + 'l' + (w * 0.05) + ' ' + (h * 0.26) +
           'h' + (-w * 0.68) + 'z',
        fill: liquid, opacity: .75
      });
    }
    s += el('path', { d: 'M' + (bx - nw / 2 - 1.6) + ' ' + y + 'h' + (nw + 3.2), stroke: OUTLINE, 'stroke-width': 2.3, 'stroke-linecap': 'round' });
    return s;
  }
  /* 小试剂瓶，bx = 中心 x，y = 瓶底 y，w/h 尺寸 */
  function tinyBottle(bx, y, w, h, cap, liquid) {
    var bw = w * 0.78, nw = w * 0.3;
    var s = el('path', {
      d: 'M' + (bx - bw / 2) + ' ' + y + 'V' + (y - h * 0.66) + 'l' + (bw * 0.22) + ' ' + (-h * 0.16) +
         'v' + (-h * 0.12) + 'h' + (bw * 0.56) + 'v' + (h * 0.12) + 'l' + (bw * 0.22) + ' ' + (h * 0.16) + 'V' + y + 'z',
      fill: 'rgba(255,255,255,.5)', stroke: OUTLINE, 'stroke-width': 2.3, 'stroke-linejoin': 'round'
    });
    if (liquid) s += el('rect', { x: bx - bw / 2 + 1.4, y: y - h * 0.4, width: bw - 2.8, height: h * 0.36, rx: 2, fill: liquid, opacity: .75 });
    s += el('rect', { x: bx - nw / 2, y: y - h - 1, width: nw, height: h * 0.12, rx: 2, fill: cap || TEAL, stroke: OUTLINE, 'stroke-width': 2 });
    return s;
  }
  /* 叶片 */
  function leaf(x, y, rot, rx, ry, color) {
    return el('ellipse', {
      cx: x, cy: y, rx: rx, ry: ry, fill: color, stroke: OUTLINE, 'stroke-width': 3,
      transform: 'rotate(' + rot + ' ' + x + ' ' + y + ')'
    });
  }
  function sparkle(x, y, r, color) {
    return el('path', {
      d: 'M' + x + ' ' + (y - r) + 'l' + (r * 0.28) + ' ' + (r * 0.72) + ' ' + (r * 0.72) + ' ' + (r * 0.28) +
         'l' + (-r * 0.72) + ' ' + (r * 0.28) + 'l' + (-r * 0.28) + ' ' + (r * 0.72) + 'l' + (-r * 0.28) + ' ' + (-r * 0.72) +
         'l' + (-r * 0.72) + ' ' + (-r * 0.28) + 'l' + (r * 0.72) + ' ' + (-r * 0.28) + 'z',
      fill: color, stroke: OUTLINE, 'stroke-width': 1.8, 'stroke-linejoin': 'round'
    });
  }

  /* ------------------------------------------------------------- 主题调色板 */
  var PAL = {
    day: {
      wall: '#f8f8f0', wallShade: 'rgba(61,52,40,.045)', wainscot: '#f2ecda', tile: 'rgba(121,79,39,.10)',
      rail: '#dcc3a0', railLine: 'rgba(121,79,39,.32)', floor: '#e2c8a3', plank: 'rgba(121,79,39,.13)',
      base: '#dcc3a0', sky: '#cfeaf4', frame: '#ecd9b6', poster: '#fbf6e8', ink: 'rgba(121,79,39,.34)',
      glow: [0.075, 0.05, 0.032], pool: 0.06, star: '#fff3cf', rugA: '#efe0bd', rugB: TEAL, rugC: YELLOW
    },
    night: {
      wall: '#3f4a63', wallShade: 'rgba(18,22,34,.30)', wainscot: '#46536e', tile: 'rgba(255,217,138,.10)',
      rail: '#5d6683', railLine: 'rgba(20,24,38,.45)', floor: '#5f5047', plank: 'rgba(18,16,24,.26)',
      base: '#5d6683', sky: '#25304b', frame: '#4e5872', poster: '#4b5670', ink: 'rgba(248,248,240,.30)',
      glow: [0.15, 0.10, 0.065], pool: 0.10, star: '#ffeec2', rugA: '#6b5f56', rugB: '#2f8d86', rugC: '#a8862f'
    }
  };
  /* 家具调色板 */
  function pal(night) {
    return night ? {
      body: '#e8e4d8', bodyLight: '#f2eee2', bodyDark: '#d3cec0',
      wood: '#c2a882', woodLight: '#d6bf9c', woodDark: '#a98f6a',
      metal: '#aab9c9', metalLight: '#c6d2de', metalDark: '#8fa2b4',
      glass: 'rgba(214,236,244,.5)', frost: '#dcecf3',
      panel: '#1d3335', ink: '#7ff0e2', card: '#e6dfcc', inside: '#e3dcc6'
    } : {
      body: '#fbf7ea', bodyLight: '#fffdf4', bodyDark: '#efe6cf',
      wood: '#dcbf95', woodLight: '#ecd7b4', woodDark: '#c2a173',
      metal: '#c3d2df', metalLight: '#e0ebf4', metalDark: '#a8b9c9',
      glass: 'rgba(226,242,246,.5)', frost: '#eef7fb',
      panel: '#24413f', ink: '#7ff0e2', card: CARD, inside: '#f7efda'
    };
  }

  /* ==========================================================================
   *  实验室背景（纯装饰，不含可点家具）
   *  viewBox 0 0 1200 720 / preserveAspectRatio="xMidYMid slice"
   * ======================================================================== */
  function labBackground(opts) {
    opts = opts || {};
    var W = Math.round(opts.width || 1200);
    var H = Math.round(opts.height || 720);
    var night = opts.theme === 'night';
    var P = night ? PAL.night : PAL.day;
    var wall = night ? P.wall : (opts.tint || P.wall);
    var s = [];

    /* --- 墙 --- */
    s.push(rr(0, 0, 1200, 424, 0, wall, null, null));
    s.push(rr(0, 0, 1200, 150, 0, P.wallShade, null, null));
    s.push(rr(0, 424, 1200, 66, 0, P.wainscot, null, null));
    /* 瓷砖缝 */
    var tiles = '', tx;
    for (tx = 30; tx <= 1170; tx += 60) tiles += 'M' + tx + ' 428v58';
    s.push(line(tiles, P.tile, 2));
    /* 护墙板压条 */
    s.push(rr(0, 412, 1200, 14, 5, P.rail, P.railLine, 2));
    s.push(line('M0 420h1200', 'rgba(255,255,255,.28)', 2));
    /* 踢脚线 */
    s.push(rr(0, 486, 1200, 22, 0, P.base, null, null));
    s.push(line('M0 486h1200', P.railLine, 2));
    s.push(line('M0 504h1200', 'rgba(61,52,40,.18)', 2));

    /* --- 地板（透视） --- */
    s.push(rr(0, 506, 1200, 214, 0, P.floor, null, null));
    s.push(line('M0 508h1200', 'rgba(255,255,255,.16)', 6));
    /* 向 (600,380) 灭点收敛的地板缝 */
    s.push(line('M-400 720L235 506M-160 720L323 506M80 720L410 506M320 720L498 506M560 720L585 506' +
                'M800 720L673 506M1040 720L760 506M1280 720L848 506M1520 720L936 506', P.plank, 2.4));
    s.push(line('M0 556h1200M0 612h1200M0 676h1200', P.plank, 2.4));
    s.push(rr(0, 506, 1200, 22, 0, 'rgba(61,52,40,.07)', null, null));

    /* --- 地毯 --- */
    s.push(el('ellipse', { cx: 600, cy: 664, rx: 322, ry: 46, fill: SHADOW }));
    s.push(el('ellipse', { cx: 600, cy: 656, rx: 316, ry: 44, fill: P.rugA, stroke: OUTLINE, 'stroke-width': 3 }));
    s.push(el('ellipse', { cx: 600, cy: 656, rx: 248, ry: 33, fill: 'none', stroke: P.rugB, 'stroke-width': 7, opacity: .55 }));
    s.push(el('ellipse', { cx: 600, cy: 656, rx: 172, ry: 22, fill: 'none', stroke: P.rugC, 'stroke-width': 6, opacity: .6 }));
    s.push(el('ellipse', { cx: 600, cy: 656, rx: 92, ry: 12, fill: night ? '#7b6d61' : '#f7efd8' }));

    /* --- 窗 --- */
    s.push(rr(74, 46, 252, 172, 16, P.frame, OUTLINE, 3.4));
    s.push(rr(92, 64, 216, 136, 10, P.sky, null, null));
    if (night) {
      var st = [[124, 96, 2.6], [162, 138, 2.2], [198, 88, 2.4], [236, 150, 2.2], [282, 148, 2.6], [140, 176, 2.2], [212, 122, 2.0]];
      for (var i = 0; i < st.length; i++) {
        s.push(el('circle', { cx: st[i][0], cy: st[i][1], r: st[i][2], fill: P.star }));
      }
      s.push(el('circle', { cx: 272, cy: 98, r: 18, fill: '#ffeec2' }));
      s.push(el('circle', { cx: 262, cy: 92, r: 16, fill: P.sky }));
      s.push(line('M104 200c26-20 52-24 78-6', 'rgba(255,238,194,.22)', 4));
    } else {
      s.push(el('circle', { cx: 278, cy: 94, r: 17, fill: '#ffe6a3' }));
      s.push(el('ellipse', { cx: 142, cy: 112, rx: 22, ry: 13, fill: '#ffffff', opacity: .9 }));
      s.push(el('ellipse', { cx: 164, cy: 105, rx: 17, ry: 15, fill: '#ffffff', opacity: .9 }));
      s.push(el('ellipse', { cx: 120, cy: 118, rx: 15, ry: 10, fill: '#ffffff', opacity: .9 }));
      s.push(el('path', { d: 'M92 200c26-22 54-26 82-8 24-16 50-14 72 8z', fill: '#cfe6b4' }));
      s.push(el('path', { d: 'M92 200c20-14 40-18 58-10 20-10 40-8 56 10z', fill: '#b9d99a' }));
    }
    s.push(line('M200 64v136M92 132h216', P.frame, 9));
    s.push(rr(66, 214, 268, 14, 7, P.frame, OUTLINE, 3));
    /* 窗台小盆栽 */
    s.push(line('M126 190c-4-12-10-18-18-22M126 190c2-14 8-22 16-26M126 190c-2-12 0-22 2-28', GREEN, 4));
    s.push(leaf(106, 164, -28, 13, 8, '#8ecb52'));
    s.push(leaf(144, 158, 22, 13, 8, GREEN));
    s.push(leaf(128, 146, 2, 12, 8, '#8ecb52'));
    s.push(el('path', { d: 'M110 192h34l-4 22a6 6 0 0 1-6 4h-14a6 6 0 0 1-6-4z', fill: '#e0a077', stroke: OUTLINE, 'stroke-width': 2.6 }));
    s.push(rr(106, 186, 42, 8, 4, '#e8b189', OUTLINE, 2.4));

    /* --- 墙上海报 ×2（抽象涂鸦，无真实文字） --- */
    s.push(el('g', { transform: 'rotate(-2 428 123)' },
      rr(356, 58, 144, 130, 12, P.poster, OUTLINE, 3) +
      rr(372, 72, 112, 16, 8, TEAL, null, null, .5) +
      line('M372 104h112M372 120h88M372 136h104M372 152h64', P.ink, 3.4) +
      el('path', { d: 'M394 160a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 11-9 11s-9-5-9-11z', fill: PINK, opacity: .65 }) +
      line('M462 166v14M462 180h16', OUTLINE, 2.4, .55) +
      el('path', { d: 'M456 166h12l-2 14h-8z', fill: 'none', stroke: OUTLINE, 'stroke-width': 2.4, opacity: .55 })));
    s.push(el('g', { transform: 'rotate(1.5 690 121)' },
      rr(618, 70, 144, 102, 12, P.poster, OUTLINE, 3) +
      el('circle', { cx: 656, cy: 118, r: 22, fill: 'none', stroke: TEAL, 'stroke-width': 3, opacity: .8 }) +
      el('circle', { cx: 656, cy: 118, r: 9, fill: 'none', stroke: TEAL, 'stroke-width': 2.4, opacity: .8 }) +
      el('circle', { cx: 668, cy: 106, r: 3.4, fill: TEAL, opacity: .5 }) +
      el('circle', { cx: 644, cy: 128, r: 2.8, fill: TEAL, opacity: .5 }) +
      line('M694 96h54M694 112h54M694 128h36', P.ink, 3.4) +
      sparkle(722, 152, 8, YELLOW)));

    /* --- 右侧置物架（罐子/瓶子） --- */
    s.push(rr(876, 286, 14, 186, 7, P.rail, OUTLINE, 3));
    s.push(rr(1162, 286, 14, 186, 7, P.rail, OUTLINE, 3));
    s.push(rr(870, 286, 312, 16, 8, P.rail, OUTLINE, 3));
    s.push(rr(870, 368, 312, 14, 7, P.rail, OUTLINE, 3));
    s.push(rr(870, 450, 312, 14, 7, P.rail, OUTLINE, 3));
    /* 中层：两个罐子 + 一个瓶子 + 一个盒子 */
    s.push(rr(894, 320, 48, 48, 9, 'rgba(255,255,255,.45)', OUTLINE, 2.8));
    s.push(rr(898, 346, 40, 20, 6, TEAL, null, null, .55));
    s.push(rr(888, 312, 60, 10, 5, P.rail, OUTLINE, 2.4));
    s.push(rr(956, 328, 34, 40, 8, 'rgba(255,255,255,.4)', OUTLINE, 2.8));
    s.push(rr(960, 348, 26, 18, 5, YELLOW, null, null, .6));
    s.push(rr(964, 314, 18, 16, 5, P.rail, OUTLINE, 2.4));
    s.push(rr(962, 306, 22, 10, 4, YELLOW, OUTLINE, 2.2));
    s.push(rr(1006, 338, 52, 30, 7, night ? '#5b6480' : '#f0e0bb', OUTLINE, 2.8));
    s.push(rr(1006, 348, 52, 8, 0, TEAL, null, null, .45));
    s.push(rr(1074, 326, 44, 42, 9, 'rgba(255,255,255,.45)', OUTLINE, 2.8));
    s.push(rr(1078, 348, 36, 18, 5, GREEN, null, null, .5));
    s.push(rr(1068, 318, 56, 10, 5, P.rail, OUTLINE, 2.4));
    /* 下层：盘子堆 + 一个盒子 */
    s.push(el('ellipse', { cx: 936, cy: 442, rx: 34, ry: 9, fill: night ? '#8d8478' : '#eef4f4', stroke: OUTLINE, 'stroke-width': 2.6 }));
    s.push(el('ellipse', { cx: 936, cy: 432, rx: 34, ry: 9, fill: night ? '#9a9184' : '#f6fbfb', stroke: OUTLINE, 'stroke-width': 2.6 }));
    s.push(el('ellipse', { cx: 936, cy: 422, rx: 34, ry: 9, fill: night ? '#a79e90' : '#ffffff', stroke: OUTLINE, 'stroke-width': 2.6 }));
    s.push(rr(1010, 418, 66, 32, 7, night ? '#5b6480' : '#f0e0bb', OUTLINE, 2.8));
    s.push(rr(1010, 430, 66, 8, 0, YELLOW, null, null, .5));
    s.push(rr(1104, 420, 40, 30, 7, 'rgba(255,255,255,.45)', OUTLINE, 2.8));
    s.push(rr(1108, 434, 32, 14, 5, TEAL, null, null, .5));

    /* --- 左下大盆栽 --- */
    s.push(line('M140 508C136 476 122 452 100 440M140 508C142 470 152 444 176 432M140 508C130 486 112 472 92 468' +
                'M140 508C150 484 172 476 190 480M140 508C138 480 138 456 140 434', GREEN, 5));
    s.push(leaf(96, 434, -34, 24, 13, '#8ecb52'));
    s.push(leaf(182, 426, 26, 24, 13, GREEN));
    s.push(leaf(86, 464, -62, 22, 12, GREEN));
    s.push(leaf(194, 476, 58, 22, 12, '#8ecb52'));
    s.push(leaf(140, 428, 0, 22, 14, GREEN));
    s.push(el('path', { d: 'M92 520h96l-12 74a14 14 0 0 1-14 12h-44a14 14 0 0 1-14-12z', fill: '#e0a077', stroke: OUTLINE, 'stroke-width': 3.4 }));
    s.push(rr(84, 506, 112, 18, 9, '#e8b189', OUTLINE, 3.4));
    s.push(el('ellipse', { cx: 140, cy: 512, rx: 46, ry: 7, fill: '#8a6a4a' }));

    /* --- 挂钟 --- */
    s.push(el('circle', { cx: 1052, cy: 76, r: 4, fill: P.rail, stroke: OUTLINE, 'stroke-width': 2.4 }));
    s.push(el('circle', { cx: 1052, cy: 130, r: 46, fill: night ? '#e4dcc4' : CREAM, stroke: OUTLINE, 'stroke-width': 3.4 }));
    s.push(el('circle', { cx: 1052, cy: 130, r: 38, fill: 'none', stroke: 'rgba(121,79,39,.25)', 'stroke-width': 2 }));
    s.push(line('M1052 92v9M1052 159v9M1014 130h9M1081 130h9', OUTLINE, 3));
    s.push(line('M1052 130V104', OUTLINE, 5));
    s.push(line('M1052 130l22 13', OUTLINE, 4));
    s.push(el('circle', { cx: 1052, cy: 130, r: 4, fill: OUTLINE }));

    /* --- 吊灯 + 暖光 --- */
    s.push(line('M600 0v48', OUTLINE, 4));
    s.push(el('path', { d: 'M556 92a44 44 0 0 1 88 0z', fill: night ? '#c9b58e' : '#f0e3c6', stroke: OUTLINE, 'stroke-width': 3.4 }));
    s.push(line('M554 92h92', OUTLINE, 3));
    s.push(el('circle', { cx: 600, cy: 100, r: 11, fill: '#ffe9b0', stroke: OUTLINE, 'stroke-width': 2.6 }));
    s.push(el('ellipse', { cx: 600, cy: 150, rx: 150, ry: 92, fill: 'rgba(255,217,138,' + P.glow[0] + ')' }));
    s.push(el('ellipse', { cx: 600, cy: 170, rx: 240, ry: 140, fill: 'rgba(255,217,138,' + P.glow[1] + ')' }));
    s.push(el('ellipse', { cx: 600, cy: 200, rx: 340, ry: 200, fill: 'rgba(255,217,138,' + P.glow[2] + ')' }));
    if (night) s.push(el('ellipse', { cx: 600, cy: 640, rx: 340, ry: 72, fill: 'rgba(255,217,138,' + P.pool + ')' }));

    return wrap(1200, 720, W, H, s.join(''), ' preserveAspectRatio="xMidYMid slice"');
  }

  /* ==========================================================================
   *  家具
   *  vb   = viewBox 尺寸（也是 furnitureAspect 的比例）
   *  alert/count/glow/mo = 状态装饰的落点（都在 vb 内，不会被裁）
   * ======================================================================== */
  var FURN = {};

  /* ---------------------------------------------------------- 1 培养箱 ---- */
  FURN.incubator = {
    vb: [200, 200], alert: [172, 34], count: [172, 170], glow: [100, 105, 96, 92], mo: [2, 40],
    draw: function (C, o) {
      var s = [], i, y;
      s.push(shadow(100, 190, 68, 9));
      s.push(rr(40, 174, 22, 12, 5, C.woodDark, OUTLINE, 3));
      s.push(rr(138, 174, 22, 12, 5, C.woodDark, OUTLINE, 3));
      s.push(rr(24, 26, 152, 152, 16, C.body, OUTLINE, 3.5));
      /* 右侧控制列 */
      s.push(rr(126, 34, 44, 136, 10, C.bodyDark, OUTLINE, 2.6));
      s.push(rr(131, 40, 34, 30, 7, C.panel, OUTLINE, 2.4));
      s.push(txt(148, 53, '37.0', 12, C.ink, 'middle', 800));
      s.push(txt(148, 65, '5.0%', 9, C.ink, 'middle', 700, .8));
      s.push(el('circle', { cx: 148, cy: 84, r: 6.5, fill: TEAL, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 148, cy: 100, r: 6.5, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 148, cy: 116, r: 6.5, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 148, cy: 134, r: 3.4, fill: GREEN, opacity: .9 }));
      s.push(line('M136 148h24M136 156h24', OUTLINE, 2, .3));
      /* 门 */
      if (o.open) {
        s.push(rr(32, 34, 88, 136, 10, C.inside, OUTLINE, 3));
        s.push(line('M38 62h76M38 100h76M38 138h76', C.woodDark, 4));
        for (i = 0; i < 3; i++) {
          y = 38 + i * 38;
          s.push(tinyFlask(56, y, 24, 24, TEAL));
          s.push(tinyFlask(90, y, 24, 24, i === 1 ? GREEN : YELLOW));
        }
        s.push(el('path', { d: 'M32 42L4 56V186L32 172Z', fill: C.glass, stroke: OUTLINE, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
        s.push(rr(7, 104, 7, 30, 3.5, C.wood, OUTLINE, 2.4));
      } else {
        s.push(rr(30, 34, 92, 136, 12, C.glass, OUTLINE, 3.4));
        s.push(line('M38 78h76M38 114h76M38 150h76', C.woodDark, 4));
        for (i = 0; i < 3; i++) {
          y = 54 + i * 36;
          s.push(tinyFlask(56, y, 24, 24, TEAL));
          s.push(tinyFlask(90, y, 24, 24, i === 1 ? GREEN : YELLOW));
        }
        s.push(el('path', { d: 'M40 42L62 42L40 98Z', fill: 'rgba(255,255,255,.45)' }));
        s.push(rr(112, 90, 8, 34, 4, C.wood, OUTLINE, 2.4));
      }
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 2 工作台 ---- */
  FURN.bench = {
    vb: [300, 200], alert: [274, 32], count: [274, 168], glow: [150, 108, 140, 80], mo: [4, 38],
    draw: function (C) {
      var s = [], i, x;
      s.push(shadow(150, 188, 132, 9));
      s.push(rr(30, 144, 16, 42, 7, C.woodDark, OUTLINE, 3));
      s.push(rr(254, 144, 16, 42, 7, C.woodDark, OUTLINE, 3));
      s.push(rr(40, 162, 220, 10, 5, C.wood, OUTLINE, 3));
      s.push(rr(18, 112, 264, 18, 8, C.wood, OUTLINE, 3.5));
      s.push(line('M28 120h244', 'rgba(255,255,255,.4)', 3));
      s.push(rr(24, 130, 252, 14, 7, C.woodDark, OUTLINE, 3));
      /* 锥形瓶 */
      s.push(tinyFlask(58, 62, 34, 50, TEAL));
      /* 吸头盒 */
      s.push(rr(92, 84, 58, 28, 6, C.card, OUTLINE, 3));
      s.push(rr(92, 76, 58, 12, 6, C.woodLight, OUTLINE, 2.6));
      for (x = 100, i = 0; i < 5; i++, x += 11) {
        s.push(el('rect', { x: x, y: 68, width: 5, height: 12, rx: 2.5, fill: C.metal, stroke: OUTLINE, 'stroke-width': 1.8 }));
      }
      /* 试管架 */
      s.push(rr(168, 92, 96, 20, 6, C.woodLight, OUTLINE, 3));
      for (x = 178, i = 0; i < 5; i++, x += 18) {
        s.push(el('rect', { x: x, y: 68, width: 12, height: 30, rx: 6, fill: 'rgba(255,255,255,.55)', stroke: OUTLINE, 'stroke-width': 2.2 }));
        s.push(el('rect', { x: x + 1.4, y: 84, width: 9.2, height: 12, rx: 4.5, fill: i % 2 ? TEAL : YELLOW, opacity: .7 }));
        s.push(el('rect', { x: x - 1, y: 64, width: 14, height: 7, rx: 3, fill: i % 2 ? PINK : GREEN, stroke: OUTLINE, 'stroke-width': 2 }));
      }
      /* 移液器（斜躺在前沿） */
      s.push(el('g', { transform: 'rotate(-7 150 104)' },
        el('rect', { x: 116, y: 98, width: 62, height: 13, rx: 6.5, fill: '#f6f2e6', stroke: OUTLINE, 'stroke-width': 2.8 }) +
        el('path', { d: 'M178 98l18 6.5-18 6.5z', fill: C.metalLight, stroke: OUTLINE, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }) +
        el('rect', { x: 106, y: 100, width: 14, height: 9, rx: 4.5, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 2.2 }) +
        el('circle', { cx: 104, cy: 104.5, r: 5, fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.2 })));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 3 冰箱 ------ */
  FURN.freezer = {
    vb: [180, 220], alert: [154, 34], count: [152, 188], glow: [90, 112, 84, 100], mo: [2, 44],
    draw: function (C, o) {
      var s = [];
      s.push(shadow(90, 208, 66, 8));
      s.push(rr(44, 200, 20, 10, 5, C.metalDark, OUTLINE, 3));
      s.push(rr(116, 200, 20, 10, 5, C.metalDark, OUTLINE, 3));
      s.push(rr(34, 26, 112, 178, 16, C.metal, OUTLINE, 3.5));
      s.push(el('path', { d: 'M34 44a16 16 0 0 1 16-16h80a16 16 0 0 1 16 16v8H34z', fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(rr(46, 30, 88, 15, 7, C.panel, OUTLINE, 2.4));
      s.push(txt(76, 41.5, '-80', 11, C.ink, 'middle', 800));
      s.push(el('circle', { cx: 122, cy: 37.5, r: 2.6, fill: TEAL }));
      /* 上门：霜窗 */
      s.push(rr(36, 50, 108, 74, 10, o.open ? C.inside : C.metalLight, OUTLINE, 3));
      if (o.open) {
        s.push(rr(48, 58, 84, 58, 8, C.inside, OUTLINE, 2.4));
        s.push(line('M54 78h72M54 96h72', C.metalDark, 3));
        s.push(el('rect', { x: 60, y: 66, width: 14, height: 12, rx: 4, fill: TEAL, opacity: .8 }));
        s.push(el('rect', { x: 80, y: 66, width: 14, height: 12, rx: 4, fill: YELLOW, opacity: .8 }));
        s.push(el('rect', { x: 100, y: 66, width: 14, height: 12, rx: 4, fill: GREEN, opacity: .8 }));
        s.push(el('rect', { x: 60, y: 84, width: 14, height: 12, rx: 4, fill: PINK, opacity: .8 }));
        s.push(el('rect', { x: 80, y: 84, width: 14, height: 12, rx: 4, fill: TEAL, opacity: .8 }));
      } else {
        s.push(rr(48, 58, 72, 52, 10, C.frost, OUTLINE, 2.8));
        s.push(line('M56 100c10-16 22-22 36-18', 'rgba(255,255,255,.9)', 4));
        s.push(line('M62 68c14 4 24 14 26 28', 'rgba(255,255,255,.7)', 3.4));
        s.push(line('M104 68v12M98 71l12 6M110 71l-12 6', '#8fc6e6', 2.4));
      }
      s.push(rr(124, 68, 9, 36, 4.5, C.metalDark, OUTLINE, 2.4));
      /* 下门：雪花 */
      s.push(rr(36, 128, 108, 74, 10, o.open ? C.inside : C.metalLight, OUTLINE, 3));
      s.push(line('M90 142v48M68 152l44 28M112 152l-44 28', o.open ? C.metalDark : '#7fb6d9', 4));
      s.push(line('M90 148l-7-7M90 148l7-7M90 184l-7 7M90 184l7 7M74 162l-9-2M74 170l-9 2M106 162l9-2M106 170l9 2',
        o.open ? C.metalDark : '#7fb6d9', 3));
      s.push(rr(124, 138, 9, 36, 4.5, C.metalDark, OUTLINE, 2.4));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 4 液氮罐 ---- */
  FURN.tank = {
    vb: [170, 220], alert: [144, 34], count: [142, 188], glow: [85, 118, 76, 100], mo: [0, 46],
    draw: function (C) {
      var s = [];
      s.push(shadow(85, 206, 52, 8));
      s.push(line('M70 22c-6-6 6-10 0-16M100 20c-6-6 6-10 0-16', 'rgba(255,255,255,.85)', 4));
      s.push(rr(48, 192, 74, 12, 6, C.metalDark, OUTLINE, 2.6));
      s.push(rr(42, 74, 86, 124, 30, C.metal, OUTLINE, 3.5));
      s.push(line('M56 88v96', 'rgba(255,255,255,.5)', 8));
      s.push(el('path', { d: 'M43 108c9 5 17-3 26 1s18 4 27-2 15-2 15-2V90H43z', fill: '#eef7fb', opacity: .8 }));
      s.push(rr(32, 116, 12, 28, 6, C.metalDark, OUTLINE, 2.6));
      s.push(rr(126, 116, 12, 28, 6, C.metalDark, OUTLINE, 2.6));
      s.push(rr(62, 52, 46, 26, 10, C.metalDark, OUTLINE, 3));
      s.push(el('path', { d: 'M58 52c0-14 12-22 27-22s27 8 27 22z', fill: C.metalLight, stroke: OUTLINE, 'stroke-width': 3.4 }));
      s.push(line('M85 30v-8', OUTLINE, 5));
      s.push(el('circle', { cx: 85, cy: 18, r: 7, fill: C.metal, stroke: OUTLINE, 'stroke-width': 3 }));
      /* 可爱的冷冻警示标签（无文字） */
      s.push(rr(62, 124, 46, 42, 10, YELLOW, OUTLINE, 3));
      s.push(line('M85 132v26M75 137l20 16M95 137l-20 16', OUTLINE, 2.6));
      s.push(el('circle', { cx: 72, cy: 158, r: 2.4, fill: OUTLINE, opacity: .6 }));
      s.push(el('circle', { cx: 98, cy: 158, r: 2.4, fill: OUTLINE, opacity: .6 }));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 5 显微镜 ---- */
  FURN.microscope = {
    vb: [190, 220], alert: [164, 34], count: [162, 188], glow: [95, 118, 86, 100], mo: [4, 44],
    draw: function (C) {
      var s = [];
      s.push(shadow(95, 206, 62, 8));
      s.push(el('circle', { cx: 92, cy: 150, r: 15, fill: 'rgba(255,233,176,.45)' }));
      s.push(rr(26, 166, 138, 26, 13, C.body, OUTLINE, 3.5));
      s.push(line('M40 178h110', 'rgba(255,255,255,.35)', 3));
      s.push(rr(112, 58, 28, 114, 14, C.body, OUTLINE, 3.5));
      s.push(rr(74, 52, 74, 26, 13, C.body, OUTLINE, 3.5));
      /* 双目目镜 */
      s.push(el('g', { transform: 'rotate(-14 98 52)' },
        el('rect', { x: 76, y: 16, width: 20, height: 40, rx: 10, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }) +
        el('rect', { x: 73, y: 8, width: 26, height: 14, rx: 7, fill: C.body, stroke: OUTLINE, 'stroke-width': 2.8 }) +
        el('rect', { x: 102, y: 16, width: 20, height: 40, rx: 10, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }) +
        el('rect', { x: 99, y: 8, width: 26, height: 14, rx: 7, fill: C.body, stroke: OUTLINE, 'stroke-width': 2.8 })));
      /* 物镜转盘 */
      s.push(rr(84, 78, 42, 16, 8, C.metalDark, OUTLINE, 3));
      s.push(el('path', { d: 'M88 94h8l-1.6 16h-4.8z', fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
      s.push(el('path', { d: 'M101 94h8l-1.6 16h-4.8z', fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
      s.push(el('path', { d: 'M114 94h8l-1.6 16h-4.8z', fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
      /* 载物台 + 聚光镜 + 光源 */
      s.push(rr(56, 112, 72, 14, 7, C.bodyLight, OUTLINE, 3.2));
      s.push(el('ellipse', { cx: 92, cy: 119, rx: 8, ry: 4, fill: 'rgba(61,52,40,.22)' }));
      s.push(line('M66 112v-7h12M118 112v-7h-12', OUTLINE, 3));
      s.push(el('path', { d: 'M86 126h12l-3 12h-6z', fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }));
      s.push(el('circle', { cx: 92, cy: 148, r: 9, fill: '#ffe9b0', stroke: OUTLINE, 'stroke-width': 2.8 }));
      /* 调焦旋钮 */
      s.push(el('circle', { cx: 148, cy: 126, r: 15, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(el('circle', { cx: 148, cy: 126, r: 7, fill: C.metalLight, stroke: OUTLINE, 'stroke-width': 2.4 }));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 6 储物柜 ---- */
  FURN.cabinet = {
    vb: [180, 220], alert: [154, 32], count: [152, 188], glow: [90, 112, 84, 100], mo: [0, 42],
    draw: function (C, o) {
      var s = [];
      s.push(shadow(90, 208, 62, 8));
      s.push(rr(40, 196, 16, 12, 5, C.woodDark, OUTLINE, 2.8));
      s.push(rr(124, 196, 16, 12, 5, C.woodDark, OUTLINE, 2.8));
      s.push(rr(28, 30, 124, 168, 14, C.body, OUTLINE, 3.5));
      s.push(rr(22, 22, 136, 16, 8, C.wood, OUTLINE, 3));
      s.push(rr(38, 44, 104, 140, 10, C.inside, OUTLINE, 2.6));
      s.push(line('M38 92h104M38 140h104', C.woodDark, 5));
      /* 上层：两瓶 */
      s.push(tinyBottle(58, 88, 32, 42, TEAL, TEAL));
      s.push(tinyBottle(88, 88, 32, 42, YELLOW, YELLOW));
      s.push(rr(110, 62, 26, 26, 5, C.card, OUTLINE, 2.6));
      /* 中层：罐子 + 盒子 */
      s.push(rr(44, 104, 30, 34, 8, 'rgba(255,255,255,.5)', OUTLINE, 2.6));
      s.push(rr(47, 120, 24, 16, 5, GREEN, null, null, .6));
      s.push(rr(82, 112, 56, 26, 6, C.card, OUTLINE, 2.6));
      s.push(line('M82 122h56', TEAL, 3, .5));
      /* 下层：盒子 + 瓶子 + 盘子 */
      s.push(rr(44, 154, 46, 28, 6, C.card, OUTLINE, 2.6));
      s.push(line('M44 165h46', YELLOW, 3, .5));
      s.push(tinyBottle(120, 182, 30, 40, PINK, TEAL));
      s.push(el('ellipse', { cx: 74, cy: 178, rx: 24, ry: 7, fill: C.bodyLight, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('ellipse', { cx: 74, cy: 170, rx: 24, ry: 7, fill: C.bodyLight, stroke: OUTLINE, 'stroke-width': 2.4 }));
      /* 玻璃门 */
      if (o.open) {
        s.push(el('path', { d: 'M152 42L178 56V200L152 186Z', fill: 'rgba(255,255,255,.28)', stroke: OUTLINE, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
        s.push(rr(156, 100, 8, 34, 4, C.wood, OUTLINE, 2.4));
      } else {
        s.push(rr(36, 42, 108, 144, 10, 'rgba(255,255,255,.24)', OUTLINE, 3));
        s.push(el('path', { d: 'M46 50L62 50L46 110Z', fill: 'rgba(255,255,255,.4)' }));
        s.push(rr(134, 96, 8, 36, 4, C.wood, OUTLINE, 2.4));
      }
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 7 壁架 ------ */
  FURN.shelf = {
    vb: [240, 200], alert: [214, 32], count: [212, 168], glow: [120, 108, 112, 84], mo: [2, 40],
    draw: function (C) {
      var s = [], i, y;
      s.push(shadow(120, 188, 94, 8));
      s.push(rr(26, 44, 16, 140, 8, C.wood, OUTLINE, 3.4));
      s.push(rr(198, 44, 16, 140, 8, C.wood, OUTLINE, 3.4));
      s.push(rr(20, 44, 200, 14, 7, C.wood, OUTLINE, 3));
      s.push(rr(20, 104, 200, 14, 7, C.wood, OUTLINE, 3));
      s.push(rr(20, 164, 200, 14, 7, C.wood, OUTLINE, 3));
      /* 中层：锥形瓶 / 烧杯 / 试剂瓶 / 小盒 */
      s.push(tinyFlask(52, 62, 34, 42, TEAL));
      s.push(rr(88, 70, 34, 34, 8, 'rgba(255,255,255,.5)', OUTLINE, 2.8));
      s.push(rr(91, 88, 28, 16, 5, YELLOW, null, null, .7));
      s.push(line('M88 70h34', OUTLINE, 2.6));
      s.push(tinyBottle(154, 104, 36, 44, TEAL, GREEN));
      s.push(rr(184, 76, 26, 28, 6, C.card, OUTLINE, 2.6));
      /* 下层：盘子堆 / 盆栽 / 罐子 / 书 */
      for (i = 0; i < 3; i++) {
        y = 160 - i * 10;
        s.push(el('ellipse', { cx: 52, cy: y, rx: 27, ry: 7.5, fill: C.bodyLight, stroke: OUTLINE, 'stroke-width': 2.6 }));
      }
      s.push(line('M112 162c-3-10-8-16-14-20M112 162c1-12 6-20 12-24M112 162c-1-10 1-18 2-24', GREEN, 3.6));
      s.push(leaf(98, 140, -30, 12, 7.5, '#8ecb52'));
      s.push(leaf(126, 136, 24, 12, 7.5, GREEN));
      s.push(leaf(114, 128, 2, 11, 7, '#8ecb52'));
      s.push(el('path', { d: 'M100 160h26l-3 16a5 5 0 0 1-5 4h-10a5 5 0 0 1-5-4z', fill: '#e0a077', stroke: OUTLINE, 'stroke-width': 2.6 }));
      s.push(rr(97, 155, 32, 7, 3.5, '#e8b189', OUTLINE, 2.4));
      s.push(rr(150, 126, 32, 38, 8, 'rgba(255,255,255,.5)', OUTLINE, 2.8));
      s.push(rr(153, 144, 26, 16, 5, TEAL, null, null, .55));
      s.push(rr(190, 140, 26, 24, 5, PINK, OUTLINE, 2.6));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 8 废弃物桶 -- */
  FURN.waste = {
    vb: [160, 200], alert: [134, 32], count: [132, 168], glow: [80, 118, 72, 84], mo: [0, 42],
    draw: function (C) {
      var s = [];
      s.push(shadow(80, 192, 58, 8));
      s.push(el('path', { d: 'M48 66c0-20 14-32 32-32s32 12 32 32z', fill: YELLOW, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(line('M70 46c6-6 14-6 20 0M78 38c3-6 6-6 9 0', OUTLINE, 2.4, .45));
      s.push(el('path', { d: 'M40 74h80l-8 100a12 12 0 0 1-12 10H60a12 12 0 0 1-12-10z', fill: C.body, stroke: OUTLINE, 'stroke-width': 3.5 }));
      s.push(rr(32, 64, 96, 16, 8, C.wood, OUTLINE, 3.4));
      s.push(line('M40 72h80', 'rgba(255,255,255,.3)', 2.4));
      /* 可爱的生物危害漩涡（三叶） */
      s.push(el('circle', { cx: 80, cy: 122, r: 13, fill: 'none', stroke: OUTLINE, 'stroke-width': 2, opacity: .28 }));
      s.push(el('path', { d: 'M80 102A20 20 0 0 1 97 112', fill: 'none', stroke: OUTLINE, 'stroke-width': 4, 'stroke-linecap': 'round' }));
      s.push(el('path', { d: 'M80 102A20 20 0 0 1 97 112', fill: 'none', stroke: OUTLINE, 'stroke-width': 4, 'stroke-linecap': 'round', transform: 'rotate(120 80 122)' }));
      s.push(el('path', { d: 'M80 102A20 20 0 0 1 97 112', fill: 'none', stroke: OUTLINE, 'stroke-width': 4, 'stroke-linecap': 'round', transform: 'rotate(240 80 122)' }));
      s.push(el('circle', { cx: 80, cy: 122, r: 5.5, fill: OUTLINE }));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 9 水槽 ------ */
  FURN.sink = {
    vb: [260, 200], alert: [234, 32], count: [232, 168], glow: [130, 108, 124, 80], mo: [4, 40],
    draw: function (C) {
      var s = [];
      s.push(shadow(130, 188, 110, 8));
      s.push(rr(20, 110, 220, 70, 14, C.wood, OUTLINE, 3.5));
      s.push(rr(20, 102, 220, 16, 8, C.woodLight, OUTLINE, 3));
      s.push(line('M30 124h200M30 142h200', 'rgba(255,255,255,.22)', 3));
      /* 水槽 */
      s.push(el('ellipse', { cx: 130, cy: 118, rx: 56, ry: 20, fill: C.metalLight, stroke: OUTLINE, 'stroke-width': 3.2 }));
      s.push(el('ellipse', { cx: 130, cy: 122, rx: 44, ry: 14, fill: '#a9c4c8' }));
      s.push(el('circle', { cx: 130, cy: 122, r: 6, fill: 'rgba(61,52,40,.3)' }));
      s.push(line('M108 120h20M142 126h22', 'rgba(255,255,255,.55)', 3));
      /* 龙头（双层描边：棕边 + 金属芯） */
      s.push(el('path', { d: 'M186 104V76a18 18 0 0 1 18-18h-38v8', fill: 'none', stroke: OUTLINE, 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      s.push(el('path', { d: 'M186 104V76a18 18 0 0 1 18-18h-38v8', fill: 'none', stroke: C.metal, 'stroke-width': 7.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      s.push(rr(158, 62, 16, 10, 4, C.metalDark, OUTLINE, 2.4));
      s.push(el('path', { d: 'M166 76c3 4 5 6.4 5 8.6a5 5 0 0 1-10 0c0-2.2 2-4.6 5-8.6z', fill: '#8fd4e8', stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(line('M178 100l-16 8', OUTLINE, 8));
      s.push(line('M178 100l-16 8', C.metalLight, 4));
      s.push(el('ellipse', { cx: 186, cy: 104, rx: 13, ry: 6, fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.6 }));
      /* 皂液瓶 */
      s.push(rr(212, 70, 26, 34, 8, '#e6f7f4', OUTLINE, 3));
      s.push(rr(215, 88, 20, 14, 5, TEAL, null, null, .45));
      s.push(el('path', { d: 'M219 70v-9h13', fill: 'none', stroke: OUTLINE, 'stroke-width': 5.5, 'stroke-linecap': 'round' }));
      s.push(el('path', { d: 'M219 70v-9h13', fill: 'none', stroke: C.metalLight, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 10 推车 ----- */
  FURN.cart = {
    vb: [240, 220], alert: [214, 32], count: [212, 188], glow: [120, 118, 112, 96], mo: [2, 44],
    draw: function (C) {
      var s = [], i, y;
      s.push(shadow(120, 190, 98, 8));
      /* 后腿 + 后轮 */
      s.push(rr(50, 100, 10, 44, 5, C.woodDark, OUTLINE, 2.6, .85));
      s.push(rr(180, 100, 10, 44, 5, C.woodDark, OUTLINE, 2.6, .85));
      s.push(el('circle', { cx: 55, cy: 158, r: 8, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 2.8 }));
      s.push(el('circle', { cx: 185, cy: 158, r: 8, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 2.8 }));
      /* 下层板 */
      s.push(rr(34, 144, 172, 14, 7, C.wood, OUTLINE, 3.2));
      s.push(rr(60, 116, 60, 28, 6, C.card, OUTLINE, 2.8));
      s.push(line('M60 128h60', TEAL, 3, .5));
      /* 前腿 + 前轮 */
      s.push(rr(30, 106, 12, 48, 6, C.wood, OUTLINE, 3));
      s.push(rr(198, 106, 12, 48, 6, C.wood, OUTLINE, 3));
      s.push(el('circle', { cx: 36, cy: 166, r: 9, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(el('circle', { cx: 204, cy: 166, r: 9, fill: C.metalDark, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(el('circle', { cx: 36, cy: 166, r: 2.6, fill: OUTLINE, opacity: .45 }));
      s.push(el('circle', { cx: 204, cy: 166, r: 2.6, fill: OUTLINE, opacity: .45 }));
      /* 上层板 + 把手 */
      s.push(rr(26, 92, 188, 16, 8, C.wood, OUTLINE, 3.4));
      s.push(line('M36 100h168', 'rgba(255,255,255,.35)', 3));
      s.push(el('path', { d: 'M212 92V70a12 12 0 0 0-12-12h-6', fill: 'none', stroke: OUTLINE, 'stroke-width': 9, 'stroke-linecap': 'round' }));
      s.push(el('path', { d: 'M212 92V70a12 12 0 0 0-12-12h-6', fill: 'none', stroke: C.metalDark, 'stroke-width': 5, 'stroke-linecap': 'round' }));
      /* 培养皿堆 */
      for (i = 0, y = 74; i < 4; i++, y += 7) {
        s.push(el('ellipse', { cx: 80, cy: y, rx: 34, ry: 9, fill: i % 2 ? C.bodyLight : '#ffffff', stroke: OUTLINE, 'stroke-width': 2.6 }));
      }
      for (i = 0, y = 80; i < 3; i++, y += 7) {
        s.push(el('ellipse', { cx: 158, cy: y, rx: 28, ry: 8, fill: i % 2 ? C.bodyLight : '#ffffff', stroke: OUTLINE, 'stroke-width': 2.6 }));
      }
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 11 离心机 -- */
  FURN.centrifuge = {
    vb: [240, 200], alert: [214, 32], count: [212, 168], glow: [120, 110, 112, 80], mo: [4, 40],
    draw: function (C) {
      var s = [];
      s.push(shadow(120, 186, 98, 9));
      s.push(rr(48, 174, 22, 12, 5, C.woodDark, OUTLINE, 3));
      s.push(rr(170, 174, 22, 12, 5, C.woodDark, OUTLINE, 3));
      s.push(rr(36, 96, 168, 82, 20, C.body, OUTLINE, 3.5));
      /* 圆顶盖 */
      s.push(el('path', { d: 'M40 98a80 46 0 0 1 160 0z', fill: C.bodyLight, stroke: OUTLINE, 'stroke-width': 3.5 }));
      s.push(line('M104 44h32', OUTLINE, 7));
      s.push(line('M104 44h32', C.metal, 4));
      s.push(line('M36 98h168', OUTLINE, 3));
      s.push(line('M46 98h148', TEAL, 3, .5));
      /* 转子观察窗 */
      s.push(el('circle', { cx: 120, cy: 76, r: 26, fill: 'rgba(207,233,230,.9)', stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(line('M120 74V56', C.metalDark, 7));
      s.push(line('M120 74V56', C.metalDark, 7, null, 'rotate(120 120 76)'));
      s.push(line('M120 74V56', C.metalDark, 7, null, 'rotate(240 120 76)'));
      s.push(el('circle', { cx: 120, cy: 76, r: 8, fill: C.metal, stroke: OUTLINE, 'stroke-width': 2.6 }));
      /* 面板 */
      s.push(rr(52, 112, 58, 22, 8, C.panel, OUTLINE, 2.6));
      s.push(txt(81, 127.5, '12.0', 12, C.ink, 'middle', 800));
      s.push(el('circle', { cx: 128, cy: 123, r: 8, fill: TEAL, stroke: OUTLINE, 'stroke-width': 2.6 }));
      s.push(el('circle', { cx: 150, cy: 123, r: 8, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.6 }));
      s.push(el('circle', { cx: 172, cy: 123, r: 8, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.6 }));
      s.push(line('M52 148h118', OUTLINE, 2, .28));
      s.push(line('M52 158h118', OUTLINE, 2, .28));
      return s.join('');
    }
  };

  /* ---------------------------------------------------------- 12 生物安全柜 */
  FURN.hood = {
    vb: [220, 230], alert: [194, 32], count: [192, 198], glow: [110, 118, 100, 100], mo: [2, 44],
    draw: function (C) {
      var s = [], x;
      s.push(shadow(110, 214, 96, 8));
      s.push(rr(40, 214, 26, 12, 5, C.bodyDark, OUTLINE, 3));
      s.push(rr(154, 214, 26, 12, 5, C.bodyDark, OUTLINE, 3));
      s.push(rr(20, 26, 180, 178, 16, C.body, OUTLINE, 3.5));
      s.push(el('path', { d: 'M20 46a16 16 0 0 1 16-16h148a16 16 0 0 1 16 16v10H20z', fill: C.bodyDark, stroke: OUTLINE, 'stroke-width': 3 }));
      /* 顶部风机格栅 + 控制面板 */
      s.push(line('M32 34v18M42 34v18M52 34v18M62 34v18', OUTLINE, 2.6, .5));
      s.push(el('circle', { cx: 128, cy: 42, r: 5, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.2 }));
      s.push(el('circle', { cx: 141, cy: 42, r: 5, fill: C.wood, stroke: OUTLINE, 'stroke-width': 2.2 }));
      s.push(rr(152, 34, 40, 16, 6, C.panel, OUTLINE, 2.4));
      s.push(txt(172, 45.5, '0.4', 10, C.ink, 'middle', 800));
      /* 工作区 */
      s.push(rr(32, 60, 156, 120, 12, C.inside, OUTLINE, 3));
      s.push(rr(38, 66, 144, 12, 6, 'rgba(121,79,39,.16)', null, null));
      s.push(line('M46 68v8M58 68v8M70 68v8M82 68v8M94 68v8M106 68v8M118 68v8M130 68v8M142 68v8M154 68v8M166 68v8M178 68v8', OUTLINE, 2.4, .35));
      /* 台面物件 */
      s.push(tinyFlask(66, 138, 26, 30, TEAL));
      s.push(rr(96, 148, 44, 20, 5, C.card, OUTLINE, 2.6));
      s.push(line('M102 148v-8M110 148v-10M118 148v-7M126 148v-9', C.metal, 3.4));
      s.push(el('ellipse', { cx: 168, cy: 162, rx: 20, ry: 7, fill: C.bodyLight, stroke: OUTLINE, 'stroke-width': 2.6 }));
      /* 玻璃门 */
      s.push(rr(32, 60, 156, 74, 12, 'rgba(196,229,236,.45)', OUTLINE, 3));
      s.push(rr(32, 122, 156, 14, 7, C.metalLight, OUTLINE, 3));
      s.push(line('M44 76L64 76L44 118Z', 'rgba(255,255,255,.4)', 1));
      /* 前沿格栅 + 台面 */
      s.push(rr(36, 158, 148, 22, 8, 'rgba(121,79,39,.14)', OUTLINE, 2.4));
      for (x = 46; x <= 174; x += 14) {
        s.push(line('M' + x + ' 162v14', OUTLINE, 2.2, .38));
      }
      s.push(rr(32, 178, 156, 10, 5, C.wood, OUTLINE, 3));
      return s.join('');
    }
  };

  /* 未知家具的友好占位：一个贴着标签的空盒子 */
  function drawPlaceholder(C) {
    var s = [];
    s.push(shadow(100, 178, 60, 8));
    s.push(rr(44, 44, 112, 128, 18, C.body, OUTLINE, 3.5));
    s.push(rr(44, 44, 112, 30, 18, C.bodyDark, OUTLINE, 3));
    s.push(line('M62 96h76M62 116h56M62 136h68', OUTLINE, 3, .3));
    s.push(el('circle', { cx: 100, cy: 88, r: 8, fill: TEAL, opacity: .7 }));
    return s.join('');
  }

  /* --------------------------------------------------------- 状态装饰件 --- */
  function glowRing(cx, cy, rx, ry, night) {
    var a = night ? .16 : .11;
    return el('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, fill: 'rgba(25,200,185,' + a.toFixed(3) + ')' }) +
      el('ellipse', { cx: cx, cy: cy, rx: rx * 0.76, ry: ry * 0.76, fill: 'rgba(25,200,185,' + (a * 0.85).toFixed(3) + ')' }) +
      el('ellipse', { cx: cx, cy: cy, rx: rx * 0.52, ry: ry * 0.52, fill: 'rgba(25,200,185,' + (a * 0.7).toFixed(3) + ')' });
  }
  function motionLines(x, y) {
    return line('M' + x + ' ' + (y + 18) + 'q-8-8 0-18M' + (x + 13) + ' ' + (y + 22) + 'q-7-10 0-22' +
      'M' + (x + 26) + ' ' + (y + 26) + 'q-6-12 0-26', TEAL, 3.4, .85);
  }
  function alertBubble(x, y) {
    return el('path', { d: 'M' + (x - 13) + ' ' + (y + 15) + 'l-9 13 15-7z', fill: RED, stroke: OUTLINE, 'stroke-width': 3, 'stroke-linejoin': 'round' }) +
      el('circle', { cx: x, cy: y, r: 20, fill: RED, stroke: OUTLINE, 'stroke-width': 3 }) +
      line('M' + x + ' ' + (y - 10) + 'v10', '#ffffff', 4.5) +
      line('M' + x + ' ' + (y + 7) + 'h.01', '#ffffff', 4.5);
  }
  function countBadge(x, y, n) {
    var t = n > 99 ? '99+' : String(n);
    return el('circle', { cx: x, cy: y, r: 19, fill: TEAL, stroke: OUTLINE, 'stroke-width': 3 }) +
      txt(x, y + (t.length > 2 ? 5 : 6.5), t, t.length > 2 ? 14 : 18, '#ffffff', 'middle', 900);
  }

  /* ==========================================================================
   *  对外：furniture / furnitureAspect
   * ======================================================================== */
  function furniture(key, opts) {
    opts = opts || {};
    var w = Math.max(24, Math.round(opts.width || 180));
    var night = opts.theme === 'night';
    var C = pal(night);
    var D = FURN[key];
    if (!D) return wrap(200, 200, w, w, drawPlaceholder(C));
    var vw = D.vb[0], vh = D.vb[1];
    var h = Math.max(8, Math.round(w * vh / vw));
    var state = opts.state || 'idle';
    var s = [];
    if (state === 'active') s.push(glowRing(D.glow[0], D.glow[1], D.glow[2], D.glow[3], night));
    s.push(D.draw(C, opts));
    if (state === 'active') s.push(motionLines(D.mo[0], D.mo[1]));
    if (state === 'alert') s.push(alertBubble(D.alert[0], D.alert[1]));
    var n = Number(opts.count);
    if (isFinite(n) && n > 0) s.push(countBadge(D.count[0], D.count[1], Math.round(n)));
    return wrap(vw, vh, w, h, s.join(''));
  }

  function furnitureAspect(key) {
    var D = FURN[key];
    return D ? [D.vb[0], D.vb[1]] : [1, 1];
  }

  /* ==========================================================================
   *  培养箱内部背景（器皿由宿主用 HTML 摆上去，隔板保持干净）
   *  viewBox 0 0 760 440
   * ======================================================================== */
  function incubatorInterior(opts) {
    opts = opts || {};
    var W = Math.round(opts.width || 760);
    var H = Math.round(opts.height || 440);
    var night = opts.theme === 'night';
    var n = Math.round(opts.shelves || 3);
    if (!isFinite(n)) n = 3;
    n = Math.max(1, Math.min(6, n));
    var s = [], i, y;
    var wall = night ? '#e3dcc6' : '#f7efda';
    var ceil = night ? '#d5cdb6' : '#efe6cf';
    var floorC = night ? '#cec5ac' : '#e3d8bc';
    var sideL = night ? '#d8d0ba' : '#e9dfc4';
    var sideR = night ? '#e6dfca' : '#f1e8d2';

    /* 箱体三面 + 顶底（透视） */
    s.push(rr(0, 0, 760, 440, 0, wall, null, null));
    s.push(el('ellipse', { cx: 380, cy: 150, rx: 320, ry: 170, fill: 'rgba(255,217,138,.10)' }));
    s.push(el('path', { d: 'M0 0L54 34v372L0 440z', fill: sideL }));
    s.push(el('path', { d: 'M760 0L706 34v372l54 34z', fill: sideR }));
    s.push(el('path', { d: 'M0 0h760L706 34H54z', fill: ceil }));
    s.push(el('path', { d: 'M54 406h652l54 34H0z', fill: floorC }));
    s.push(line('M54 34h652M54 406h652M54 34v372M706 34v372', 'rgba(121,79,39,.20)', 2.4));
    s.push(line('M0 0L54 34M760 0L706 34M0 440L54 406M760 440L706 406', 'rgba(121,79,39,.20)', 2.4));

    /* 顶部循环风道格栅 */
    s.push(rr(300, 44, 160, 26, 10, 'rgba(121,79,39,.10)', null, null));
    s.push(line('M316 50v14M336 50v14M356 50v14M376 50v14M396 50v14M416 50v14M436 50v14', 'rgba(121,79,39,.22)', 3));

    /* 温湿度读数（右上角） */
    s.push(rr(592, 52, 140, 44, 12, '#24413f', OUTLINE, 2.6));
    s.push(rr(606, 64, 6, 14, 3, '#7ff0e2', null, null, .55));
    s.push(el('circle', { cx: 609, cy: 83, r: 5, fill: '#7ff0e2', opacity: .8 }));
    s.push(txt(652, 80, '37.0', 17, '#7ff0e2', 'middle', 800));
    s.push(line('M676 62v24', 'rgba(127,240,226,.32)', 2));
    s.push(txt(706, 80, '95%', 15, '#7ff0e2', 'middle', 800));

    /* 隔板（前缘 + 透视台面 + 柔和投影），台面保持干净 */
    var y0 = 128, y1 = 356, step = (y1 - y0) / n;
    for (i = 0; i < n; i++) {
      y = y0 + step * (i + 1) - 12;
      s.push(rr(66, y + 10, 628, 22, 8, 'rgba(61,52,40,.04)', null, null));
      s.push(rr(60, y + 10, 640, 12, 6, 'rgba(61,52,40,.07)', null, null));
      s.push(el('path', { d: 'M70 ' + (y - 16) + 'h620l16 16H54z', fill: night ? '#d9cba8' : '#e8dcc0' }));
      s.push(rr(54, y, 652, 11, 5.5, night ? '#cbb88f' : '#dcc9a3', OUTLINE, 2.4));
      s.push(line('M64 ' + (y + 3) + 'h632', 'rgba(255,255,255,.35)', 2.4));
    }

    /* 底部水盘 */
    s.push(rr(250, 392, 260, 30, 12, '#dfe9ea', OUTLINE, 2.6));
    s.push(rr(258, 400, 244, 16, 8, '#a9cfd6', null, null));
    s.push(line('M290 408h40M370 412h44', 'rgba(255,255,255,.6)', 3));
    s.push(line('M268 404h30', 'rgba(255,255,255,.7)', 3));

    return wrap(760, 440, W, H, s.join(''));
  }

  /* ==========================================================================
   *  小装饰道具（默认 100×100 方形；rug / rugSmall 见 DECO_VB）
   * ======================================================================== */
  var DECO_VB = {
    plant: [100, 100], poster: [100, 100], window: [100, 100], mug: [100, 100], lamp: [100, 100],
    rug: [120, 72], clock: [100, 100], cart: [100, 100], books: [100, 100], bottle: [100, 100],
    tubeRack: [100, 100], petriStack: [100, 100], sign: [100, 100], rugSmall: [100, 58], confetti: [100, 100]
  };

  var DECO = {
    plant: function () {
      var s = [];
      s.push(shadow(50, 94, 30, 5));
      s.push(line('M50 70C48 52 42 40 32 34M50 70c2-18 8-28 18-34M50 70c-4-14-12-20-22-22', GREEN, 4));
      s.push(leaf(30, 32, -36, 16, 9, '#8ecb52'));
      s.push(leaf(70, 34, 30, 16, 9, GREEN));
      s.push(leaf(26, 50, -64, 14, 8, GREEN));
      s.push(leaf(74, 52, 60, 14, 8, '#8ecb52'));
      s.push(leaf(50, 28, 0, 15, 9, GREEN));
      s.push(el('path', { d: 'M30 68h40l-5 24a6 6 0 0 1-6 5h-18a6 6 0 0 1-6-5z', fill: '#e0a077', stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(rr(26, 62, 48, 10, 5, '#e8b189', OUTLINE, 2.8));
      return s.join('');
    },
    poster: function () {
      return rr(14, 8, 72, 84, 8, '#fbf6e8', OUTLINE, 3) +
        rr(22, 16, 56, 12, 6, TEAL, null, null, .5) +
        line('M22 38h56M22 50h44M22 62h52M22 74h30', 'rgba(121,79,39,.34)', 3) +
        el('path', { d: 'M62 66a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4-7 8-7 8s-7-4-7-8z', fill: PINK, opacity: .65 }) +
        sparkle(74, 36, 7, YELLOW);
    },
    window: function () {
      return rr(10, 8, 80, 84, 10, '#ecd9b6', OUTLINE, 3) +
        rr(18, 16, 64, 68, 7, '#cfeaf4', null, null) +
        el('circle', { cx: 66, cy: 36, r: 10, fill: '#ffe6a3' }) +
        el('ellipse', { cx: 40, cy: 44, rx: 13, ry: 8, fill: '#ffffff', opacity: .9 }) +
        el('ellipse', { cx: 52, cy: 40, rx: 10, ry: 9, fill: '#ffffff', opacity: .9 }) +
        el('path', { d: 'M18 84c12-12 26-14 40-6 10-8 20-7 24 6z', fill: '#cfe6b4' }) +
        line('M50 16v68M18 50h64', '#ecd9b6', 7) +
        rr(4, 90, 92, 8, 4, '#ecd9b6', OUTLINE, 2.6);
    },
    mug: function () {
      return shadow(50, 88, 26, 5) +
        el('path', { d: 'M70 44a12 12 0 0 1 0 24', fill: 'none', stroke: OUTLINE, 'stroke-width': 7, 'stroke-linecap': 'round' }) +
        rr(26, 34, 44, 46, 10, CREAM, OUTLINE, 3) +
        rr(26, 58, 44, 9, 0, TEAL, null, null, .45) +
        el('ellipse', { cx: 48, cy: 36, rx: 22, ry: 7, fill: '#f6f2e6', stroke: OUTLINE, 'stroke-width': 3 }) +
        el('ellipse', { cx: 48, cy: 36, rx: 16, ry: 4.6, fill: '#b5743a' }) +
        line('M38 24c3-4-3-7 0-11M58 24c3-4-3-7 0-11', 'rgba(121,79,39,.35)', 3);
    },
    lamp: function () {
      var s = [];
      s.push(el('circle', { cx: 40, cy: 48, r: 26, fill: 'rgba(255,217,138,.35)' }));
      s.push(el('ellipse', { cx: 64, cy: 88, rx: 26, ry: 8, fill: CARD, stroke: OUTLINE, 'stroke-width': 3 }));
      s.push(line('M64 84L40 46', OUTLINE, 8));
      s.push(line('M64 84L40 46', '#e8dcc0', 4));
      s.push(el('path', { d: 'M20 48h40l-9-22H29z', fill: YELLOW, stroke: OUTLINE, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
      s.push(el('circle', { cx: 40, cy: 52, r: 8, fill: '#fff0c2', stroke: OUTLINE, 'stroke-width': 2.4 }));
      return s.join('');
    },
    rug: function () {
      return el('ellipse', { cx: 60, cy: 44, rx: 56, ry: 24, fill: SHADOW }) +
        el('ellipse', { cx: 60, cy: 38, rx: 54, ry: 26, fill: '#efe0bd', stroke: OUTLINE, 'stroke-width': 3 }) +
        el('ellipse', { cx: 60, cy: 38, rx: 40, ry: 18, fill: 'none', stroke: TEAL, 'stroke-width': 5, opacity: .5 }) +
        el('ellipse', { cx: 60, cy: 38, rx: 25, ry: 11, fill: 'none', stroke: YELLOW, 'stroke-width': 4.5, opacity: .55 }) +
        el('ellipse', { cx: 60, cy: 38, rx: 11, ry: 5, fill: '#f8f0d8' });
    },
    clock: function () {
      return el('circle', { cx: 50, cy: 12, r: 4, fill: '#dcc3a0', stroke: OUTLINE, 'stroke-width': 2.2 }) +
        el('circle', { cx: 50, cy: 54, r: 40, fill: CREAM, stroke: OUTLINE, 'stroke-width': 3.2 }) +
        el('circle', { cx: 50, cy: 54, r: 32, fill: 'none', stroke: 'rgba(121,79,39,.25)', 'stroke-width': 2 }) +
        line('M50 22v8M50 78v8M18 54h8M74 54h8', OUTLINE, 3) +
        line('M50 54V32', OUTLINE, 4.6) +
        line('M50 54l19 11', OUTLINE, 3.6) +
        el('circle', { cx: 50, cy: 54, r: 4, fill: OUTLINE });
    },
    cart: function () {
      return shadow(50, 92, 36, 5) +
        rr(14, 40, 72, 10, 5, '#dcc3a0', OUTLINE, 2.8) +
        rr(18, 68, 64, 9, 4.5, '#dcc3a0', OUTLINE, 2.8) +
        line('M20 50v20M80 50v20', OUTLINE, 4) +
        el('circle', { cx: 22, cy: 82, r: 7, fill: '#a8b9c9', stroke: OUTLINE, 'stroke-width': 2.6 }) +
        el('circle', { cx: 78, cy: 82, r: 7, fill: '#a8b9c9', stroke: OUTLINE, 'stroke-width': 2.6 }) +
        rr(24, 22, 26, 18, 5, CARD, OUTLINE, 2.6) +
        rr(52, 26, 22, 14, 5, '#f0e0bb', OUTLINE, 2.6) +
        line('M24 31h26', TEAL, 3, .5) +
        line('M88 40V22a8 8 0 0 0-8-8h-4', OUTLINE, 5);
    },
    books: function () {
      return shadow(50, 90, 34, 5) +
        rr(14, 74, 72, 14, 4, TEAL, OUTLINE, 2.8) +
        rr(19, 60, 64, 14, 4, PINK, OUTLINE, 2.8) +
        rr(13, 46, 70, 14, 4, YELLOW, OUTLINE, 2.8) +
        line('M22 81h20M27 67h18M21 53h22', 'rgba(255,255,255,.6)', 3) +
        el('rect', { x: 62, y: 26, width: 14, height: 20, rx: 3, fill: GREEN, stroke: OUTLINE, 'stroke-width': 2.6, transform: 'rotate(16 69 36)' });
    },
    bottle: function () {
      return shadow(50, 90, 24, 5) +
        rr(34, 34, 32, 54, 9, 'rgba(255,255,255,.55)', OUTLINE, 3) +
        rr(36, 66, 28, 20, 7, '#f7d98a', null, null, .8) +
        rr(44, 20, 12, 16, 3, 'rgba(255,255,255,.55)', OUTLINE, 2.6) +
        rr(40, 12, 20, 10, 4, TEAL, OUTLINE, 2.6) +
        rr(34, 48, 32, 12, 2, '#ffffff', OUTLINE, 2.2, .8) +
        line('M39 54h22', 'rgba(121,79,39,.4)', 2.6);
    },
    tubeRack: function () {
      var s = [], i, x;
      s.push(shadow(50, 88, 34, 5));
      s.push(rr(18, 62, 64, 20, 6, '#dcbf95', OUTLINE, 3));
      for (i = 0, x = 22; i < 5; i++, x += 12) {
        s.push(el('rect', { x: x, y: 30, width: 11, height: 40, rx: 5.5, fill: 'rgba(255,255,255,.6)', stroke: OUTLINE, 'stroke-width': 2.2 }));
        s.push(el('rect', { x: x + 1.4, y: 50, width: 8.2, height: 16, rx: 4, fill: i % 2 ? TEAL : YELLOW, opacity: .7 }));
        s.push(el('rect', { x: x - 1, y: 24, width: 13, height: 8, rx: 3.5, fill: i % 2 ? PINK : GREEN, stroke: OUTLINE, 'stroke-width': 2 }));
      }
      return s.join('');
    },
    petriStack: function () {
      var s = [], i, y;
      s.push(shadow(50, 90, 36, 5));
      for (i = 0, y = 70; i < 4; i++, y -= 12) {
        s.push(el('ellipse', { cx: 50, cy: y, rx: 34, ry: 10, fill: i % 2 ? '#ffffff' : '#eef4f4', stroke: OUTLINE, 'stroke-width': 2.8 }));
        s.push(line('M28 ' + (y - 3) + 'h16', 'rgba(255,255,255,.8)', 3));
      }
      return s.join('');
    },
    sign: function () {
      return el('circle', { cx: 50, cy: 10, r: 4, fill: '#dcc3a0', stroke: OUTLINE, 'stroke-width': 2.2 }) +
        line('M50 14v12M32 26h36', OUTLINE, 2.6) +
        rr(14, 26, 72, 52, 12, CARD, OUTLINE, 3) +
        el('circle', { cx: 24, cy: 36, r: 3, fill: OUTLINE, opacity: .4 }) +
        el('circle', { cx: 76, cy: 36, r: 3, fill: OUTLINE, opacity: .4 }) +
        line('M26 46h34M26 56h48M26 66h26', 'rgba(121,79,39,.34)', 3.2) +
        sparkle(72, 62, 7, TEAL);
    },
    rugSmall: function () {
      return el('ellipse', { cx: 50, cy: 36, rx: 44, ry: 18, fill: SHADOW }) +
        el('ellipse', { cx: 50, cy: 30, rx: 42, ry: 20, fill: '#f3e6c8', stroke: OUTLINE, 'stroke-width': 3 }) +
        el('ellipse', { cx: 50, cy: 30, rx: 28, ry: 12, fill: 'none', stroke: PINK, 'stroke-width': 4.5, opacity: .5 }) +
        el('ellipse', { cx: 50, cy: 30, rx: 12, ry: 5, fill: '#fbf3dd' });
    },
    confetti: function () {
      var s = [];
      s.push(el('circle', { cx: 24, cy: 26, r: 7, fill: TEAL, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 72, cy: 34, r: 6, fill: YELLOW, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 44, cy: 62, r: 8, fill: PINK, stroke: OUTLINE, 'stroke-width': 2.4 }));
      s.push(el('rect', { x: 60, y: 62, width: 13, height: 13, rx: 3, fill: GREEN, stroke: OUTLINE, 'stroke-width': 2.4, transform: 'rotate(18 66 68)' }));
      s.push(el('rect', { x: 18, y: 52, width: 12, height: 12, rx: 3, fill: '#a3c9f0', stroke: OUTLINE, 'stroke-width': 2.4, transform: 'rotate(-22 24 58)' }));
      s.push(el('path', { d: 'M84 66l7-11 7 11z', fill: YELLOW, stroke: OUTLINE, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
      s.push(el('path', { d: 'M30 84c8-6 14 6 22 0', fill: 'none', stroke: TEAL, 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
      s.push(sparkle(82, 18, 8, PINK));
      s.push(sparkle(14, 78, 7, TEAL));
      return s.join('');
    }
  };

  function deco(key, size) {
    var w = Math.max(12, Math.round(size || 48));
    var vb = DECO_VB[key] || [100, 100];
    var fn = DECO[key];
    var h = Math.max(8, Math.round(w * vb[1] / vb[0]));
    if (!fn) {
      /* 友好占位：一个小圆点 + 圆角方框 */
      return wrap(100, 100, w, w,
        rr(18, 18, 64, 64, 16, 'rgba(121,79,39,.10)', OUTLINE, 3) +
        el('circle', { cx: 50, cy: 50, r: 10, fill: TEAL, opacity: .6 }));
    }
    return wrap(vb[0], vb[1], w, h, fn());
  }

  /* ---------------------------------------------------------------- export */
  CC.Art.room = {
    labBackground: labBackground,
    furniture: furniture,
    furnitureAspect: furnitureAspect,
    incubatorInterior: incubatorInterior,
    deco: deco
  };
})();
