/* 细胞小屋 · 手账版 — 培养物详情 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views = NB.Views || {};

  var QUICK = ['observe', 'feed', 'passage', 'count', 'treat', 'freeze'];

  Views.culture = function (id) {
    var c = Data.culture(id);
    if (!c) {
      return {
        html: '<div class="page"><div class="empty empty--tall">' + UI.icon('dish', 44) + '<h3>这个培养物不在了</h3><p>可能已被删除，或来自另一份存档。</p><a class="btn btn--primary" href="#/cultures">回到培养物</a></div></div>'
      };
    }
    var line = Data.line(c.lineId);
    var proj = Data.project(c.projectId);
    var now = Date.now();
    var due = Data.reminders(now, { includeUpcomingDays: 14 }).filter(function (r) { return r.cultureId === c.id; });
    var entries = Data.entriesOf(c.id);
    var kids = S.state.cultures.filter(function (x) { return x.parentCultureId === c.id; });
    var v = Data.vessel(c.vesselId);
    var conf = c.confluence == null ? null : U.clamp(c.confluence, 0, 100);
    var status = Data.statusText(c);
    var ended = c.status !== 'active';

    var hero = '<div class="culture-hero" style="--c:' + (line ? line.color : '#2F8F83') + ';--a:' + (line ? line.accent : '#8FE3D8') + '">' +
      '<div class="hero-top"><span class="pill ' + (ended ? 'pill--muted' : 'pill--ok') + '">' + status + '</span>' +
      '<button class="icon-btn" data-edit aria-label="编辑档案">' + UI.icon('gear', 19) + '</button></div>' +
      '<div class="hero-main">' +
      '<span class="hero-face">' + UI.face(line, 92, c.passage + 9) + '</span>' +
      '<div class="hero-text"><h1>' + U.esc(c.label) + '</h1>' +
      '<p>' + U.esc(line ? line.name : '未登记细胞系') + ' · P' + c.passage + ' · ' + U.esc(Data.vesselName(c.vesselId)) + (c.wells && c.wells.length ? ' · ' + U.esc(c.wells.join('/')) : '') + '</p>' +
      '<div class="hero-tags">' + (proj ? '<span class="tag" style="--c:' + proj.color + '">' + U.esc(proj.name) + '</span>' : '<span class="tag">未分课题</span>') +
      '<span class="tag">' + U.esc(Data.mediumName(c.mediumId)) + '</span>' +
      (c.volumeMl ? '<span class="tag">' + c.volumeMl + ' mL</span>' : '') + '</div></div></div>' +
      (conf != null ? '<div class="hero-meter"><div class="meter-label"><span>汇合度</span><b>' + conf + '%</b></div><div class="cc-bar cc-bar--hero"><i style="width:' + conf + '%"></i></div></div>' : '') +
      '<div class="hero-days"><div><b>' + U.daysSince(c.seededAt) + '</b><small>天在养</small></div><i></i>' +
      '<div><b>' + U.fmtSince(c.lastFedAt) + '</b><small>上次换液</small></div><i></i>' +
      '<div><b>' + U.fmtSince(c.lastObservedAt) + '</b><small>上次观察</small></div></div></div>';

    var nextBlock = '<section class="block"><div class="block-head"><h2>接下来</h2><button class="link" data-add-rem>+ 提醒</button></div>' +
      (due.length ? '<div class="reminder-list">' + due.slice(0, 4).map(UI.reminderRow).join('') + '</div>'
        : '<div class="all-clear"><span class="all-clear-icon">' + UI.icon('check', 18) + '</span><div><b>没有待办</b><small>下一次换液 / 观察会按节奏自动出现</small></div></div>') +
      '<p class="schedule-note">' + UI.icon('clock', 13) + U.esc(Data.scheduleText(c)) + ' · <button class="link" data-edit-schedule>调整</button></p></section>';

    var actions = '<section class="block"><div class="block-head"><h2>记一笔</h2><button class="link" data-more-op>更多操作</button></div>' +
      '<div class="op-grid">' + QUICK.map(function (type) {
        var op = Data.op(type);
        return '<button class="op-btn" data-op="' + type + '" style="--c:' + op.color + '"><span class="op-ico">' + UI.icon(op.icon, 21) + '</span><span>' + op.label + '</span></button>';
      }).join('') + '</div></section>';

    var meta = '<section class="block"><div class="block-head"><h2>档案</h2></div><dl class="info-grid">' +
      '<div><dt>细胞系</dt><dd>' + U.esc(line ? line.name : '未登记') + (line && line.species ? ' · ' + U.esc(line.species) : '') + '</dd></div>' +
      '<div><dt>组织来源</dt><dd>' + U.esc(line && line.tissue || '—') + '</dd></div>' +
      '<div><dt>倍增时间</dt><dd>' + (line && line.doublingTimeH ? '约 ' + line.doublingTimeH + ' h' : '—') + '</dd></div>' +
      '<div><dt>培养基</dt><dd>' + U.esc(Data.mediumName(c.mediumId)) + (line && line.serumPct ? ' · ' + line.serumPct + '% ' + (line.serumType || 'FBS') : '') + '</dd></div>' +
      '<div><dt>血清批号</dt><dd>' + U.esc(c.serumLot || '—') + '</dd></div>' +
      '<div><dt>接种</dt><dd>' + U.fmtDate(c.seededAt) + '</dd></div>' +
      '<div><dt>器皿</dt><dd>' + U.esc(Data.vesselName(c.vesselId)) + (v ? ' · ' + v.areaCm2 + ' cm²' : '') + '</dd></div>' +
      '<div><dt>位置</dt><dd>' + U.esc(c.location || '—') + '</dd></div>' +
      '<div><dt>来源</dt><dd>' + U.esc(c.source || (c.parentCultureId ? '由上一瓶传代' : '复苏 / 新建')) + '</dd></div>' +
      '<div><dt>支原体</dt><dd>' + U.esc(c.mycoResult ? (c.mycoResult + (c.mycoDate ? ' · ' + U.fmtDate(c.mycoDate) : '')) : '未检测') + '</dd></div>' +
      '<div><dt>记录</dt><dd>' + entries.length + ' 条</dd></div>' +
      '</dl>' +
      (c.dataPath ? '<div class="culture-note"><span>原始数据</span><p class="mono">' + U.esc(c.dataPath) + '</p></div>' : '') +
      (c.deviation ? '<div class="culture-note"><span>偏差与处理</span><p>' + U.esc(c.deviation) + '</p></div>' : '') +
      (c.note ? '<div class="culture-note"><span>这瓶的备注</span><p>' + U.esc(c.note) + '</p></div>' : '') +
      '<button class="btn btn--ghost btn--block btn--small" data-edit-note>' + (c.note ? '改备注' : '加一句备注') + '</button>' +
      '</section>';

    var lineage = '';
    if (c.parentCultureId || kids.length) {
      lineage = '<section class="block"><div class="block-head"><h2>传代关系</h2></div><div class="lineage">' +
        (c.parentCultureId && Data.culture(c.parentCultureId) ? '<button class="lineage-node" data-culture="' + c.parentCultureId + '"><small>上一代</small><b>' + U.esc(Data.culture(c.parentCultureId).label) + '</b></button><span class="lineage-arrow">→</span>' : '') +
        '<div class="lineage-node is-self"><small>这一瓶</small><b>' + U.esc(c.label) + '</b></div>' +
        (kids.length ? '<span class="lineage-arrow">→</span><div class="lineage-kids">' + kids.map(function (k) {
          return '<button class="lineage-node" data-culture="' + k.id + '"><small>P' + k.passage + '</small><b>' + U.esc(k.label) + '</b></button>';
        }).join('') + '</div>' : '') +
        '</div></section>';
    }

    var charts = '';
    if (NB.Room && NB.Viz) {
      var confSeries = NB.Room.confluenceSeries(c.id);
      var feedIvs = NB.Room.feedIntervals(c.id).slice(-8).map(function (x) {
        return { label: U.fmtDateDot(x.to), value: x.days };
      });
      var counts = NB.Room.countSeries(c.id);
      var viabilityPts = counts.filter(function (x) { return x.viability != null; })
        .map(function (x) { return { at: x.at, value: x.viability }; });
      var densityPts = counts.filter(function (x) { return x.density != null; })
        .map(function (x) { return { at: x.at, value: x.density }; });
      var cellPts = counts.filter(function (x) { return x.cells != null; })
        .map(function (x) { return { at: x.at, value: x.cells }; });
      var useDensity = densityPts.length >= 2;
      var countPts = useDensity ? densityPts : cellPts;
      var countUnit = useDensity ? '/mL' : '';
      var countMax = 1;
      countPts.forEach(function (p) { countMax = Math.max(countMax, p.value); });
      countMax = Math.ceil(countMax / Math.pow(10, Math.floor(Math.log10(countMax))) * 1.15) * Math.pow(10, Math.floor(Math.log10(countMax)));
      var cadence = NB.Room.cadence(now);
      charts = '<section class="block"><div class="block-head"><h2>数据</h2><span class="muted">只画记录里的数</span></div>' +
        '<div class="chart-block"><div class="chart-head"><h4>汇合度</h4><span>' + confSeries.length + ' 个点</span></div>' +
        NB.Viz.line(confSeries, { label: '汇合度 %', max: 100, unit: '%', empty: '还没有记录过汇合度。下次观察或换液时顺手拖一下滑块。' }) +
        '<div class="chart-note">空档不补 0，也不按倍增时间外推；线只连你真实记过的点。</div></div>' +
        '<div class="chart-block"><div class="chart-head"><h4>换液间隔</h4><span>' + (cadence.feedAvg == null ? '样本不足' : '平均 ' + cadence.feedAvg + ' 天') + '</span></div>' +
        (feedIvs.length ? NB.Viz.bars(feedIvs, { label: '换液间隔（天）', unit: ' 天', empty: '至少记两次换液，才能看到间隔。' })
          : '<div class="viz-empty">至少记两次换液，才能看到间隔。</div>') +
        '<div class="chart-note">按相邻两次换液的日历天算，不评价快慢。</div></div>' +
        '<div class="chart-block"><div class="chart-head"><h4>' + (useDensity ? '密度' : '细胞数') + '</h4><span>' + countPts.length + ' 次计数</span></div>' +
        (countPts.length >= 2 ? NB.Viz.line(countPts, {
          label: useDensity ? '密度' : '细胞数', max: countMax, unit: countUnit,
          fmt: useDensity ? function (v) { return U.fmtDensity(v, true); } : function (v) { return U.fmtSci(v, 1) + ' 个'; },
          empty: '至少记两次计数，才能看到趋势。'
        }) : '<div class="viz-empty">至少记两次计数，才能看到趋势。</div>') +
        '<div class="chart-note">只连真实计数；没有计数就不画，不按倍增时间补点。</div></div>' +
        '<div class="chart-block"><div class="chart-head"><h4>计数活率</h4><span>' + viabilityPts.length + ' 次</span></div>' +
        NB.Viz.bars(viabilityPts, { label: '活率 %', unit: '%', max: 100, empty: '还没有计数记录。' }) +
        '<div class="chart-note">只显示每次计数时填写的活率，不做存活预测。</div></div></section>';
    }

    var history = '<section class="block"><div class="block-head"><h2>这一瓶的记录</h2><span class="muted">' + entries.length + ' 条</span></div>' +
      (entries.length ? UI.timeline(entries.slice(0, 60)) : '<div class="timeline-empty">还没有记录。第一次换液、观察或计数都可以记在这里。</div>') +
      (entries.length > 60 ? '<p class="muted center">只显示最近 60 条，完整记录在「记录」里。</p>' : '') +
      '</section>';

    var tools = '<section class="block"><div class="block-head"><h2>操作</h2></div><div class="tool-list">' +
      '<button class="tool-row" data-protocol>' + UI.icon('book', 19) + '<span><b>标准流程</b><small>贴壁 / 悬浮传代、换液、冻存、复苏…</small></span>' + UI.icon('chevron-right', 18) + '</button>' +
      '<button class="tool-row" data-edit>' + UI.icon('edit', 19) + '<span><b>编辑档案</b><small>器皿、代次、培养基、提醒节奏</small></span>' + UI.icon('chevron-right', 18) + '</button>' +
      (c.status === 'active' ? '<button class="tool-row tool-row--danger" data-end>' + UI.icon('x', 19) + '<span><b>结束培养</b><small>污染、弃用或实验结束</small></span>' + UI.icon('chevron-right', 18) + '</button>'
        : '<button class="tool-row" data-revive>' + UI.icon('refresh', 19) + '<span><b>重新启用</b><small>误标结束后可以恢复</small></span>' + UI.icon('chevron-right', 18) + '</button>') +
      '</div></section>';

    return {
      html: '<div class="page page--culture">' + hero + nextBlock + actions + charts + meta + lineage + history + tools + '<div class="page-end">— 记录到这里 —</div></div>',
      mount: function (root) {
        U.on(root, 'click', function (e) {
          if (e.target.closest('[data-back]')) { location.hash = '#/cultures'; return; }
          var op = e.target.closest('[data-op]');
          if (op) { F.openRecord({ type: op.getAttribute('data-op'), cultureId: c.id }); return; }
          if (e.target.closest('[data-more-op]')) { moreOps(c); return; }
          if (e.target.closest('[data-edit]')) { F.openCulture({ culture: c }); return; }
          if (e.target.closest('[data-edit-schedule]')) { F.openCulture({ culture: c, focusSchedule: true }); return; }
          if (e.target.closest('[data-edit-note]')) { editNote(c); return; }
          if (e.target.closest('[data-add-rem]')) { F.openReminder({ cultureId: c.id }); return; }
          if (e.target.closest('[data-protocol]')) { F.openProtocol(Data.protocolFor(c)); return; }
          if (e.target.closest('[data-end]')) { endCulture(c); return; }
          if (e.target.closest('[data-revive]')) {
            c.status = 'active'; c.endedAt = null; c.endReason = '';
            S.save(); NB.App.render(); U.toast('已恢复在养', { kind: 'ok' });
            return;
          }
          var rem = e.target.closest('[data-rem-do]');
          if (rem) {
            var r = due.filter(function (x) { return x.id === rem.getAttribute('data-rem-do'); })[0];
            if (r) Views.handleReminder(r);
            return;
          }
          var rem2 = e.target.closest('[data-culture]');
          if (rem2) { location.hash = '#/culture/' + rem2.getAttribute('data-culture'); return; }
          var ent = e.target.closest('[data-entry]');
          if (ent) Views.openEntry(ent.getAttribute('data-entry'));
        });
      }
    };
  };

  function moreOps(c) {
    var groups = Data.OP_GROUPS;
    var html = groups.map(function (g) {
      var types = Data.OP_ORDER.filter(function (t) {
        return Data.op(t).group === g.id && t !== 'thaw' && t !== 'check';
      });
      if (!types.length) return '';
      return '<div class="op-sheet-group"><h4>' + g.name + '</h4><div class="op-sheet-grid">' +
        types.map(function (type) {
          var op = Data.op(type);
          return '<button class="op-sheet-btn" data-pick="' + type + '" style="--c:' + op.color + '">' + UI.icon(op.icon, 22) + '<span>' + op.label + '</span></button>';
        }).join('') + '</div></div>';
    }).join('');
    var s = UI.sheet({ title: '记录什么？', body: html, tall: true });
    U.on(s.root, 'click', function (e) {
      var b = e.target.closest('[data-pick]');
      if (b) { s.close(); setTimeout(function () { F.openRecord({ type: b.getAttribute('data-pick'), cultureId: c.id }); }, 180); }
    });
  }

  function editNote(c) {
    var s = NB.Forms.formSheet({
      title: '这瓶的备注',
      sub: c.label,
      body: NB.UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 4, value: c.note || '', placeholder: '比如：转染前一天铺板用，别长过 80%。' }),
      submitLabel: '保存',
      onSubmit: function (form) {
        c.note = (NB.Forms.data(form).note || '').trim();
        S.save();
        NB.App.render();
      }
    });
    return s;
  }

  function endCulture(c) {
    var body = '<div class="end-form"><p class="muted">结束后，这瓶会移到「已结束」，不再产生提醒。记录都会保留。</p>' +
      UI.field({ label: '原因', name: 'reason', type: 'select', options: ['实验结束', '污染', '弃用', '冻存保藏', '其他'].map(function (x) { return '<option>' + x + '</option>'; }).join('') });
    var s = NB.Forms.formSheet({
      title: '结束培养',
      sub: c.label,
      body: body,
      submitLabel: '结束',
      danger: true,
      onSubmit: function (form) {
        Data.endCulture(c.id, NB.Forms.data(form).reason || '实验结束');
        S.save();
        NB.App.render();
        U.toast('已结束，记录都还在');
      }
    });
    return s;
  }

  function historyBack() {
    if (window.history.length > 1) window.history.back();
    else location.hash = '#/cultures';
  }
})();
