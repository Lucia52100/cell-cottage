/* 细胞小屋 · 工具层
   无依赖。所有模块共用。 */
(function () {
  'use strict';
  window.CC = window.CC || {};

  var U = {};

  /* ── 数学 ── */
  U.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.round = function (v, d) { var p = Math.pow(10, d || 0); return Math.round(v * p) / p; };
  U.sum = function (arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += (f ? f(arr[i], i) : arr[i]) || 0; return s; };
  U.avg = function (arr, f) { return arr.length ? U.sum(arr, f) / arr.length : 0; };
  U.maxBy = function (arr, f) { var b = null, bv = -Infinity; for (var i = 0; i < arr.length; i++) { var v = f(arr[i]); if (v > bv) { bv = v; b = arr[i]; } } return b; };
  U.groupBy = function (arr, f) { var m = {}; for (var i = 0; i < arr.length; i++) { var k = f(arr[i]); (m[k] = m[k] || []).push(arr[i]); } return m; };
  U.uniq = function (arr) { var s = [], seen = {}; for (var i = 0; i < arr.length; i++) { var k = String(arr[i]); if (!seen[k]) { seen[k] = 1; s.push(arr[i]); } } return s; };
  U.sortBy = function (arr, f, desc) { return arr.slice().sort(function (a, b) { var x = f(a), y = f(b); if (x < y) return desc ? 1 : -1; if (x > y) return desc ? -1 : 1; return 0; }); };

  /* ── 随机 ── */
  U.mulberry32 = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hashStr = function (s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  U.uid = function (p) {
    U._n = (U._n || 0) + 1;
    return (p || 'id') + '-' + Date.now().toString(36) + '-' + U._n.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  };

  /* ── 颜色 ── */
  U.hex2rgb = function (h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  U.rgb2hex = function (r, g, b) {
    var f = function (v) { var s = U.clamp(Math.round(v), 0, 255).toString(16); return s.length < 2 ? '0' + s : s; };
    return '#' + f(r) + f(g) + f(b);
  };
  U.mixHex = function (a, b, t) {
    var x = U.hex2rgb(a), y = U.hex2rgb(b);
    return U.rgb2hex(U.lerp(x[0], y[0], t), U.lerp(x[1], y[1], t), U.lerp(x[2], y[2], t));
  };
  U.lighten = function (hex, t) { return U.mixHex(hex, '#ffffff', t); };
  U.darken = function (hex, t) { return U.mixHex(hex, '#000000', t); };
  U.alpha = function (hex, a) {
    var c = U.hex2rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  };

  /* ── 数字格式 ── */
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  U.sup = function (n) { return String(n).split('').map(function (c) { return SUP[c] || c; }).join(''); };

  U.fmtCells = function (n) {
    if (n == null || isNaN(n)) return '—';
    n = Number(n);
    if (n === 0) return '0';
    var abs = Math.abs(n);
    if (abs < 10000) return Math.round(n).toLocaleString('en-US');
    var e = Math.floor(Math.log10(abs));
    var m = n / Math.pow(10, e);
    return m.toFixed(m < 10 ? 2 : 1) + '×10' + U.sup(e);
  };
  U.fmtNum = function (n, d) {
    if (n == null || isNaN(n)) return '—';
    d = d == null ? 0 : d;
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  U.fmtPct = function (v, d) { return U.round(v * 100, d == null ? 0 : d) + '%'; };
  U.fmtSci = function (n, d) {
    if (n == null || isNaN(n) || n === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(n)));
    var m = n / Math.pow(10, e);
    return m.toFixed(d == null ? 2 : d) + '×10' + U.sup(e);
  };
  /** 密度显示：cells/cm² 或 cells/mL */
  U.fmtDensity = function (n, perMl) {
    if (n == null || isNaN(n)) return '—';
    var abs = Math.abs(n);
    if (abs < 10000) return Math.round(n).toLocaleString('en-US') + (perMl ? '/mL' : '/cm²');
    var e = Math.floor(Math.log10(abs));
    var m = n / Math.pow(10, e);
    return m.toFixed(m < 10 ? 1 : 0) + '×10' + U.sup(e) + (perMl ? '/mL' : '/cm²');
  };

  /* ── 时间格式 ── */
  U.MS_H = 3600000;
  U.fmtDur = function (hours) {
    if (hours == null || isNaN(hours)) return '—';
    var h = Math.abs(hours);
    if (h < 1) return Math.round(h * 60) + ' 分钟';
    if (h < 48) return U.round(h, 1) + ' 小时';
    return U.round(h / 24, 1) + ' 天';
  };
  U.fmtDurShort = function (hours) {
    if (hours == null || isNaN(hours)) return '—';
    var h = Math.abs(hours);
    if (h < 1) return Math.round(h * 60) + 'm';
    if (h < 24) return U.round(h, h < 10 ? 1 : 0) + 'h';
    return U.round(h / 24, 1) + 'd';
  };
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  U.fmtClock = function (ms) {
    var d = new Date(ms);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  };
  U.fmtDate = function (ms) {
    var d = new Date(ms);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WD[d.getDay()];
  };
  U.fmtDateFull = function (ms) {
    var d = new Date(ms);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  U.fmtDateTime = function (ms) {
    if (!ms) return '—';
    return U.fmtDateFull(ms) + ' ' + U.fmtClock(ms);
  };
  U.fmtAgo = function (ms, now) {
    if (!ms) return '从未';
    var dh = (now - ms) / U.MS_H;
    if (dh < 0.02) return '刚刚';
    return U.fmtDurShort(dh) + '前';
  };

  /* ── DOM ── */
  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  /** html 字符串 → 单个元素 */
  U.h = function (html) {
    var t = document.createElement('template');
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  };
  U.el = function (tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] != null) e.setAttribute(k, attrs[k]); }
    if (html != null) e.innerHTML = html;
    return e;
  };
  U.clear = function (node) { while (node && node.firstChild) node.removeChild(node.firstChild); return node; };
  U.on = function (node, ev, sel, fn) {
    if (typeof sel === 'function') { node.addEventListener(ev, sel); return; }
    node.addEventListener(ev, function (e) {
      var t = e.target.closest(sel);
      if (t && node.contains(t)) fn.call(t, e, t);
    });
  };
  U.setHTML = function (node, html) { if (node) node.innerHTML = html; return node; };

  /* ── 其它 ── */
  U.debounce = function (fn, ms) {
    var t = null;
    return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); };
  };
  U.throttle = function (fn, ms) {
    var last = 0, t = null;
    return function () {
      var a = arguments, s = this, now = Date.now();
      if (now - last >= ms) { last = now; fn.apply(s, a); }
      else { clearTimeout(t); t = setTimeout(function () { last = Date.now(); fn.apply(s, a); }, ms - (now - last)); }
    };
  };
  U.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.pick = function (o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; }); return r; };

  /* ── 存储（file:// 下 localStorage 可能被限制，做降级） ── */
  U.storage = (function () {
    var ok = false, mem = {};
    try {
      var k = '__cc_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      ok = true;
    } catch (e) { ok = false; }
    return {
      available: ok,
      get: function (k) { try { return ok ? window.localStorage.getItem(k) : (mem[k] === undefined ? null : mem[k]); } catch (e) { return mem[k] || null; } },
      set: function (k, v) { try { if (ok) window.localStorage.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; } },
      del: function (k) { try { if (ok) window.localStorage.removeItem(k); else delete mem[k]; } catch (e) { delete mem[k]; } }
    };
  })();

  U.download = function (filename, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
      return true;
    } catch (e) { return false; }
  };

  U.copy = function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text); return true; }
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var r = document.execCommand('copy');
      document.body.removeChild(ta);
      return r;
    } catch (e) { return false; }
  };

  /* 血清写法：0% 的时候不要写成"0% 无血清" */
  U.serumText = function (pct, type) {
    var p = Number(pct);
    if (!isFinite(p)) p = 0;
    var t = String(type || 'FBS');
    if (p <= 0) return t === 'serum-free' ? '无血清' : '不含血清';
    return U.round(p, 1) + '% ' + t;
  };

  /* 形态英文键 → 中文标签 */
  U.MORPH_TEXT = {
    epithelial: '上皮样（铺路石状）', fibroblast: '成纤维样（长梭形）', lymphoblast: '淋巴母细胞样（悬浮成团）',
    monocyte: '单核/巨噬样（贴壁伸展）', neuron: '神经元样（带突起）', colony: '克隆团（聚成穹顶）',
    spindle: '纺锤形（细长贴壁）'
  };
  U.morphText = function (m) { return U.MORPH_TEXT[m] || String(m || '—'); };

  CC.Util = U;
})();
