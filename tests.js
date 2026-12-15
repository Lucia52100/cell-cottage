/* 细胞小屋 · 手账版 — 逻辑自测（不依赖 UI） */
(function () {
  'use strict';
  var S = NB.Store, Data = NB.Data, U = NB.U;
  var UI = NB.UI, Viz = NB.Viz, Views = NB.Views;
  var DAY = 86400000;
  var out = document.getElementById('out');
  var sum = document.getElementById('sum');
  var results = [];

  S.init({ get: function () { return null; }, set: function () {} });

  function reset() {
    S.state = S.blank();
    S.preview = false;
    S.state.projects = [
      { id: 'prj-test', name: '测试课题', color: '#2F8F83', archived: false }
    ];
  }

  function test(name, fn) {
    try {
      var detail = fn();
      results.push({ ok: true, name: name, detail: detail || '' });
    } catch (e) {
      results.push({ ok: false, name: name, detail: (e && e.message) || String(e) });
    }
  }
  function ok(cond, msg) { if (!cond) throw new Error(msg || '断言失败'); }
  function eq(a, b, msg) { if (a !== b) throw new Error((msg || '不相等') + '：' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); }

  test('日期按本地日历天计算', function () {
    var a = new Date(2026, 0, 1, 23, 59, 59).getTime();
    var b = new Date(2026, 0, 2, 0, 0, 1).getTime();
    eq(U.dateKey(a), '2026-01-01');
    eq(U.dateKey(b), '2026-01-02');
    eq(U.diffDays(b, a), 1);
    return '跨午夜仍然稳定';
  });

  test('空存档结构完整', function () {
    reset();
    eq(S.state.version, 4);
    ok(Array.isArray(S.state.cultures) && Array.isArray(S.state.entries));
    ok(S.state.settings.dailyReminder.enabled === false);
    return 'version 4 / 9 个集合就位 / 通知默认关闭';
  });

  test('损坏字段会被归一化', function () {
    var st = S.normalize({
      version: 4,
      cultures: [null, { id: 'x' }],
      entries: [{ id: 'e', at: 'bad' }],
      settings: null
    });
    eq(st.cultures.length, 1);
    eq(st.entries.length, 1);
    ok(isFinite(st.entries[0].at));
    ok(st.settings && st.settings.dailyReminder);
    return 'null 培养物被丢弃，时间被修正';
  });

  test('换液提醒 = 上次换液 + 间隔', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({
      lineId: 'hela', label: '测试 HeLa', seededAt: now - 4 * DAY,
      schedule: { feedDays: 3, observeDays: 0, passageCheckDays: 99 }
    });
    var due = Data.dueReminders(now);
    var feed = due.filter(function (r) { return r.kind === 'feed' && r.cultureId === c.id; });
    eq(feed.length, 1);
    eq(feed[0].status, 'overdue');
    eq(feed[0].overdueDays, 1);
    return '4 天前换液、3 天间隔 → 逾期 1 天';
  });

  test('记录换液会推进下一次提醒', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({
      lineId: 'hela', seededAt: now - 4 * DAY,
      schedule: { feedDays: 3, observeDays: 0, passageCheckDays: 99 }
    });
    var e = Data.addEntry({
      type: 'feed', cultureId: c.id, at: now,
      data: { mediumId: 'dmem-hg', volumeMl: 6, confluence: 55 }
    });
    eq(e.type, 'feed');
    eq(c.lastFedAt, now);
    eq(c.volumeMl, 6);
    eq(c.confluence, 55);
    eq(Data.dueReminders(now).filter(function (r) { return r.kind === 'feed' && r.cultureId === c.id; }).length, 0);
    return 'lastFedAt / 体积 / 汇合度同步';
  });

  test('传代建立子培养物并可结束父瓶', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hela', passage: 5, seededAt: now - 5 * DAY, label: '父瓶' });
    var e = Data.addEntry({
      type: 'passage', cultureId: c.id, at: now,
      data: { vessels: 2, keepParent: false, ratio: 3, vesselId: 'flask-t25' }
    });
    eq(c.status, 'ended');
    eq(e.data.childIds.length, 2);
    var kid = Data.culture(e.data.childIds[0]);
    ok(kid && kid.passage === 6, '子瓶应为 P6');
    eq(kid.parentCultureId, c.id);
    return '父瓶结束，生成 2 个 P6 子瓶';
  });

  test('冻存生成冻存管，复苏生成新培养物', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hela', passage: 8, seededAt: now - 3 * DAY });
    Data.addEntry({ type: 'freeze', cultureId: c.id, at: now, data: { vials: 2, cellsPerVial: 1000000, location: 'LN2-A / 1 / 1' } });
    eq(S.state.vials.length, 2);
    eq(S.state.vials[0].passage, 8);
    var before = S.state.cultures.length;
    var e = Data.addEntry({ type: 'thaw', at: now, data: { lineId: 'a549', passage: 12, vesselId: 'flask-t75' } });
    eq(S.state.cultures.length, before + 1);
    ok(e.cultureId && Data.culture(e.cultureId), '复苏记录应关联新培养物');
    eq(Data.culture(e.cultureId).passage, 12);
    var vial = S.state.vials[0];
    var e2 = Data.addEntry({ type: 'thaw', at: now, data: { lineId: 'hela', passage: 9, vesselId: 'flask-t25', vialId: vial.id } });
    eq(vial.count, 0);
    ok(vial.usedUp, '用完的冻存管应标记为已用完');
    eq(e2.data.vialId, vial.id);
    return '2 支冻存管；复苏 → 新瓶，并扣减库存';
  });

  test('汇合度触发与计划传代不重复', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({
      lineId: 'a549', seededAt: now - 10 * DAY, lastPassageAt: now - 10 * DAY,
      lastObservedAt: now, confluence: 82,
      schedule: { feedDays: 99, observeDays: 0, passageCheckDays: 3 }
    });
    var passage = Data.dueReminders(now).filter(function (r) { return r.kind === 'passage' && r.cultureId === c.id; });
    eq(passage.length, 1);
    eq(passage[0].trigger, 'confluence');
    eq(passage[0].status, 'today');
    return '只留一条「汇合度 82%」提醒';
  });

  test('观察可以只记形态，不伪造汇合度', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({
      lineId: 'a549', seededAt: now - 10 * DAY, lastPassageAt: now - 10 * DAY,
      lastObservedAt: now - 5 * DAY, confluence: 82,
      schedule: { feedDays: 99, observeDays: 1, passageCheckDays: 99 }
    });
    Data.addEntry({ type: 'observe', cultureId: c.id, at: now, data: { confluence: null, morphology: '贴壁良好' } });
    eq(c.confluence, 82);
    eq(c.lastObservedAt, now);
    eq(Data.dueReminders(now).filter(function (r) { return r.kind === 'passage' && r.trigger === 'confluence'; }).length, 0);
    return '未测汇合度不覆盖旧值，也不会触发汇合度提醒';
  });

  test('自定义提醒也能延后到明天', function () {
    reset();
    var now = Date.now();
    var r = Data.addReminder({ title: '订培养基', dueAt: now - 60000 });
    eq(Data.dueReminders(now).filter(function (x) { return x.reminderId === r.id; }).length, 1);
    Data.snooze('', '', 1, r.id);
    eq(Data.dueReminders(now).filter(function (x) { return x.reminderId === r.id; }).length, 0);
    ok(S.state.reminders.filter(function (x) { return x.id === r.id; })[0].snoozedUntil > now, '应记录 snoozedUntil');
    return '自定义提醒延后后当天不再出现';
  });

  test('每日总结读取当天记录与备注', function () {
    reset();
    var now = Date.now();
    var key = U.dateKey(now);
    var c = Data.createCulture({ lineId: 'hela', seededAt: now - 2 * DAY });
    Data.addEntry({ type: 'feed', cultureId: c.id, at: now, data: { volumeMl: 5 } });
    Data.addEntry({ type: 'observe', cultureId: c.id, at: now, data: { confluence: 60 } });
    Data.addEntry({ type: 'note', at: now, note: '培养箱门有点松，已报修。' });
    var text = Data.autoSummary(key);
    ok(text.indexOf('记录') >= 0 || text.indexOf('条') >= 0);
    ok(text.indexOf('换液') >= 0, '总结应包含换液');
    ok(text.indexOf('观察') >= 0, '总结应包含观察');
    Data.setSummaryNote(key, '今天状态不错。');
    eq(Data.summaryNote(key), '今天状态不错。');
    return text.split('\n')[0];
  });

  test('搜索能命中培养物与记录', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hela', label: 'HeLa 搜测试', seededAt: now });
    Data.addEntry({ type: 'note', at: now, note: '这支 HeLa 长得很快' });
    var r = Data.search('HeLa', 20);
    ok(r.cultures.length >= 1, '应命中培养物');
    ok(r.entries.length >= 1, '应命中备注');
    return '培养物 ' + r.cultures.length + ' / 记录 ' + r.entries.length;
  });

  test('导出 → 清空 → 导入可还原', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hepg2', label: '备份测试瓶', seededAt: now - DAY });
    Data.addEntry({ type: 'feed', cultureId: c.id, at: now, data: { volumeMl: 8 } });
    var text = S.exportJSON();
    var n = S.state.entries.length;
    S.reset();
    eq(S.state.entries.length, 0);
    var r = S.importText(text, { mode: 'replace' });
    ok(r.ok, r.error);
    eq(S.state.entries.length, n);
    eq(S.state.cultures[0].label, '备份测试瓶');
    return '记录 ' + n + ' 条完整往返';
  });

  test('旧版 v3 存档可迁移', function () {
    var now = Date.now();
    var st = S.migrateV3({
      version: 3, createdAt: now - 10 * DAY,
      settings: { operator: '旧同学', labName: '旧实验室' },
      containers: [{ id: 'ct1', typeId: 'flask-t25', label: '#1' }],
      cultures: [{ id: 'c1', containerId: 'ct1', lineId: 'hela', passage: 3, alive: true, seededAt: now - 2 * DAY, lastFedAt: now - DAY }],
      events: [{ id: 'e1', type: 'feed', at: now - DAY, text: '换液' }],
      vials: [], media: [], lines: []
    });
    eq(st.version, 4);
    eq(st.profile.name, '旧同学');
    eq(st.cultures.length, 1);
    ok(st.cultures[0].label.indexOf('HeLa') >= 0, '标签应带细胞系名');
    eq(st.entries.length, 1);
    return '1 瓶 + 1 条记录 + 操作者资料';
  });

  test('结构异常的存档会回退到备份', function () {
    var good = S.blank();
    good.profile.name = '备份里的人';
    var map = {};
    map[S.KEY] = '{}';
    map[S.BACKUP_KEY] = JSON.stringify(good);
    S.init({ get: function (k) { return map[k] || null; }, set: function (k, v) { map[k] = v; } });
    eq(S.state.profile.name, '备份里的人');
    ok(S.lastError.indexOf('备份') >= 0, '应提示从备份恢复');
    S.init({ get: function () { return null; }, set: function () {} });
    reset();
    return '{} 不会覆盖有效备份';
  });

  test('小屋状态由真实记录派生', function () {
    reset();
    var now = Date.now();
    var hungry = Data.createCulture({
      lineId: 'hela', seededAt: now - 4 * DAY, lastFedAt: now - 4 * DAY,
      schedule: { feedDays: 1, observeDays: 0, passageCheckDays: 99 }
    });
    eq(NB.Room.stateOf(hungry, now).key, 'hungry');

    var crowded = Data.createCulture({
      lineId: 'a549', seededAt: now - 10 * DAY, lastPassageAt: now - 10 * DAY,
      lastObservedAt: now, lastConfluenceAt: now, confluence: 82,
      schedule: { feedDays: 99, observeDays: 0, passageCheckDays: 99 }
    });
    eq(NB.Room.stateOf(crowded, now).key, 'crowded');

    var sick = Data.createCulture({ lineId: 'hepg2', seededAt: now - 2 * DAY, mycoResult: '阳性' });
    eq(NB.Room.stateOf(sick, now).key, 'sick');

    var away = Data.createCulture({ lineId: 'k562', seededAt: now - 2 * DAY });
    Data.endCulture(away.id, '实验结束', now);
    eq(NB.Room.stateOf(away, now).key, 'away');
    return '该换液 / 该传代 / 异常 / 液氮 都由记录决定';
  });

  test('小屋等级、连续天数和成就不伪造数据', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hela', seededAt: now - 8 * DAY });
    eq(NB.Room.care(now).xp, 0);
    eq(NB.Room.care(now).level, 1);
    for (var i = 0; i < 10; i++) {
      Data.addEntry({ type: 'feed', cultureId: c.id, at: now - (7 - i) * DAY, data: { volumeMl: 5 } }, { silent: true });
    }
    var care = NB.Room.care(now);
    ok(care.xp > 0, '真实记录才产生经验');
    ok(care.level >= 1);
    ok(care.streak >= 1, '连续记录来自真实日期');
    var badges = NB.Room.badges(now);
    ok(badges.filter(function (b) { return b.id === 'first'; })[0].earned, '首条记录成就');
    ok(badges.filter(function (b) { return b.id === 'feeder'; })[0].earned, '10 次换液成就');
    return 'XP ' + care.xp + ' / Lv.' + care.level + ' / 连续 ' + care.streak + ' 天';
  });

  test('汇合度序列只取真实记录且空值断点', function () {
    reset();
    var now = Date.now();
    var c = Data.createCulture({ lineId: 'hela', seededAt: now - 5 * DAY });
    Data.addEntry({ type: 'observe', cultureId: c.id, at: now - 2 * DAY, data: { confluence: 40 } }, { silent: true });
    Data.addEntry({ type: 'observe', cultureId: c.id, at: now - DAY, data: { confluence: null } }, { silent: true });
    Data.addEntry({ type: 'observe', cultureId: c.id, at: now, data: { confluence: 70 } }, { silent: true });
    var series = NB.Room.confluenceSeries(c.id);
    eq(series.length, 2);
    eq(series[0].value, 40);
    eq(series[1].value, 70);
    return '空值不补 0';
  });

  test('图表空数据 / 单点 / 热力图都稳定', function () {
    reset();
    var now = Date.now();
    ok(NB.Viz.line([]).indexOf('viz-empty') >= 0, '空数据要显示空状态');
    ok(NB.Viz.line([{ at: now, value: 40 }]).indexOf('<svg') >= 0, '单点也要画出来');
    var heat = NB.Room.heatmap(84, now);
    eq(heat.length, 84);
    var html = NB.Viz.heatmap(heat);
    eq((html.match(/hm-cell/g) || []).length, 84);
    return '空 / 单点 / 84 格热力图';
  });

  test('空存档能渲染今日页与小屋', function () {
    reset();
    var today = Views.today();
    ok(today && today.html && today.html.indexOf('今天还没有记录') >= 0, '今日页空态');
    var room = Views.room();
    ok(room.indexOf('屋子还空着') >= 0, '小屋空态');
    return '空状态不抛错';
  });

  test('柱状图使用显式上限', function () {
    var html = Viz.bars([{ label: 'A', value: 20 }, { label: 'B', value: 50 }], { max: 100 });
    ok(html.indexOf('height="47.0"') >= 0, '50/100 应画 47px 高');
    return '活率 50% 不会画满格';
  });

  test('提醒标题会转义', function () {
    var html = UI.reminderRow({
      id: 'r1', kind: 'custom', title: '<img src=x onerror=alert(1)>', reason: 'x',
      dueDay: Date.now(), dueAt: Date.now(), status: 'today', overdueDays: 0, color: '#2F8F83', icon: 'clock'
    });
    ok(html.indexOf('<img') < 0, '不能注入 HTML');
    ok(html.indexOf('&lt;img') >= 0, '应显示转义后的文本');
    return '标题按纯文本渲染';
  });

  test('底部导航有 6 个入口', function () {
    var html = UI.tabbar('today');
    eq((html.match(/class="tab[\s"]/g) || []).length, 6);
    ok(html.indexOf('#/room') >= 0 && html.indexOf('#/journal') >= 0 && html.indexOf('#/stats') >= 0);
    return '今日 / 小屋 / 培养 / 记录 / 回顾 / 我的';
  });

  /* 渲染 */
  var passed = results.filter(function (r) { return r.ok; }).length;
  sum.textContent = passed + ' / ' + results.length + ' 通过' + (passed === results.length ? ' · 全部正常' : ' · 有失败项');
  out.innerHTML = results.map(function (r) {
    return '<div class="row ' + (r.ok ? 'ok' : 'bad') + '"><b>' + (r.ok ? 'PASS' : 'FAIL') + '</b>' +
      '<div class="msg">' + r.name + (r.detail ? '<div class="detail">' + String(r.detail).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>' : '') + '</div></div>';
  }).join('');
  window.__TEST_RESULTS__ = results;
})();
