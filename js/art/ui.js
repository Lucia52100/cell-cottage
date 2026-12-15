/* =============================================================================
 * 细胞小屋 · Cell Cottage — js/art/ui.js
 * UI 美术：线性图标集 + 吉祥物 + 徽章 / 气泡 / 评级 / 进度条。
 * 传统脚本（无模块、无构建、无外部文件），所有函数返回内联 SVG 字符串。
 *
 * 硬约束：不写 <style>、不写 id="…"、不写 <filter>、不 fetch、不联网。
 * 描边一律用暖棕 #794f27（绝不用纯黑），圆角端点，currentColor 交给 CSS 换色。
 * ========================================================================== */
(function () {
  'use strict';

  var CC = (window.CC = window.CC || {});
  CC.Art = CC.Art || {};

  /* ---------------------------------------------------------------- tokens */
  var OUTLINE = '#794f27';            // 暖棕描边
  var CREAM   = '#f8f8f0';            // 奶油底
  var CARD    = 'rgb(247,243,223)';   // 卡片
  var TEAL    = '#19c8b9';            // 薄荷主色
  var GREEN   = '#6fba2c';            // 成功
  var YELLOW  = '#f5c31c';            // 警告
  var RED     = '#e05a5a';            // 危险
  var TEXT    = '#725d42';            // 次文字
  var PINK    = '#f28ba8';            // 腮红 / 心情
  var SHADOW  = 'rgba(61,52,40,.10)'; // 暖阴影
  var FONT    = "Nunito, 'Segoe UI', system-ui, sans-serif";

  /* --------------------------------------------------------------- helpers */
  /* 组装一个元素字符串。attr 里 null/undefined/false/'' 会被跳过。 */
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

  /* XML 转义（文本节点与属性通用） */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* 根 <svg> */
  function wrap(vbW, vbH, w, h, inner, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vbW + ' ' + vbH +
      '" width="' + w + '" height="' + h + '"' + (extra || '') + '>' + inner + '</svg>';
  }

  /* 近似文字宽度：0.62em/字符，CJK / 全角按 1em 计 */
  function textWidth(str, size) {
    var t = String(str == null ? '' : str), n = 0, i, c;
    for (i = 0; i < t.length; i++) {
      c = t.charCodeAt(i);
      n += (c >= 0x1100 && (c <= 0x115f || c === 0x2329 || c === 0x232a ||
           (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) ||
           (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) ||
           (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6))) ? 1 : 0.62;
    }
    return n * size;
  }

  /* 亮/暗背景自适应文字色（只认 #rgb / #rrggbb，其余回退奶油色） */
  function inkOn(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return CREAM;
    var r = parseInt(h.slice(0, 2), 16) / 255,
        g = parseInt(h.slice(2, 4), 16) / 255,
        b = parseInt(h.slice(4, 6), 16) / 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 0.62 ? '#4a3a24' : CREAM;
  }

  /* ==========================================================================
   *  图标集 —— 全部 24×24 线性图标，stroke="currentColor"
   *  b = 描边元素串；f = 可选填充元素串（画在描边之下，颜色取 opts.fill）
   * ======================================================================== */
  var ICONS = {
    flask: {
      f: '<path d="M7.9 14.7h8.2l1.1 2.1c.5 1-.2 2.2-1.3 2.2H8.1c-1.1 0-1.8-1.2-1.3-2.2z"/>',
      b: '<path d="M9.4 3.2h5.2"/><path d="M10.6 3.2v5L6 16.4a2 2 0 0 0 1.7 3h8.6a2 2 0 0 0 1.7-3L13.4 8.2v-5"/><path d="M7.5 14.8h9"/>'
    },
    dish: {
      f: '<ellipse cx="12" cy="12.9" rx="5.4" ry="3.2"/>',
      b: '<ellipse cx="12" cy="12.9" rx="8.6" ry="5.4"/><ellipse cx="12" cy="12.9" rx="5.4" ry="3.2"/>'
    },
    plate: {
      f: '<rect x="2.8" y="6" width="18.4" height="12" rx="2.8"/>',
      b: '<rect x="2.8" y="6" width="18.4" height="12" rx="2.8"/><path d="M2.8 10h18.4M2.8 14h18.4M7.4 6v12M12 6v12M16.6 6v12"/>'
    },
    spinner: {
      f: '<path d="M7.8 12.2a5 5 0 0 1 8.4 0z"/>',
      b: '<path d="M9.2 3h5.6"/><path d="M10.2 3v4.4L5.8 14.8a2.2 2.2 0 0 0 1.9 3.4h8.6a2.2 2.2 0 0 0 1.9-3.4L13.8 7.4V3"/><path d="M7.8 12.2a5 5 0 0 1 8.4 0"/><path d="M9.7 15.6h4.6"/>'
    },
    syringe: {
      f: '<rect x="9.6" y="9" width="4.8" height="8.2" rx="1.2"/>',
      b: '<rect x="8.8" y="7.2" width="6.4" height="10" rx="1.8"/><path d="M12 7.2V4"/><path d="M9.4 4h5.2"/><path d="M12 17.2v3.4"/><path d="M9 10.6h1.8M9 13.2h1.8"/>'
    },
    snowflake: {
      f: '<circle cx="12" cy="12" r="2"/>',
      b: '<g transform="rotate(0 12 12)"><path d="M12 2.6v18.8M9.6 5.2 12 7.6l2.4-2.4M9.6 18.8 12 16.4l2.4 2.4"/></g>' +
         '<g transform="rotate(60 12 12)"><path d="M12 2.6v18.8M9.6 5.2 12 7.6l2.4-2.4M9.6 18.8 12 16.4l2.4 2.4"/></g>' +
         '<g transform="rotate(120 12 12)"><path d="M12 2.6v18.8M9.6 5.2 12 7.6l2.4-2.4M9.6 18.8 12 16.4l2.4 2.4"/></g>' +
         '<circle cx="12" cy="12" r="2"/>'
    },
    thermometer: {
      f: '<circle cx="12" cy="17.6" r="2.6"/>',
      b: '<path d="M14.6 14.1V5.6a2.6 2.6 0 0 0-5.2 0v8.5a4.4 4.4 0 1 0 5.2 0z"/><path d="M12 9.6v7.2"/>'
    },
    chart: {
      b: '<path d="M4 3.4v17h16.6"/><path d="M7.2 16.2 11.2 11.4l3.4 2.6 4.6-6.2"/><circle cx="19.2" cy="7.8" r="1.4"/>'
    },
    book: {
      f: '<path d="M12 6.4C10.4 5.1 7.9 4.5 4.4 4.7v13.6c3.5-.2 6 .4 7.6 1.7z"/>',
      b: '<path d="M12 6.4C10.4 5.1 7.9 4.5 4.4 4.7v13.6c3.5-.2 6 .4 7.6 1.7 1.6-1.3 4.1-1.9 7.6-1.7V4.7c-3.5-.2-6 .4-7.6 1.7z"/><path d="M12 6.4v13.6"/>'
    },
    gear: {
      b: '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/><circle cx="12" cy="12" r="3"/>'
    },
    clock: {
      b: '<circle cx="12" cy="12" r="8.6"/><path d="M12 6.8V12l3.6 2.2"/>'
    },
    warning: {
      f: '<path d="M10.3 4.2 2.9 17.4A2 2 0 0 0 4.6 20.4h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/>',
      b: '<path d="M10.3 4.2 2.9 17.4A2 2 0 0 0 4.6 20.4h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.4v4.4"/><path d="M12 17.2h.01"/>'
    },
    check: { b: '<path d="M4.6 12.8 9.7 18 19.4 6.6"/>' },
    plus:  { b: '<path d="M12 5v14M5 12h14"/>' },
    x:     { b: '<path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8"/>' },
    play:  { f: '<path d="M7.8 4.9 18.8 12 7.8 19.1z"/>', b: '<path d="M7.8 4.9 18.8 12 7.8 19.1z"/>' },
    pause: { b: '<path d="M9.6 5v14M14.4 5v14"/>' },
    fast:  { f: '<path d="M3.6 6.2 10.6 12l-7 5.8zM12 6.2 19 12l-7 5.8z"/>', b: '<path d="M3.6 6.2 10.6 12l-7 5.8zM12 6.2 19 12l-7 5.8z"/>' },
    dna: {
      b: '<path d="M9.4 3.4c0 4.6 5.2 4.6 5.2 8.6s-5.2 4-5.2 8.6"/><path d="M14.6 3.4c0 4.6-5.2 4.6-5.2 8.6s5.2 4 5.2 8.6"/><path d="M10.5 6.2h3M9.9 9.2h4.2M9.9 14.8h4.2M10.5 17.8h3"/>'
    },
    drop:  { f: '<path d="M12 3.4c3.4 4.1 5.9 7.2 5.9 10.2a5.9 5.9 0 0 1-11.8 0c0-3 2.5-6.1 5.9-10.2z"/>', b: '<path d="M12 3.4c3.4 4.1 5.9 7.2 5.9 10.2a5.9 5.9 0 0 1-11.8 0c0-3 2.5-6.1 5.9-10.2z"/>' },
    trash: {
      b: '<path d="M4.6 6.6h14.8"/><path d="M9.6 6.6V4.8a1.4 1.4 0 0 1 1.4-1.4h2a1.4 1.4 0 0 1 1.4 1.4v1.8"/><path d="M6.6 6.6 7.6 19a2 2 0 0 0 2 1.8h4.8a2 2 0 0 0 2-1.8l1-12.4"/><path d="M10.2 10.2v7M13.8 10.2v7"/>'
    },
    freeze: {
      f: '<path d="M10.4 12.2h3.2v4.6a1.6 1.6 0 0 1-3.2 0z"/>',
      b: '<path d="M9.4 2.8h5.2"/><path d="M10.3 2.8v13.4a1.7 1.7 0 0 0 3.4 0V2.8"/><path d="M10.3 12h3.4"/><path d="M18.4 4.6v6.2M15.7 6.2l5.4 3M21.1 6.2l-5.4 3"/>'
    },
    thaw: {
      f: '<path d="M10.4 12.2h3.2v4.6a1.6 1.6 0 0 1-3.2 0z"/>',
      b: '<path d="M9.4 2.8h5.2"/><path d="M10.3 2.8v13.4a1.7 1.7 0 0 0 3.4 0V2.8"/><path d="M10.3 12h3.4"/><path d="M16.8 6.4c1.6 1.4-.9 2.8.7 4.2M20.2 6.4c1.6 1.4-.9 2.8.7 4.2"/>'
    },
    count: {
      f: '<rect x="9.1" y="5.8" width="5.8" height="12.4"/>',
      b: '<rect x="3.4" y="5.8" width="17.2" height="12.4" rx="2.8"/><path d="M9.1 5.8v12.4M14.9 5.8v12.4M3.4 12h17.2"/>'
    },
    magnifier: {
      b: '<circle cx="10.6" cy="10.6" r="6.6"/><path d="M15.4 15.4 20.6 20.6"/><path d="M7.8 10.6h5.6M10.6 7.8v5.6"/>'
    },
    heart: { f: '<path d="M12 20.4C10 18.9 4 14.6 4 9.9a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 4.7-6 9-8 10.5z"/>', b: '<path d="M12 20.4C10 18.9 4 14.6 4 9.9a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 4.7-6 9-8 10.5z"/>' },
    star:  { f: '<path d="M12 3.4l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.9l6.2-.9z"/>', b: '<path d="M12 3.4l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.9l6.2-.9z"/>' },
    bug: {
      b: '<ellipse cx="12" cy="14.2" rx="6.4" ry="6.8"/><path d="M12 7.6v13.2"/><path d="M9.4 6.6 7.6 3.6M14.6 6.6l1.8-3"/><path d="M5.8 11.6 3.4 10.4M5.8 16.6 3.4 17.8M18.2 11.6l2.4-1.2M18.2 16.6l2.4 1.2"/><circle cx="9.4" cy="12.6" r="1.1"/><circle cx="14.6" cy="16.4" r="1.1"/>'
    },
    moon:  { f: '<path d="M20.6 14.8A8.8 8.8 0 0 1 9.2 3.4a8.8 8.8 0 1 0 11.4 11.4z"/>', b: '<path d="M20.6 14.8A8.8 8.8 0 0 1 9.2 3.4a8.8 8.8 0 1 0 11.4 11.4z"/>' },
    sun: {
      b: '<circle cx="12" cy="12" r="4.4"/><path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7"/>'
    },
    download: {
      b: '<path d="M12 3.6v11M7.4 10.2 12 14.8l4.6-4.6"/><path d="M4.6 16.6v2.2a1.8 1.8 0 0 0 1.8 1.8h11.2a1.8 1.8 0 0 0 1.8-1.8v-2.2"/>'
    },
    upload: {
      b: '<path d="M12 14.8V3.6M7.4 8.2 12 3.6l4.6 4.6"/><path d="M4.6 16.6v2.2a1.8 1.8 0 0 0 1.8 1.8h11.2a1.8 1.8 0 0 0 1.8-1.8v-2.2"/>'
    },
    edit: {
      b: '<path d="M16.8 3.9a2.4 2.4 0 0 1 3.4 3.4L7.6 19.9l-4.5 1.1 1.1-4.5z"/><path d="M15.2 5.5l3.4 3.4"/>'
    },
    'chevron-right': { b: '<path d="M9.6 5.4 16.2 12l-6.6 6.6"/>' },
    'chevron-down':  { b: '<path d="M5.4 9.6 12 16.2l6.6-6.6"/>' },
    'chevron-left':  { b: '<path d="M14.4 5.4 7.8 12l6.6 6.6"/>' },
    search: {
      b: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="M15.7 15.7 20.8 20.8"/><circle cx="10.8" cy="10.8" r="2.2"/>'
    },
    filter: { f: '<path d="M3.6 5.2h16.8l-6.6 7.6v6.6l-3.6 2.2v-8.8z"/>', b: '<path d="M3.6 5.2h16.8l-6.6 7.6v6.6l-3.6 2.2v-8.8z"/>' },
    calendar: {
      b: '<rect x="3.6" y="5.4" width="16.8" height="15" rx="2.8"/><path d="M3.6 10.4h16.8M8.4 3.2v4.2M15.6 3.2v4.2"/><path d="M7.8 14.2h.01M12 14.2h.01M16.2 14.2h.01M7.8 17.6h.01M12 17.6h.01"/>'
    },
    beaker: {
      f: '<path d="M6.9 12.9h10.2v3.7a3.3 3.3 0 0 1-3.3 3.3H10.2a3.3 3.3 0 0 1-3.3-3.3z"/>',
      b: '<path d="M6.6 3.4v13.2a3.6 3.6 0 0 0 3.6 3.6h3.6a3.6 3.6 0 0 0 3.6-3.6V3.4"/><path d="M5 3.4h14"/><path d="M6.6 12.6h10.8"/>'
    },
    pipette: {
      f: '<path d="M10.2 14h3.6l-1.8 7.4z"/>',
      b: '<rect x="9.4" y="2.4" width="5.2" height="3.2" rx="1.4"/><rect x="7.6" y="5.6" width="8.8" height="8.4" rx="2.6"/><path d="M10.2 14h3.6l-1.8 7.4z"/>'
    },
    glove: {
      b: '<path d="M8.2 12.4V6.6a1.6 1.6 0 0 1 3.2 0v4.6"/><path d="M11.4 11.2V5.4a1.6 1.6 0 0 1 3.2 0v5.8"/><path d="M14.6 11.4V7a1.6 1.6 0 0 1 3.2 0v8.2a5.6 5.6 0 0 1-5.6 5.6h-1.4a5.6 5.6 0 0 1-4-1.7l-2.6-2.6a1.6 1.6 0 0 1 2.3-2.3l2.3 2.2"/>'
    },
    mask: {
      b: '<path d="M4.4 8.8C6.6 7.4 9.3 6.6 12 6.6s5.4.8 7.6 2.2v4c0 3.7-3.4 6.7-7.6 6.7s-7.6-3-7.6-6.7z"/><path d="M4.4 9.6 2.4 8.6v5.4l2-1M19.6 9.6l2-1v5.4l-2-1"/><path d="M6.6 10.8h10.8M6.8 13.6h10.4"/>'
    },
    incubator: {
      b: '<rect x="4" y="3" width="16" height="18" rx="2.8"/><path d="M15.2 3v18"/><path d="M6.6 8.8h6M6.6 13h6M6.6 17.2h6"/><path d="M17.6 10.2v3.6"/>'
    },
    freezer: {
      b: '<rect x="5" y="2.6" width="14" height="18.8" rx="2.8"/><path d="M5 8.4h14"/><path d="M16.2 10.6v3.4"/><path d="M9.6 14.4v3.8M8 15.3l3.2 1.9M11.2 15.3l-3.2 1.9"/>'
    },
    tank: {
      b: '<rect x="6.6" y="7.4" width="10.8" height="13.6" rx="3"/><rect x="9.4" y="3.4" width="5.2" height="4" rx="1.6"/><path d="M8.2 7.4h7.6"/><path d="M6.6 13h10.8"/>'
    },
    lab: {
      b: '<path d="M3.4 10.6 12 3.4l8.6 7.2"/><path d="M5.6 9.6v10.4a1.4 1.4 0 0 0 1.4 1.4h10a1.4 1.4 0 0 0 1.4-1.4V9.6"/><path d="M10.2 14.6h3.6l1.6 3.4H8.6z"/><path d="M12 11.2v3.4"/>'
    },
    cells: {
      f: '<circle cx="8.6" cy="9.6" r="4.4"/><circle cx="15.8" cy="12.6" r="4.8"/><circle cx="9.4" cy="17" r="3.4"/>',
      b: '<circle cx="8.6" cy="9.6" r="4.4"/><circle cx="15.8" cy="12.6" r="4.8"/><circle cx="9.4" cy="17" r="3.4"/><circle cx="15.8" cy="12.6" r="1.3"/>'
    },
    passage: {
      b: '<path d="M5.4 6.2h4.8"/><path d="M6.6 6.2v2.6l-3.2 5.6a1.6 1.6 0 0 0 1.4 2.4h6.4a1.6 1.6 0 0 0 1.4-2.4L9.4 8.8V6.2"/><path d="M14.6 12h5.8M17.2 8.8 20.4 12l-3.2 3.2"/>'
    },
    media: {
      f: '<path d="M8.6 13.1h6.8v6.3a1.4 1.4 0 0 1-1.4 1.4h-4a1.4 1.4 0 0 1-1.4-1.4z"/>',
      b: '<path d="M9.4 3.4h5.2v2.8l1.6 2.2v11.2a1.6 1.6 0 0 1-1.6 1.6h-5.2a1.6 1.6 0 0 1-1.6-1.6V8.4l1.6-2.2z"/><path d="M9 3.4h6"/><path d="M8.4 12.8h7.2"/>'
    },
    split: {
      b: '<path d="M4.2 12h6.4M10.6 12 15 6.8h4.6M10.6 12l4.4 5.2h4.6"/><path d="M17.2 4.4 19.8 6.8l-2.6 2.4M17.2 14.8l2.6 2.4-2.6 2.4"/>'
    },
    lineage: {
      b: '<circle cx="12" cy="18.8" r="2.1"/><path d="M12 16.7v-5.5M12 11.2H6.8M12 11.2h5.2M6.8 11.2V8.6M17.2 11.2V8.6"/><circle cx="6.8" cy="7" r="1.7"/><circle cx="17.2" cy="7" r="1.7"/>'
    },
    stats: {
      f: '<path d="M6.4 19.4v-3.4h4v3.4zM10 19.4V8.4h4v11zM13.6 19.4v-6.4h4v6.4z"/>',
      b: '<path d="M3.4 20.4h17.2"/><path d="M6.4 19.4v-4.6M12 19.4V8.4M17.6 19.4v-7.6" stroke-width="4"/>'
    },
    home: {
      b: '<path d="M3.4 10.6 12 3.4l8.6 7.2"/><path d="M5.6 9.6v10.4a1.4 1.4 0 0 0 1.4 1.4h10a1.4 1.4 0 0 0 1.4-1.4V9.6"/><path d="M9.6 21.4v-5.8h4.8v5.8"/>'
    },
    settings: {
      b: '<path d="M3.6 7.4h3.2M11 7.4h9.4M3.6 12h9.6M17.2 12h3.2M3.6 16.6h2.2M9.8 16.6h10.6"/><circle cx="9" cy="7.4" r="1.9"/><circle cx="15.4" cy="12" r="1.9"/><circle cx="7.8" cy="16.6" r="1.9"/>'
    },
    log: {
      b: '<rect x="5" y="4.4" width="14.4" height="17" rx="2.6"/><path d="M8.6 4.4V2.2M12 4.4V2.2M15.4 4.4V2.2"/><path d="M8.4 9.6h8.2M8.4 13.2h8.2M8.4 16.8h5"/>'
    },
    info: {
      b: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11.2v5.2"/><path d="M12 7.8h.01"/>'
    },
    alert: {
      f: '<circle cx="12" cy="12" r="10.4"/>',
      b: '<path d="M12 3.4v11.4" stroke-width="2.6"/><path d="M12 19.4h.01" stroke-width="2.6"/>'
    },
    minus: { b: '<path d="M5.4 12h13.2"/>' },
    refresh: {
      b: '<path d="M12 5a7 7 0 1 0 7 7"/><path d="M16.4 14.6 19 12l2.6 2.6"/>'
    },
    target: {
      b: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.2"/>'
    },
    grid: {
      b: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="2.8"/><path d="M3.6 12h16.8M12 3.6v16.8"/>'
    },
    list: {
      b: '<path d="M8.6 6.6h11.8M8.6 12h11.8M8.6 17.4h11.8"/><path d="M4.4 6.6h.01M4.4 12h.01M4.4 17.4h.01"/>'
    },
    lock: {
      b: '<rect x="4.6" y="10.4" width="14.8" height="10.6" rx="2.8"/><path d="M8.2 10.4V7.6a3.8 3.8 0 0 1 7.6 0v2.8"/><path d="M12 14.6v2.4"/>'
    }
  };

  /* 规范要求的全部图标名（顺序即 iconNames() 的顺序） */
  var ICON_ORDER = [
    'flask', 'dish', 'plate', 'spinner', 'syringe', 'snowflake', 'thermometer', 'chart', 'book', 'gear',
    'clock', 'warning', 'check', 'plus', 'x', 'play', 'pause', 'fast', 'dna', 'drop', 'trash', 'freeze',
    'thaw', 'count', 'magnifier', 'heart', 'star', 'bug', 'moon', 'sun', 'download', 'upload', 'edit',
    'chevron-right', 'chevron-down', 'chevron-left', 'search', 'filter', 'calendar', 'beaker', 'pipette',
    'glove', 'mask', 'incubator', 'freezer', 'tank', 'lab', 'cells', 'passage', 'media', 'split', 'lineage',
    'stats', 'home', 'settings', 'log', 'info', 'alert', 'minus', 'refresh', 'target', 'grid', 'list', 'lock'
  ];

  /* 未知 key 的友好占位：一个圆角方框 + 问号 */
  var ICON_PLACEHOLDER = {
    b: '<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="4.4"/>' +
       '<path d="M9.4 9.4a2.7 2.7 0 1 1 3.6 2.5c-.8.3-1.2.9-1.2 1.7v.5"/>' +
       '<path d="M12 17.2h.01"/>'
  };

  /* ------------------------------------------------------------ icon(size) */
  function icon(name, opts) {
    opts = opts || {};
    var size = opts.size || 20;
    var sw = opts.stroke || 2;
    var def = ICONS[name] || ICON_PLACEHOLDER;
    var inner = '';
    if (opts.fill) inner += '<g fill="' + opts.fill + '" stroke="none">' + (def.f || '') + '</g>';
    inner += def.b;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + size + '" height="' + size +
      '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"' +
      ' aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  function iconNames() { return ICON_ORDER.slice(); }

  /* ==========================================================================
   *  吉祥物：圆滚滚的细胞，穿一件小小白大褂
   *  viewBox 0 0 200 200
   * ======================================================================== */
  function sparkle(x, y, r, color) {
    var d = 'M0 ' + (-r) + ' L' + (r * 0.26) + ' ' + (-r * 0.26) + ' L' + r + ' 0 L' + (r * 0.26) + ' ' + (r * 0.26) +
            ' L0 ' + r + ' L' + (-r * 0.26) + ' ' + (r * 0.26) + ' L' + (-r) + ' 0 L' + (-r * 0.26) + ' ' + (-r * 0.26) + ' Z';
    return el('g', { transform: 'translate(' + x + ' ' + y + ')' },
      el('path', { d: d, fill: color, stroke: OUTLINE, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }));
  }

  function mascot(opts) {
    opts = opts || {};
    var size = opts.size || 160;
    var mood = opts.mood || 'happy';
    if (mood !== 'happy' && mood !== 'wave' && mood !== 'think' && mood !== 'sleep') mood = 'happy';
    var name = opts.name == null ? '' : String(opts.name);
    var s = [];
    var OL = OUTLINE;

    /* 影子 */
    s.push(el('ellipse', { cx: 100, cy: 187, rx: 48, ry: 7.5, fill: SHADOW }));

    /* 脚（有铭牌时不画，避免打架） */
    if (!name) {
      s.push(el('ellipse', { cx: 84, cy: 179, rx: 10, ry: 6, fill: YELLOW, stroke: OL, 'stroke-width': 2.6 }));
      s.push(el('ellipse', { cx: 116, cy: 179, rx: 10, ry: 6, fill: YELLOW, stroke: OL, 'stroke-width': 2.6 }));
    }

    /* 身体 + 细胞核 */
    s.push(el('circle', { cx: 100, cy: 98, r: 54, fill: '#eaf8f5', stroke: OL, 'stroke-width': 3.4 }));
    s.push(el('circle', { cx: 74, cy: 64, r: 10.5, fill: '#cbeae4', stroke: OL, 'stroke-width': 2.4 }));
    s.push(el('circle', { cx: 74, cy: 64, r: 4, fill: '#9fdcd2' }));

    /* 手臂（描边两层：棕边 + 身体色内芯） */
    function arm(d, hx, hy) {
      return el('path', { d: d, fill: 'none', stroke: OL, 'stroke-width': 13, 'stroke-linecap': 'round' }) +
             el('path', { d: d, fill: 'none', stroke: '#eaf8f5', 'stroke-width': 8, 'stroke-linecap': 'round' }) +
             el('circle', { cx: hx, cy: hy, r: 7.5, fill: '#eaf8f5', stroke: OL, 'stroke-width': 2.6 });
    }
    var leftArmDown = 'M54 122C44 126 38 132 36 138';
    var rightArmDown = 'M146 122C156 126 162 132 164 138';
    var leftArmUp = 'M54 120C44 114 38 104 40 92';
    var rightArmChin = 'M146 122C152 118 152 110 146 106';

    /* 大褂 */
    s.push(el('path', {
      d: 'M100 134c-19 0-33 10-37 25l-4 18c-.4 1.8 1 3.4 2.8 3.4h76.4c1.8 0 3.2-1.6 2.8-3.4l-4-18c-4-15-18-25-37-25z',
      fill: CREAM, stroke: OL, 'stroke-width': 3.4
    }));
    s.push(el('path', { d: 'M100 134l-11 9M100 134l11 9', fill: 'none', stroke: OL, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    s.push(el('path', { d: 'M100 136v43', fill: 'none', stroke: OL, 'stroke-width': 2.4, opacity: .55 }));
    s.push(el('circle', { cx: 100, cy: 150, r: 3, fill: TEAL, stroke: OL, 'stroke-width': 1.8 }));
    s.push(el('circle', { cx: 100, cy: 164, r: 3, fill: TEAL, stroke: OL, 'stroke-width': 1.8 }));
    s.push(el('rect', { x: 70, y: 152, width: 19, height: 15, rx: 5, fill: 'none', stroke: OL, 'stroke-width': 2.4 }));
    s.push(el('path', { d: 'M75 152v-9', fill: 'none', stroke: YELLOW, 'stroke-width': 3.4, 'stroke-linecap': 'round' }));

    /* 手臂 */
    if (mood === 'wave') {
      s.push(arm(rightArmDown, 165, 140));
      s.push(arm(leftArmUp, 41, 88));
      s.push(el('path', { d: 'M28 96c-5-6-5-16 0-22', fill: 'none', stroke: TEAL, 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
      s.push(el('path', { d: 'M20 90c-4-5-4-13 0-18', fill: 'none', stroke: TEAL, 'stroke-width': 2.8, 'stroke-linecap': 'round', opacity: .7 }));
    } else if (mood === 'think') {
      s.push(arm(leftArmDown, 35, 140));
      s.push(arm(rightArmChin, 145, 103));
    } else {
      s.push(arm(leftArmDown, 35, 140));
      s.push(arm(rightArmDown, 165, 140));
    }

    /* 脸：腮红 */
    s.push(el('ellipse', { cx: 58, cy: 108, rx: 10, ry: 6, fill: PINK, opacity: .5 }));
    s.push(el('ellipse', { cx: 142, cy: 108, rx: 10, ry: 6, fill: PINK, opacity: .5 }));

    /* 眼睛 */
    if (mood === 'sleep') {
      s.push(el('path', { d: 'M69 86q9 9 18 0', fill: 'none', stroke: OL, 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
      s.push(el('path', { d: 'M113 86q9 9 18 0', fill: 'none', stroke: OL, 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
    } else {
      var px = 0, py = 0;
      if (mood === 'think') { px = 2.4; py = -2.6; }
      s.push(el('ellipse', { cx: 78, cy: 88, rx: 11, ry: 12.5, fill: '#ffffff', stroke: OL, 'stroke-width': 2.6 }));
      s.push(el('ellipse', { cx: 122, cy: 88, rx: 11, ry: 12.5, fill: '#ffffff', stroke: OL, 'stroke-width': 2.6 }));
      s.push(el('circle', { cx: 79 + px, cy: 90 + py, r: 5.8, fill: '#4a3a24' }));
      s.push(el('circle', { cx: 123 + px, cy: 90 + py, r: 5.8, fill: '#4a3a24' }));
      s.push(el('circle', { cx: 76 + px, cy: 85 + py, r: 2.8, fill: '#ffffff' }));
      s.push(el('circle', { cx: 120 + px, cy: 85 + py, r: 2.8, fill: '#ffffff' }));
      s.push(el('circle', { cx: 82.5 + px, cy: 94 + py, r: 1.4, fill: '#ffffff', opacity: .8 }));
      s.push(el('circle', { cx: 126.5 + px, cy: 94 + py, r: 1.4, fill: '#ffffff', opacity: .8 }));
    }

    /* 嘴 */
    if (mood === 'wave') {
      s.push(el('path', { d: 'M88 112c4 12 20 12 24 0z', fill: '#f6a0a0', stroke: OL, 'stroke-width': 2.8, 'stroke-linejoin': 'round' }));
    } else if (mood === 'think') {
      s.push(el('path', { d: 'M92 116q8 6 16-2', fill: 'none', stroke: OL, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    } else if (mood === 'sleep') {
      s.push(el('ellipse', { cx: 100, cy: 115, rx: 6, ry: 7, fill: '#f6a0a0', stroke: OL, 'stroke-width': 2.6 }));
    } else {
      s.push(el('path', { d: 'M90 112q10 11 20 0', fill: 'none', stroke: OL, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    }

    /* 心情小装饰 */
    if (mood === 'happy') {
      s.push(sparkle(42, 56, 8, YELLOW));
      s.push(sparkle(158, 48, 6.5, TEAL));
    } else if (mood === 'think') {
      s.push(el('circle', { cx: 150, cy: 58, r: 5.5, fill: CREAM, stroke: OL, 'stroke-width': 2.2 }));
      s.push(el('circle', { cx: 164, cy: 42, r: 8, fill: CREAM, stroke: OL, 'stroke-width': 2.4 }));
      s.push(el('circle', { cx: 176, cy: 24, r: 12, fill: CREAM, stroke: OL, 'stroke-width': 2.6 }));
      s.push(el('g', { transform: 'translate(176 24)' },
        el('path', { d: 'M-3.4-2.4a3.4 3.4 0 1 1 4.6 3.2c-.9.4-1.3 1-1.3 1.9v.5', fill: 'none', stroke: OL, 'stroke-width': 2.4, 'stroke-linecap': 'round' }) +
        el('path', { d: 'M0 6.4h.01', fill: 'none', stroke: OL, 'stroke-width': 2.4, 'stroke-linecap': 'round' })));
    } else if (mood === 'sleep') {
      s.push(el('path', { d: 'M146 62h12l-12 12h12', fill: 'none', stroke: TEAL, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .9 }));
      s.push(el('path', { d: 'M166 36h9l-9 9h9', fill: 'none', stroke: TEAL, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .7 }));
    }

    /* 名字铭牌 */
    if (name) {
      var label = name.length > 14 ? name.slice(0, 13) + '\u2026' : name;
      var tw = textWidth(label, 12);
      var pw = Math.max(64, Math.min(190, Math.round(tw + 26)));
      s.push(el('rect', { x: 100 - pw / 2, y: 174, width: pw, height: 22, rx: 11, fill: CREAM, stroke: OL, 'stroke-width': 2.6 }));
      s.push(el('text', {
        x: 100, y: 189.5, 'text-anchor': 'middle', 'font-family': FONT, 'font-size': 12, 'font-weight': 700, fill: TEXT
      }, esc(label)));
    }

    return wrap(200, 200, size, size, s.join(''));
  }

  /* ==========================================================================
   *  徽章 badge —— 圆角药丸 + 文字
   * ======================================================================== */
  function badge(opts) {
    opts = opts || {};
    var txt = opts.text == null ? '' : String(opts.text);
    var color = opts.color || TEAL;
    var size = opts.size || 11;
    var dark = !!opts.dark;
    var pad = Math.round(size * 0.8);
    var w = Math.max(size * 2, Math.round(textWidth(txt, size) + pad * 2));
    var h = Math.max(16, Math.round(size * 1.9));
    var ink = inkOn(color);
    var body =
      el('rect', {
        x: 1.2, y: 1.2, width: w - 2.4, height: h - 2.4, rx: (h - 2.4) / 2,
        fill: color, stroke: dark ? 'rgba(248,248,240,.85)' : OUTLINE, 'stroke-width': 2
      }) +
      el('text', {
        x: w / 2, y: h / 2 + size * 0.36, 'text-anchor': 'middle', 'font-family': FONT,
        'font-size': size, 'font-weight': 700, fill: ink
      }, esc(txt));
    return wrap(w, h, w, h, body);
  }

  /* ==========================================================================
   *  对话气泡 bubble —— 圆角矩形 + 小尾巴 + 暖阴影
   * ======================================================================== */
  function bubble(opts) {
    opts = opts || {};
    var W = Math.max(48, Math.round(opts.width || 120));
    var H = Math.max(34, Math.round(opts.height || 56));
    var color = opts.color || CREAM;
    var stroke = opts.stroke || OUTLINE;
    var tail = opts.tail === 'bottom' || opts.tail === 'bottom-right' ? opts.tail : 'bottom-left';
    var sw = 3.2;
    var tailH = 13;
    var bodyH = H - tailH - 2;
    var rx = Math.min(16, bodyH / 2);
    var yb = 1.6 + bodyH;                              // 气泡下沿
    var tw = Math.min(14, W * 0.13);                   // 尾巴宽度（小气泡自动收窄）
    var tx = tail === 'bottom' ? W * 0.5 : (tail === 'bottom-right' ? W * 0.74 : W * 0.26);
    tx = Math.max(2 + tw, Math.min(W - 2 - tw * 0.5, tx));
    var s = [];
    s.push(el('rect', { x: 1.6, y: 4.4, width: W - 3.2, height: bodyH, rx: rx, fill: SHADOW }));
    s.push(el('path', {
      d: 'M' + (tx - tw) + ' ' + (yb - 1) + 'L' + (tx + tw * 0.5) + ' ' + (yb - 1) + 'L' + (tx - tw * 0.36) + ' ' + (yb + tailH) + 'Z',
      fill: color, stroke: stroke, 'stroke-width': sw, 'stroke-linejoin': 'round'
    }));
    s.push(el('rect', { x: 1.6, y: 1.6, width: W - 3.2, height: bodyH, rx: rx, fill: color, stroke: stroke, 'stroke-width': sw }));
    s.push(el('rect', { x: tx - tw * 0.8, y: yb - 4.4, width: tw * 1.2, height: 5.6, fill: color }));  // 抹掉接缝
    return wrap(W, H, W, H, s.join(''));
  }

  /* ==========================================================================
   *  评级 rating —— 一排小心心
   * ======================================================================== */
  function rating(opts) {
    opts = opts || {};
    var max = Math.max(1, Math.round(opts.max || 5));
    var size = opts.size || 14;
    var color = opts.color || PINK;
    var value = Math.max(0, Math.min(max, Math.round(opts.value == null ? 0 : opts.value)));
    var slot = size * 1.2;
    var W = Math.round(slot * max);
    var H = Math.round(size * 1.02);
    var sc = (size / 24).toFixed(4);
    var d = 'M12 21.2S3.6 16.1 3.6 10.2a4.7 4.7 0 0 1 8.4-2.9 4.7 4.7 0 0 1 8.4 2.9c0 5.9-8.4 11-8.4 11z';
    var s = [];
    for (var i = 0; i < max; i++) {
      var tx = i * slot + (slot - size) / 2;
      var on = i < value;
      s.push(el('g', { transform: 'translate(' + tx.toFixed(2) + ' ' + (-size * 0.04).toFixed(2) + ') scale(' + sc + ')' },
        el('path', {
          d: d, fill: on ? color : 'none', stroke: on ? OUTLINE : color,
          'stroke-width': 3.2, 'stroke-linejoin': 'round', opacity: on ? 1 : 0.4
        })));
    }
    return wrap(W, H, W, H, s.join(''));
  }

  /* ==========================================================================
   *  进度条 meter —— 圆角轨道 + 高光填充（可带标签与百分比）
   * ======================================================================== */
  function meter(opts) {
    opts = opts || {};
    var W = Math.max(40, Math.round(opts.width || 160));
    var bh = Math.max(8, Math.round(opts.height || 14));
    var color = opts.color || GREEN;
    var track = opts.track || '#e8e2cf';
    var label = opts.label == null ? null : String(opts.label);
    var v = opts.value == null ? 0 : Number(opts.value);
    if (!isFinite(v)) v = 0;
    v = Math.max(0, Math.min(1, v));
    var top = label ? 16 : 0;
    var H = bh + top;
    var s = [];
    if (label) {
      s.push(el('text', { x: 1, y: 11, 'font-family': FONT, 'font-size': 11, 'font-weight': 700, fill: TEXT }, esc(label)));
      s.push(el('text', {
        x: W - 1, y: 11, 'text-anchor': 'end', 'font-family': FONT, 'font-size': 11, 'font-weight': 700, fill: TEXT
      }, Math.round(v * 100) + '%'));
    }
    s.push(el('rect', {
      x: 1.2, y: top + 1.2, width: W - 2.4, height: bh - 2.4, rx: (bh - 2.4) / 2,
      fill: track, stroke: OUTLINE, 'stroke-width': 2.4
    }));
    var fw = (W - 6) * v;
    if (fw > 0.8) {
      s.push(el('rect', { x: 3, y: top + 3, width: fw, height: bh - 6, rx: Math.max(1.5, (bh - 6) / 2), fill: color }));
      if (fw > 14) {
        s.push(el('rect', {
          x: 5, y: top + 4.4, width: fw - 4, height: Math.max(2, (bh - 8) / 2), rx: Math.max(1, (bh - 8) / 4),
          fill: 'rgba(255,255,255,.34)'
        }));
      }
    }
    return wrap(W, H, W, H, s.join(''));
  }

  /* ---------------------------------------------------------------- export */
  CC.Art.ui = {
    icon: icon,
    iconNames: iconNames,
    mascot: mascot,
    badge: badge,
    bubble: bubble,
    rating: rating,
    meter: meter
  };
})();
