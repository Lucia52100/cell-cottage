/* 细胞小屋 · 手账版 — 小屋派生层
 *
 * 这一层不保存任何“养成数值”。角色的心情、等级、连续天数、成就
 * 全部从真实的培养物与 entries 计算出来；没有记录就显示未知，
 * 不用随机数或生长曲线补一个好看的状态。
 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var Data = NB.Data;
  var S = NB.Store;
  var Room = NB.Room = {};

  var DAY = 86400000;
  var XP = {
    feed: 4, observe: 2, passage: 8, count: 5, freeze: 6, thaw: 6,
    treat: 4, transfect: 4, myco: 5, stain: 3, note: 1, discard: 1,
    check: 1, harvest: 3
  };
  var LEVELS = [0, 30, 80, 150, 240, 360, 500, 700, 950, 1250];
  var LEVEL_NAMES = ['刚上手', '日常记录者', '稳手', '老练', '细胞管家', '小屋主人', '掌灯人', '老住户', '镇屋之宝', '传说'];

  function active() { return Data.activeCultures(); }
  function entries() { return S.state.entries || []; }

  Room.stateOf = function (c, now) {
    now = now == null ? Date.now() : now;
    if (!c) {
      return { key: 'away', label: '不在了', mood: 'dead', tone: 'muted', reason: '这条记录找不到对应的培养物' };
    }
    if (c.status === 'frozen') {
      return { key: 'away', label: '在液氮里', mood: 'frozen', tone: 'muted', reason: '已冻存，不参与日常提醒' };
    }
    if (c.status === 'contaminated') {
      return { key: 'sick', label: '有异常记录', mood: 'sick', tone: 'danger', reason: '已标记污染，先隔离处理' };
    }
    if (c.status !== 'active') {
      return { key: 'away', label: '已离开', mood: 'dead', tone: 'muted', reason: c.endReason || '这瓶已经结束' };
    }
    if (/阳性|污染/.test(String(c.mycoResult || ''))) {
      return { key: 'sick', label: '有异常记录', mood: 'sick', tone: 'danger', reason: '支原体/污染结果为阳性，先别继续用' };
    }

    var rem = Data.reminders(now, { includeUpcomingDays: 0 }).filter(function (r) { return r.cultureId === c.id; });
    var passage = rem.filter(function (r) { return r.kind === 'passage'; })[0];
    if (passage) {
      return {
        key: 'crowded', label: '该传代看看', mood: 'crowded', tone: 'warn',
        reason: passage.trigger === 'confluence' ? passage.reason : '到了该做传代检查的时间',
        reminder: passage
      };
    }
    var feed = rem.filter(function (r) { return r.kind === 'feed'; })[0];
    if (feed) {
      return { key: 'hungry', label: '该换液了', mood: 'hungry', tone: 'warn', reason: feed.reason || '该换液了', reminder: feed };
    }
    var observe = rem.filter(function (r) { return r.kind === 'observe'; })[0];
    if (observe) {
      return { key: 'sleepy', label: '今天还没看', mood: 'sleepy', tone: 'soft', reason: observe.reason || '今天还没观察', reminder: observe };
    }

    var mine = entries().filter(function (e) { return e.cultureId === c.id; });
    if (!mine.length) {
      return { key: 'unknown', label: '还没记录', mood: 'stressed', tone: 'soft', reason: '记下第一次观察或换液，它才会认识你' };
    }
    return { key: 'happy', label: '暂无到期', mood: 'happy', tone: 'ok', reason: '按现在的节奏，暂时没有到期的事' };
  };

  Room.care = function (now) {
    now = now == null ? Date.now() : now;
    var list = entries();
    var xp = 0;
    list.forEach(function (e) { xp += XP[e.type] || 0; });
    var level = 1;
    for (var i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) level = i + 1;
    var floor = LEVELS[level - 1] || 0;
    var next = LEVELS[level] == null ? null : LEVELS[level];
    var progress = next == null ? 1 : U.clamp((xp - floor) / Math.max(1, next - floor), 0, 1);
    var today = Data.entriesOn(U.dateKey(now)).length;
    var streak = Data.streak(now);
    var due = Data.dueReminders(now).length;
    return {
      xp: xp, level: level, name: LEVEL_NAMES[level - 1] || '记录者',
      floor: floor, next: next, progress: progress, toNext: next == null ? 0 : Math.max(0, next - xp),
      today: today, streak: streak, due: due
    };
  };

  Room.badges = function (now) {
    now = now == null ? Date.now() : now;
    var list = entries();
    var counts = {};
    list.forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; });
    var lines = {};
    active().forEach(function (c) { lines[c.lineId] = true; });
    var care = Room.care(now);
    var notes = list.filter(function (e) { return e.note; }).length;
    var defs = [
      { id: 'first', name: '第一笔', desc: '写下第一条记录', icon: 'edit', n: list.length, need: 1 },
      { id: 'feeder', name: '换液十次', desc: '累计 10 次换液', icon: 'drop', n: counts.feed || 0, need: 10 },
      { id: 'passage', name: '传代五瓶', desc: '累计 5 次传代', icon: 'spinner', n: counts.passage || 0, need: 5 },
      { id: 'streak', name: '连续七天', desc: '连续 7 天有记录', icon: 'star', n: care.streak, need: 7 },
      { id: 'collector', name: '三个细胞系', desc: '同时养 3 个细胞系', icon: 'dna', n: Object.keys(lines).length, need: 3 },
      { id: 'keeper', name: '五瓶在养', desc: '同时照顾 5 个培养物', icon: 'dish', n: active().length, need: 5 },
      { id: 'note', name: '五条手记', desc: '写下 5 条带备注的记录', icon: 'book', n: notes, need: 5 }
    ];
    return defs.map(function (b) {
      return {
        id: b.id, name: b.name, desc: b.desc, icon: b.icon,
        earned: b.n >= b.need, n: b.n, need: b.need,
        text: b.n >= b.need ? '已获得' : b.n + ' / ' + b.need
      };
    });
  };

  Room.summary = function (now) {
    now = now == null ? Date.now() : now;
    var counts = { happy: 0, hungry: 0, crowded: 0, sleepy: 0, sick: 0, unknown: 0, away: 0 };
    var list = active().map(function (c) {
      var st = Room.stateOf(c, now);
      counts[st.key] = (counts[st.key] || 0) + 1;
      return { culture: c, state: st, line: Data.line(c.lineId) };
    });
    return {
      cultures: list, counts: counts, care: Room.care(now),
      need: counts.hungry + counts.crowded + counts.sick,
      due: Data.dueReminders(now).length
    };
  };

  Room.confluenceSeries = function (cultureId) {
    var list = Data.entriesOf(cultureId).filter(function (e) {
      return e.data && e.data.confluence != null && isFinite(Number(e.data.confluence));
    }).sort(function (a, b) { return a.at - b.at; });
    return list.map(function (e) {
      return { at: e.at, value: U.clamp(Number(e.data.confluence), 0, 100), entryId: e.id };
    });
  };

  Room.countSeries = function (cultureId) {
    return Data.entriesOf(cultureId).filter(function (e) { return e.type === 'count' && e.data; })
      .sort(function (a, b) { return a.at - b.at; })
      .map(function (e) {
        var d = e.data;
        return {
          at: e.at,
          density: d.density != null && isFinite(Number(d.density)) ? Number(d.density) : null,
          cells: d.cellCount != null && isFinite(Number(d.cellCount)) ? Number(d.cellCount) : null,
          viability: d.viability != null && isFinite(Number(d.viability)) ? Number(d.viability) : null,
          entryId: e.id
        };
      });
  };

  Room.feedIntervals = function (cultureId) {
    var feeds = Data.entriesOf(cultureId).filter(function (e) { return e.type === 'feed'; })
      .sort(function (a, b) { return a.at - b.at; });
    var out = [];
    for (var i = 1; i < feeds.length; i++) {
      var days = (feeds[i].at - feeds[i - 1].at) / DAY;
      if (days > 0) out.push({ from: feeds[i - 1].at, to: feeds[i].at, days: Math.round(days * 10) / 10 });
    }
    return out;
  };

  Room.cadence = function (now) {
    now = now == null ? Date.now() : now;
    var all = [];
    S.state.cultures.forEach(function (c) {
      all = all.concat(Room.feedIntervals(c.id));
    });
    var avg = all.length ? all.reduce(function (s, x) { return s + x.days; }, 0) / all.length : null;
    var since = now - 30 * DAY;
    var recent = entries().filter(function (e) { return e.at >= since; });
    return {
      feedAvg: avg == null ? null : Math.round(avg * 10) / 10,
      feedSamples: all.length,
      passage30: recent.filter(function (e) { return e.type === 'passage'; }).length,
      observe30: recent.filter(function (e) { return e.type === 'observe'; }).length,
      count30: recent.filter(function (e) { return e.type === 'count'; }).length
    };
  };

  Room.heatmap = function (days, now) {
    days = Math.max(7, Number(days) || 84);
    now = now == null ? Date.now() : now;
    var end = U.startOfDay(now);
    var start = U.addDays(end, -(days - 1));
    var byKey = {};
    entries().forEach(function (e) {
      var k = U.dateKey(e.at);
      byKey[k] = (byKey[k] || 0) + 1;
    });
    var out = [];
    for (var i = 0; i < days; i++) {
      var at = U.addDays(start, i);
      var key = U.dateKey(at);
      var n = byKey[key] || 0;
      out.push({ key: key, at: at, count: n, level: n === 0 ? 0 : (n === 1 ? 1 : (n <= 3 ? 2 : (n <= 5 ? 3 : 4))) });
    }
    return out;
  };

  Room.lineage = function (cultureId) {
    var c = Data.culture(cultureId);
    if (!c) return { parent: null, self: null, kids: [] };
    return {
      parent: c.parentCultureId ? Data.culture(c.parentCultureId) : null,
      self: c,
      kids: S.state.cultures.filter(function (x) { return x.parentCultureId === c.id; })
    };
  };

  NB.Room = Room;
})();
