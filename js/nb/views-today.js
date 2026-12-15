/* 细胞小屋 · 手账版 — 今日 / 日页 / 提醒 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views = NB.Views || {};

  function nameOf() {
    var p = S.state.profile;
    return p.name ? p.name.replace(/^(\S)\S*$/, '$1同学') : '同学';
  }

  function dueForCulture(c, reminders) {
    return reminders.filter(function (r) { return r.cultureId === c.id; });
  }

  Views.today = function () {
    var now = Date.now();
    var due = Data.dueReminders(now);
    var all = Data.reminders(now, { includeUpcomingDays: 7 });
    var upcoming = all.filter(function (r) { return r.status === 'upcoming'; });
    var entries = Data.entriesOn(U.dateKey(now)).sort(function (a, b) { return b.at - a.at; });
    var cultures = Data.activeCultures();
    var active = cultures.slice().sort(function (a, b) {
      var ad = Data.reminders(now).filter(function (r) { return r.cultureId === a.id; }).length;
      var bd = Data.reminders(now).filter(function (r) { return r.cultureId === b.id; }).length;
      return bd - ad || a.label.localeCompare(b.label);
    });
    var streak = Data.streak(now);
    var summary = Data.autoSummary(U.dateKey(now));
    var note = Data.summaryNote(U.dateKey(now));
    var room = NB.Room ? NB.Room.summary(now) : null;

    var head = '<div class="today-head">' +
      '<div class="today-date">' +
      '<p class="eyebrow">' + U.weekday(now) + ' · ' + U.fmtDateDot(now) + '</p>' +
      '<h1 class="display">' + U.greeting(now) + '，' + U.esc(nameOf()) + '</h1>' +
      '<p class="lede">' + (due.length ? '今天有 <b>' + due.length + '</b> 件该做的事。' : '今天没有到期的提醒，按自己的节奏来。') + '</p>' +
      '</div>' +
      '<div class="streak-badge"><b>' + streak + '</b><span>天连续记录</span></div>' +
      '</div>';

    var roomHero = room && room.cultures.filter(function (x) { return x.state.key !== 'away'; })[0];
    var roomCount = room ? room.cultures.filter(function (x) { return x.state.key !== 'away'; }).length : 0;
    var roomLink = room ? '<a class="today-room" href="#/room">' +
      '<span class="today-room-face">' + UI.face(roomHero ? roomHero.line : null, 38, roomHero ? roomHero.culture.id.length : 5, roomHero ? roomHero.state.mood : 'sleepy') + '</span>' +
      '<span class="today-room-main"><b>小屋 · ' + U.esc(roomHero ? roomHero.state.label : '还空着') + '</b>' +
      '<small>' + U.esc(roomCount + ' 个在养' + (room.due ? ' · ' + room.due + ' 件待办' : ' · 今天没有到期的事')) + '</small></span>' +
      '<span class="today-room-go">' + UI.icon('chevron-right', 16) + '</span></a>' : '';

    var strip = '<div class="dash-strip">' +      '<div><b>' + cultures.length + '</b><span>在养</span></div><i></i>' +
      '<div><b>' + entries.length + '</b><span>今日记录</span></div><i></i>' +
      '<div><b>' + Data.stats(7, now).count + '</b><span>近 7 天</span></div>' +
      '</div>';

    var reminderBlock = '<section class="block">' +
      '<div class="block-head"><h2>待办 <span class="count-badge">' + due.length + '</span></h2>' +
      (upcoming.length ? '<button class="link" data-upcoming>接下来 7 天</button>' : '') + '</div>' +
      (due.length ? '<div class="reminder-list">' + due.map(UI.reminderRow).join('') + '</div>' :
        '<div class="all-clear"><span class="all-clear-icon">' + UI.icon('check', 18) + '</span><div><b>都处理完了</b><small>有新的记录时，提醒会自动排好</small></div></div>') +
      '</section>';

    var timelineBlock = '<section class="block">' +
      '<div class="block-head"><h2>今天的记录</h2><button class="link" data-new-record>+ 记一笔</button></div>' +
      (entries.length ? '<div class="timeline timeline--compact">' + entries.map(function (e) {
        var op = Data.op(e.type);
        var c = e.cultureId ? Data.culture(e.cultureId) : null;
        var meta = UI.entryText(e);
        return '<button class="tl-item" data-entry="' + e.id + '">' +
          '<span class="tl-time">' + U.fmtClock(e.at) + '</span>' +
          '<span class="tl-rail"><i style="--c:' + op.color + '"></i></span>' +
          '<span class="tl-body"><span class="tl-line"><b>' + U.esc(op.label) + '</b>' +
          (c ? '<span class="tl-cul">' + U.esc(c.label) + '</span>' : '') + '</span>' +
          (e.note ? '<span class="tl-note">' + U.esc(e.note) + '</span>' : '') +
          (meta ? '<span class="tl-meta">' + U.esc(meta) + '</span>' : '') +
          '</span></button>';
      }).join('') + '</div>' : '<div class="timeline-empty">今天还没有记录。养细胞的日子也可以先留白。</div>') +
      '</section>';

    var summaryBlock = '<section class="block">' +
      '<div class="summary-paper">' +
      '<div class="summary-head"><span>每日总结</span><span class="auto-tag">自动生成</span></div>' +
      '<div class="summary-text">' + U.esc(summary) + '</div>' +
      (note ? '<div class="summary-note"><span>手记</span>' + U.esc(note) + '</div>' : '') +
      '<div class="summary-actions">' +
      '<button class="btn btn--tiny btn--ghost" data-summary-edit>' + (note ? '改手记' : '补一句') + '</button>' +
      '<button class="btn btn--tiny btn--ghost" data-summary-copy>复制</button>' +
      '<button class="btn btn--tiny btn--ghost" data-summary-share>分享</button>' +
      '</div></div></section>';

    var cultureBlock = '';
    if (cultures.length) {
      cultureBlock = '<section class="block">' +
        '<div class="block-head"><h2>在养</h2><a class="link" href="#/cultures">全部 ' + cultures.length + '</a></div>' +
        '<div class="hscroll">' + active.slice(0, 6).map(function (c) {
          var line = Data.line(c.lineId);
          var dr = dueForCulture(c, due);
          return '<button class="mini-culture" data-culture="' + c.id + '" style="--c:' + (line ? line.color : '#2F8F83') + '">' +
            '<span class="mini-face">' + UI.face(line, 46, c.passage + 5) + '</span>' +
            '<span class="mini-name">' + U.esc(c.label) + '</span>' +
            '<span class="mini-meta">P' + c.passage + (c.confluence != null ? ' · ' + c.confluence + '%' : '') + '</span>' +
            (dr.length ? '<span class="mini-due">' + U.esc(dr[0].title) + '</span>' : '<span class="mini-ok">' + U.icon('check', 12) + ' 正常</span>') +
            '</button>';
        }).join('') + '</div></section>';
    } else {
      cultureBlock = '<section class="block"><div class="welcome-card">' +
        '<div class="welcome-art">' + (window.CC.Art.ui.mascot ? CC.Art.ui.mascot({ size: 108, mood: 'wave' }) : '') + '</div>' +
        '<h2>把第一瓶细胞记进来</h2>' +
        '<p>不用设置密度，也不用预测它长成什么样。只要记下你做了什么、下次什么时候该看一眼。</p>' +
        '<div class="welcome-actions"><button class="btn btn--primary" data-new-culture>建立培养物</button>' +
        '<button class="btn btn--ghost" data-load-demo>先看看示例</button></div></div></section>';
    }

    return {
      html: '<div class="page page--today">' + head + roomLink + strip + summaryBlock + reminderBlock + timelineBlock + cultureBlock + '<div class="page-end">— 记录到这里 —</div></div>',
      mount: function (root) {
        U.on(root, 'click', function (e) {
          var r = e.target.closest('[data-rem-do]');
          if (r) {
            var id = r.getAttribute('data-rem-do');
            var rem = Data.reminders(Date.now(), { includeUpcomingDays: 0 }).filter(function (x) { return x.id === id; })[0];
            if (rem) handleReminder(rem);
            return;
          }
          var more = e.target.closest('[data-rem-more]');
          if (more) {
            var id2 = more.getAttribute('data-rem-more');
            var rem2 = Data.reminders(Date.now(), { includeUpcomingDays: 0 }).filter(function (x) { return x.id === id2; })[0];
            if (rem2) reminderMore(rem2);
            return;
          }
          var ent = e.target.closest('[data-entry]');
          if (ent) { openEntry(ent.getAttribute('data-entry')); return; }
          var cul = e.target.closest('[data-culture]');
          if (cul) { location.hash = '#/culture/' + cul.getAttribute('data-culture'); return; }
          if (e.target.closest('[data-new-record]')) { F.openRecord({}); return; }
          if (e.target.closest('[data-new-culture]')) { F.openCulture({}); return; }
          if (e.target.closest('[data-load-demo]')) {
            UI.confirm({ title: '载入示例手账？', text: '示例会替换当前全部手账数据（不是追加）。载入前会在本机留一份备份；重要数据建议先导出。', ok: '替换并载入', danger: true }).then(function (yes) {
              if (!yes) return;
              Data.loadDemo();
              U.toast('示例已载入', { kind: 'ok' });
              NB.App.render();
            });
            return;
          }
          if (e.target.closest('[data-summary-edit]')) {
            editNote(U.dateKey());
            return;
          }
          if (e.target.closest('[data-summary-copy]')) {
            var text = summary + (note ? '\n\n手记：' + note : '');
            U.copyText(text);
            U.toast('总结已复制', { kind: 'ok' });
            return;
          }
          if (e.target.closest('[data-summary-share]')) {
            U.share(summary + (note ? '\n\n手记：' + note : ''), '细胞小屋 · ' + U.fmtDate(now));
            return;
          }
          if (e.target.closest('[data-upcoming]')) openUpcoming();
        });
      }
    };
  };

  function handleReminder(rem) {
    if (rem.kind === 'custom') {
      UI.actions(rem.title, [
        { label: '标记完成', value: 'done', icon: 'check' },
        { label: '编辑提醒', value: 'edit', icon: 'edit' },
        { label: '删除', value: 'delete', icon: 'trash', danger: true }
      ]).then(function (v) {
        if (v === 'done') {
          Data.doneReminder(rem.reminderId);
          U.toast('已完成', { kind: 'ok' });
          NB.App.render();
        } else if (v === 'edit') {
          var r = S.state.reminders.filter(function (x) { return x.id === rem.reminderId; })[0];
          F.openReminder({ reminder: r });
        } else if (v === 'delete') {
          Data.deleteReminder(rem.reminderId);
          NB.App.render();
        }
      });
      return;
    }
    F.openRecord({ type: rem.action, cultureId: rem.cultureId, reminder: rem });
  }

  function reminderMore(rem) {
    var items = [{ label: '明天再提醒', value: 'snooze1', icon: 'clock' }, { label: '3 天后再提醒', value: 'snooze3', icon: 'clock' }];
    if (rem.kind === 'custom') {
      items.push({ label: '编辑提醒', value: 'edit', icon: 'edit' });
      items.push({ label: '删除提醒', value: 'del', icon: 'trash', danger: true });
    }
    UI.actions(rem.title, items).then(function (v) {
      if (v === 'snooze1' || v === 'snooze3') {
        var days = v === 'snooze1' ? 1 : 3;
        var ok = rem.kind === 'custom'
          ? Data.snooze('', '', days, rem.reminderId)
          : Data.snooze(rem.cultureId, rem.snoozeKey || rem.kind, days);
        if (ok) U.toast(days === 1 ? '明天再见' : '3 天后再提醒');
        NB.App.render();
      } else if (v === 'edit') {
        var r = S.state.reminders.filter(function (x) { return x.id === rem.reminderId; })[0];
        F.openReminder({ reminder: r });
      } else if (v === 'del') {
        Data.deleteReminder(rem.reminderId);
        NB.App.render();
      }
    });
  }

  function editNote(key) {
    var note = Data.summaryNote(key);
    var body = '<div class="summary-edit">' +
      '<p class="muted">自动总结会随着记录更新。这里可以补一句自己的话，会跟当天的总结一起保存。</p>' +
      UI.field({ label: '手记', name: 'note', type: 'textarea', rows: 5, value: note, placeholder: '今天最想记住的一件事…' }) +
      '</div>';
    var s = NB.Forms.formSheet({
      title: '补一句手记',
      sub: U.fmtDate(U.keyToMs(key)),
      body: body,
      submitLabel: '保存',
      onSubmit: function (form) {
        var v = F.data(form);
        Data.setSummaryNote(key, v.note);
        U.toast('已保存', { kind: 'ok' });
        NB.App.render();
      }
    });
    return s;
  }

  function openEntry(id) {
    var e = Data.entry(id);
    if (!e) return;
    var c = e.cultureId ? Data.culture(e.cultureId) : null;
    var op = Data.op(e.type);
    var body = '<div class="entry-detail">' +
      '<div class="entry-detail-head" style="--c:' + op.color + '">' + UI.icon(op.icon, 26) +
      '<div><h2>' + U.esc(op.label) + '</h2><p>' + U.fmtDateTime(e.at) + '</p></div></div>' +
      '<dl class="info-grid">' +
      '<div><dt>培养物</dt><dd>' + U.esc(c ? c.label : '未关联') + '</dd></div>' +
      '<div><dt>细胞系</dt><dd>' + U.esc(Data.lineName(e.lineId)) + '</dd></div>' +
      (e.projectId ? '<div><dt>项目</dt><dd>' + U.esc(Data.projectName(e.projectId)) + '</dd></div>' : '') +
      (UI.entryText(e) ? '<div><dt>记录</dt><dd>' + U.esc(UI.entryText(e)) + '</dd></div>' : '') +
      '</dl>' +
      (e.note ? '<div class="quote-note">' + U.esc(e.note) + '</div>' : '') +
      '<div class="sheet-actions">' + (c ? '<button class="btn btn--ghost" data-go-culture>打开培养物</button>' : '') +
      '<button class="btn btn--danger btn--quiet" data-del-entry>删除这条</button></div></div>';
    var s = UI.sheet({ title: '记录详情', body: body, tall: true });
    U.on(s.root, 'click', function (ev) {
      if (ev.target.closest('[data-go-culture]')) { s.close(); location.hash = '#/culture/' + c.id; }
      if (ev.target.closest('[data-del-entry]')) {
        UI.confirm({ title: '删除这条记录？', text: '只删这条记录，不会回滚它已经造成的结果：传代生成的子瓶、冻存生成的管、复苏扣掉的库存都会保留，需要你手动处理。', ok: '仍然删除', danger: true }).then(function (yes) {
          if (!yes) return;
          Data.deleteEntry(e.id);
          s.close();
          U.toast('已删除');
          NB.App.render();
        });
      }
    });
  }

  function openUpcoming() {
    var now = Date.now();
    var list = Data.reminders(now, { includeUpcomingDays: 7 });
    var groups = {};
    list.forEach(function (r) {
      var k = U.dateKey(r.dueDay);
      (groups[k] = groups[k] || []).push(r);
    });
    var keys = Object.keys(groups).sort();
    var body = keys.length ? keys.map(function (k) {
      return '<div class="upcoming-group"><h3>' + U.fmtRelativeDay(U.keyToMs(k), now) + ' · ' + U.fmtDate(U.keyToMs(k)) + '</h3>' +
        groups[k].map(UI.reminderRow).join('') + '</div>';
    }).join('') : '<div class="empty"><h3>接下来 7 天没有提醒</h3><p>新的记录会自动排好下一次。</p></div>';
    var s = UI.sheet({ title: '接下来 7 天', body: body, tall: true });
    U.on(s.root, 'click', function (e) {
      var doBtn = e.target.closest('[data-rem-do]');
      if (doBtn) {
        var rem = list.filter(function (x) { return x.id === doBtn.getAttribute('data-rem-do'); })[0];
        s.close();
        if (rem) setTimeout(function () { handleReminder(rem); }, 200);
      }
    });
  }

  Views.day = function (key) {
    var ms = U.keyToMs(key);
    var entries = Data.entriesOn(key).sort(function (a, b) { return b.at - a.at; });
    var summary = Data.autoSummary(key);
    var note = Data.summaryNote(key);
    var due = key >= U.dateKey(Date.now()) ? Data.dueOn(key, Date.now()) : [];
    var html = '<div class="page">' +
      '<div class="day-head"><p class="eyebrow">' + U.weekday(ms) + ' · 第 ' + U.isoWeek(ms) + ' 周</p>' +
      '<h1 class="display">' + U.fmtDate(ms) + '</h1>' +
      '<p class="lede">' + (entries.length ? entries.length + ' 条记录' : '没有记录') + (due.length ? ' · ' + due.length + ' 项到期提醒' : '') + '</p></div>' +
      '<section class="block"><div class="summary-paper"><div class="summary-head"><span>每日总结</span><span class="auto-tag">自动</span></div>' +
      '<div class="summary-text">' + U.esc(summary) + '</div>' +
      (note ? '<div class="summary-note"><span>手记</span>' + U.esc(note) + '</div>' : '') +
      '<div class="summary-actions"><button class="btn btn--tiny btn--ghost" data-edit-note>补一句</button>' +
      '<button class="btn btn--tiny btn--ghost" data-copy-sum>复制</button></div></div></section>' +
      '<section class="block"><div class="block-head"><h2>当天记录</h2><button class="link" data-backfill>补记一笔</button></div>' +
      (entries.length ? UI.timeline(entries) : '<div class="timeline-empty">这天没有留下记录。</div>') + '</section>' +
      '</div>';
    return {
      html: html,
      mount: function (root) {
        U.on(root, 'click', function (e) {
          if (e.target.closest('[data-edit-note]')) editNote(key);
          if (e.target.closest('[data-copy-sum]')) { U.copyText(summary + (note ? '\n手记：' + note : '')); U.toast('已复制'); }
          if (e.target.closest('[data-backfill]')) F.openRecord({ at: ms + 12 * U.HOUR });
          var ent = e.target.closest('[data-entry]');
          if (ent) openEntry(ent.getAttribute('data-entry'));
        });
      }
    };
  };

  Views.openEntry = openEntry;
  Views.editSummaryNote = editNote;
  Views.handleReminder = handleReminder;
})();
