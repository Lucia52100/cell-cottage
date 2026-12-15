/* 细胞小屋 · 手账版 — 基础工具
   只依赖 js/core/util.js 与 js/art/*.js。 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var C = window.CC.Util;
  var U = {};

  U.DAY = 86400000;
  U.HOUR = 3600000;

  /* ── 数字 / 文本 ── */
  U.clamp = C.clamp;
  U.round = C.round;
  U.esc = C.esc;
  U.uid = C.uid;
  U.sum = C.sum;
  U.groupBy = C.groupBy;
  U.uniq = C.uniq;
  U.sortBy = C.sortBy;
  U.mulberry32 = C.mulberry32;
  U.fmtCells = C.fmtCells;
  U.fmtSci = C.fmtSci;
  U.fmtNum = C.fmtNum;
  U.fmtPct = C.fmtPct;
  U.fmtDensity = C.fmtDensity;
  U.fmtDurShort = C.fmtDurShort;
  U.fmtClock = C.fmtClock;
  U.fmtDateFull = C.fmtDateFull;
  U.fmtAgo = C.fmtAgo;
  U.morphText = C.morphText;
  U.serumText = C.serumText;
  U.storage = C.storage;
  U.download = C.download;
  U.copy = C.copy;
  U.clone = C.clone;

  U.title = function (s) { return String(s == null ? '' : s).trim(); };
  U.trunc = function (s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  U.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  /* ── 日期（全部按本地时区，日历天而不是 24h） ── */
  U.startOfDay = function (ms) {
    var d = new Date(ms == null ? Date.now() : ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  U.endOfDay = function (ms) { return U.startOfDay(ms) + U.DAY - 1; };
  U.dateKey = function (ms) {
    var d = new Date(ms == null ? Date.now() : ms);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  U.keyToDate = function (key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
    if (!m) return new Date(NaN);
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  };
  U.keyToMs = function (key) { return U.keyToDate(key).getTime(); };
  U.addDays = function (ms, n) {
    var d = new Date(ms);
    d.setDate(d.getDate() + n);
    return d.getTime();
  };
  U.addMonths = function (ms, n) {
    var d = new Date(ms);
    var day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d.getTime();
  };
  U.diffDays = function (a, b) { return Math.round((U.startOfDay(a) - U.startOfDay(b)) / U.DAY); };
  U.daysSince = function (ms) { return ms ? Math.max(0, U.diffDays(Date.now(), ms)) : 0; };
  U.sameDay = function (a, b) { return U.dateKey(a) === U.dateKey(b); };
  U.isToday = function (ms) { return U.sameDay(ms, Date.now()); };

  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  U.weekday = function (ms) { return WD[new Date(ms).getDay()]; };
  U.weekdayShort = function (ms) { return ['日', '一', '二', '三', '四', '五', '六'][new Date(ms).getDay()]; };
  U.fmtDate = function (ms) {
    var d = new Date(ms);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  };
  U.fmtDateDot = function (ms) {
    var d = new Date(ms);
    return (d.getMonth() + 1) + '.' + d.getDate();
  };
  U.fmtDateLong = function (ms) {
    var d = new Date(ms);
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · ' + WD[d.getDay()];
  };
  U.fmtDateTime = function (ms) { return U.fmtDate(ms) + ' ' + U.fmtClock(ms); };
  U.fmtRelativeDay = function (ms, now) {
    var d = U.diffDays(ms, now == null ? Date.now() : now);
    if (d === 0) return '今天';
    if (d === -1) return '昨天';
    if (d === 1) return '明天';
    if (d === 2) return '后天';
    if (d === -2) return '前天';
    if (d > 0 && d < 7) return d + ' 天后';
    if (d < 0 && d > -7) return (-d) + ' 天前';
    return U.fmtDate(ms);
  };
  U.fmtWhen = function (ms, now) {
    now = now == null ? Date.now() : now;
    var d = U.diffDays(ms, now);
    if (d === 0) return '今天 ' + U.fmtClock(ms);
    if (d === -1) return '昨天 ' + U.fmtClock(ms);
    return U.fmtDate(ms) + ' ' + U.fmtClock(ms);
  };
  U.fmtSince = function (ms, now) {
    if (!ms) return '还没有';
    now = now == null ? Date.now() : now;
    var d = U.diffDays(now, ms);
    if (d <= 0) return '今天';
    if (d === 1) return '昨天';
    return d + ' 天前';
  };
  U.fmtAge = function (ms, now) {
    if (!ms) return '—';
    var d = U.diffDays(now == null ? Date.now() : now, ms);
    if (d <= 0) return '今天建立';
    return '第 ' + (d + 1) + ' 天';
  };
  U.monthTitle = function (ms) {
    var d = new Date(ms);
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月';
  };
  U.monthGrid = function (ms) {
    var first = new Date(ms);
    first.setDate(1);
    first.setHours(0, 0, 0, 0);
    var offset = (first.getDay() + 6) % 7; // 周一开头
    var start = U.addDays(first.getTime(), -offset);
    var days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    var cells = Math.max(35, Math.ceil((offset + days) / 7) * 7);
    var out = [];
    for (var i = 0; i < cells; i++) out.push(U.addDays(start, i));
    return out;
  };
  U.isoWeek = function (ms) {
    var d = new Date(U.startOfDay(ms));
    var day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day + 3);
    var firstThu = new Date(d.getFullYear(), 0, 4);
    var fDay = (firstThu.getDay() + 6) % 7;
    firstThu.setDate(firstThu.getDate() - fDay + 3);
    return 1 + Math.round((d - firstThu) / (7 * U.DAY));
  };
  U.weekStart = function (ms) {
    var d = new Date(U.startOfDay(ms));
    var off = (d.getDay() + 6) % 7;
    return U.addDays(d.getTime(), -off);
  };
  U.dayIndex = function (ms) { return (new Date(ms).getDay() + 6) % 7; };
  U.greeting = function (now) {
    var h = new Date(now == null ? Date.now() : now).getHours();
    if (h < 5) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  };

  /* ── DOM ── */
  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.el = function (tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v == null) continue;
        if (k === 'class') e.className = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'style' && typeof v === 'object') { for (var s in v) e.style[s] = v[s]; }
        else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else if (k === 'dataset') { for (var d in v) e.dataset[d] = v[d]; }
        else e.setAttribute(k, v);
      }
    }
    if (html != null) e.innerHTML = html;
    return e;
  };
  U.frag = function (html) {
    var t = document.createElement('template');
    t.innerHTML = String(html == null ? '' : html).trim();
    return t.content;
  };
  U.clear = function (node) { while (node && node.firstChild) node.removeChild(node.firstChild); return node; };
  U.on = function (node, ev, sel, fn) {
    if (typeof sel === 'function') { node.addEventListener(ev, sel); return function () { node.removeEventListener(ev, sel); }; }
    var h = function (e) {
      var t = e.target.closest(sel);
      if (t && node.contains(t)) fn.call(t, e, t);
    };
    node.addEventListener(ev, h);
    return function () { node.removeEventListener(ev, h); };
  };
  U.debounce = C.debounce;
  U.throttle = C.throttle;
  U.lighten = function (hex, t) { return C.mixHex(hex, '#ffffff', t); };
  U.darken = function (hex, t) { return C.mixHex(hex, '#000000', t); };

  /* ── 图标 / 细胞头像 ── */
  U.icon = function (name, opts) {
    opts = opts || {};
    try { return window.CC.Art.ui.icon(name, opts); } catch (e) { return ''; }
  };
  U.face = function (line, size, seed, mood) {
    try {
      return window.CC.Art.cells.face({
        morphology: (line && line.morphology) || 'epithelial',
        color: (line && line.color) || '#2F8F83',
        accent: (line && line.accent) || '#8FE3D8',
        accessory: (line && line.accessory) || 'none',
        seed: seed || 7,
        mood: mood || 'happy',
        size: size || 48
      });
    } catch (e) { return ''; }
  };
  U.initial = function (name) {
    var s = U.title(name);
    if (!s) return '细';
    return /^[\x00-\x7F]/.test(s) ? s.slice(0, 1).toUpperCase() : s.slice(0, 1);
  };
  U.hashPick = function (arr, seed) { return arr[Math.abs(Number(seed) || 0) % arr.length]; };

  /* ── Toast ── */
  var toastTimer = null;
  U.toast = function (msg, opts) {
    opts = opts || {};
    var host = U.$('#toast-host');
    if (!host) { host = U.el('div', { id: 'toast-host', class: 'toast-host', 'aria-live': 'polite' }); document.body.appendChild(host); }
    var node = U.el('div', { class: 'toast' + (opts.kind ? ' toast--' + opts.kind : '') }, U.esc(msg));
    host.appendChild(node);
    requestAnimationFrame(function () { node.classList.add('in'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.classList.remove('in');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 240);
    }, opts.ms || 2200);
  };

  /* ── 保存 / 分享桥 ── */
  U.bridge = function () { return window.CCBridge || null; };
  U.isApp = function () {
    var b = window.CCBridge;
    if (!b) return false;
    try {
      if (b.isApp === true) return true;
      if (typeof b.isApp === 'function') return b.isApp() === true;
    } catch (e) { return true; }
    return true;
  };

  U.saveFile = function (filename, text, mime) {
    var b = U.bridge();
    if (b && b.saveFile) {
      try {
        var r = b.saveFile(filename, text, mime || 'application/json');
        return r !== 'error';
      } catch (e) { /* fall through */ }
    }
    return U.download(filename, text, mime);
  };
  U.share = function (text, title) {
    var b = U.bridge();
    if (b && b.share) { try { b.share(title || '细胞小屋', text); return true; } catch (e) {} }
    if (navigator.share) {
      try { navigator.share({ title: title || '细胞小屋', text: text }); return true; } catch (e) {}
    }
    return U.copy(text);
  };
  U.copyText = function (text) {
    var b = U.bridge();
    if (b && b.copy) { try { b.copy(text); return true; } catch (e) {} }
    return U.copy(text);
  };
  U.haptic = function (ms) {
    var b = U.bridge();
    if (b && b.vibrate) { try { b.vibrate(ms || 12); } catch (e) {} return; }
    if (navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (e) {} }
  };

  NB.U = U;
})();
