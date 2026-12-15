/* 细胞小屋 · 存档与事件总线
   file:// 下 localStorage 可能被限制 → 自动降级到内存态并提示用户导出 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model;

  var S = {
    state: null,
    _subs: {},
    _saveTimer: null,
    _dirty: false,
    saveStatus: 'idle',   // idle | saved | memory | error
    lastSavedAt: 0,
    MAX_EVENTS: 4000
  };

  /* ══ 事件总线 ══ */
  S.on = function (evt, fn) { (S._subs[evt] = S._subs[evt] || []).push(fn); return function () { S.off(evt, fn); }; };
  S.off = function (evt, fn) { var a = S._subs[evt]; if (!a) return; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); };
  S.emit = function (evt, payload) {
    var a = (S._subs[evt] || []).slice();
    for (var i = 0; i < a.length; i++) { try { a[i](payload); } catch (e) { console.error('[CC.Store] listener error on ' + evt, e); } }
    var b = (S._subs['*'] || []).slice();
    for (var j = 0; j < b.length; j++) { try { b[j](evt, payload); } catch (e2) { console.error(e2); } }
  };

  /* ══ 载入 / 保存 ══ */
  S.init = function () {
    var raw = U.storage.get(M.SAVE_KEY);
    var st = null;
    if (raw) {
      try { st = JSON.parse(raw); } catch (e) { console.warn('[CC.Store] 存档解析失败，已备份并新建', e); U.storage.set(M.SAVE_KEY + '.broken.' + Date.now(), raw); }
    }
    S.state = st ? M.migrate(st) : M.blankState();
    if (!st) S.log('system', '建立了新的细胞小屋');
    S.saveStatus = U.storage.available ? 'saved' : 'memory';
    return S.state;
  };

  S.save = function (force) {
    if (!S.state) return;
    S.state.clock.speed = S.state.settings.speed;
    S.state.clock.paused = S.state.settings.paused;
    try {
      var json = JSON.stringify(S.state);
      U.storage.set(M.SAVE_KEY, json);
      S.saveStatus = U.storage.available ? 'saved' : 'memory';
      S.lastSavedAt = Date.now();
      S._dirty = false;
      S.emit('save', { status: S.saveStatus, at: S.lastSavedAt, bytes: json.length });
    } catch (e) {
      console.error('[CC.Store] 保存失败', e);
      S.saveStatus = 'error';
      S.emit('save', { status: 'error', error: String(e) });
    }
  };

  S.saveSoon = function () {
    S._dirty = true;
    clearTimeout(S._saveTimer);
    S._saveTimer = setTimeout(function () { S.save(); }, 420);
  };

  S.reset = function (hard) {
    U.storage.del(M.SAVE_KEY);
    S.state = M.blankState();
    S.save(true);
    S.emit('reset', {});
    S.emit('change', { reason: 'reset' });
  };

  /* ══ 变更 ══ */
  /** 所有写操作走这里：fn(state) → 自动保存 + 广播 */
  S.mutate = function (fn, reason) {
    var r = fn ? fn(S.state) : undefined;
    S.saveSoon();
    S.emit('change', { reason: reason || 'mutate' });
    return r;
  };

  /* ══ 事件日志 ══ */
  S.log = function (type, text, data) {
    if (!S.state) return null;
    var ev = {
      id: U.uid('ev'),
      t: CC.Sim ? CC.Sim.now() : Date.now(),
      realT: Date.now(),
      type: type,
      text: text,
      data: data || null
    };
    S.state.events.push(ev);
    if (S.state.events.length > S.MAX_EVENTS) S.state.events.splice(0, S.state.events.length - S.MAX_EVENTS);
    return ev;
  };
  /** 写日志并广播（用于即时刷新界面） */
  S.logAndEmit = function (type, text, data) {
    var ev = S.log(type, text, data);
    S.emit('event', ev);
    return ev;
  };

  /* ══ 导入导出 ══ */
  S.exportJSON = function () {
    S.save(true);
    return JSON.stringify(S.state, null, 1);
  };

  S.exportFilename = function (ext) {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return 'cell-cottage-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.' + (ext || 'json');
  };

  S.importJSON = function (text) {
    var st;
    try { st = JSON.parse(text); } catch (e) { return { ok: false, error: '不是合法的 JSON 文件' }; }
    if (!st || typeof st !== 'object' || !st.cultures || !st.containers) return { ok: false, error: '文件结构不像细胞小屋的存档' };
    S.state = M.migrate(st);
    S.save(true);
    S.emit('change', { reason: 'import' });
    S.logAndEmit('system', '导入了外部存档');
    return { ok: true, cultures: S.state.cultures.length, containers: S.state.containers.length };
  };

  /* ══ 常用统计（快查） ══ */
  S.vesselCount = function () { return S.state.containers.length; };
  S.aliveCount = function () { return S.state.cultures.filter(function (c) { return c.alive; }).length; };
  S.lineCount = function () { return S.state.lines.length; };
  S.vialCount = function () { return S.state.vials.length; };

  CC.Store = S;
})();
