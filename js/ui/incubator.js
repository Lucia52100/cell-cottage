/* 细胞小屋 · 培养箱视图 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W;
  var UI = CC.UI = CC.UI || {};

  CC.Screens.incubator = {
    render: function (params) {
      var st = S.state, now = SIM.now();
      var unitId = params.unit || 'inc-a';
      var u = M.unitById(unitId);
      var ov = SIM.overview();

      /* ── 单元切换 ── */
      var tabs = '<div class="chips mb14">' + M.UNITS.map(function (x) {
        var n = st.containers.filter(function (c) { return c.unitId === x.id; }).length;
        var al = 0;
        st.containers.filter(function (c) { return c.unitId === x.id; }).forEach(function (c) {
          M.culturesIn(st, c.id).forEach(function (cu) {
            var m = SIM.metrics(cu, now);
            if (m.alertLevel === 'danger') al += 2; else if (m.alertLevel === 'warn') al += 1;
          });
        });
        return '<button class="chip' + (x.id === unitId ? ' on' : '') + '" data-unit="' + x.id + '" type="button">' +
          W.art.icon(x.kind === 'bench' ? 'grid' : 'incubator', { size: 15 }) + U.esc(x.name) +
          ' <span class="pill ' + (al >= 2 ? 'red' : al === 1 ? 'yellow' : 'grey') + '" style="padding:0 7px">' + n + '</span></button>';
      }).join('') + '</div>';

      var head = '<div class="page-head"><div><h1 class="page-title">' + W.ico(u.kind === 'bench' ? 'grid' : 'incubator', 30) +
        U.esc(u.name) + '</h1><div class="page-sub">' +
        (u.kind === 'bench'
          ? '工作台上的器皿不在培养箱里，细胞几乎不生长，pH 也会往碱性漂'
          : u.temp.toFixed(1) + ' °C · ' + u.co2.toFixed(1) + '% CO₂ · ' + u.humidity + '% RH · ' + u.shelves + ' 层 × ' + u.slots + ' 位') +
        '</div></div><div class="btn-row">' +
        '<button class="btn green" data-act="thaw" type="button">' + W.ico('thaw', 18) + '复苏到这里</button>' +
        (u.kind !== 'bench' ? '<button class="btn ghost" data-act="quickpassage" type="button">' + W.ico('passage', 18) + '传代队列</button>' : '') +
        '</div></div>';

      /* ── 读数面板 ── */
      var readout = '<div class="inc-panel' + (u.kind === 'bench' ? ' bench' : '') + ' mb16">' +
        '<div class="inc-body">' +
        '<div class="inc-readout">' +
        (u.kind === 'bench'
          ? '<span>室温 ' + u.temp.toFixed(1) + '°C</span><span>CO₂ ' + u.co2.toFixed(1) + '%</span><span>' + st.containers.filter(function (c) { return c.unitId === u.id; }).length + ' 个器皿</span>'
          : '<span>37.0°C</span><span>5.0% CO₂</span><span>95% RH</span><span>' + st.containers.filter(function (c) { return c.unitId === u.id; }).length + '/' + (u.shelves * u.slots) + ' 位</span>') +
        '</div>';

      /* ── 每层 ── */
      for (var s = 1; s <= u.shelves; s++) {
        var cs = st.containers.filter(function (c) { return c.unitId === u.id && c.shelf === s; })
          .sort(function (a, b) { return a.slot - b.slot; });
        var alerts = 0;
        cs.forEach(function (c) {
          M.culturesIn(st, c.id).forEach(function (cu) {
            var m = SIM.metrics(cu, now);
            if (m.alertLevel === 'danger') alerts += 2; else if (m.alertLevel === 'warn') alerts += 1;
          });
        });
        readout += '<div class="inc-shelf">' +
          '<div class="inc-shelf-h"><span class="ish-name">第 ' + s + ' 层</span>' +
          (alerts ? '<span class="pill ' + (alerts >= 2 ? 'red' : 'yellow') + '">' + alerts + ' 项待处理</span>' : '') +
          '<span class="ish-line"></span>' +
          '<span class="small muted">' + cs.length + ' / ' + u.slots + '</span></div>';
        if (!cs.length) {
          readout += '<div class="small muted" style="padding:12px 4px;border:2px dashed var(--line-2);border-radius:14px;text-align:center">' +
            '这一层是空的 <button class="btn xs green" data-act="thaw" type="button" style="margin-left:8px">放点细胞进来</button></div>';
        } else {
          readout += '<div class="inc-shelf-grid">' + cs.map(function (c) { return W.vesselCard(c, {}); }).join('') + '</div>';
        }
        readout += '</div>';
      }
      readout += '</div></div>';

      /* ── 传代队列 ── */
      var queue = CC.Stats.passageQueue();
      var queueCard = '';
      if (queue.length) {
        queueCard = '<div class="card mt16"><div class="card-h"><h3>' + W.ico('passage', 19) + '传代队列</h3>' +
          '<span class="card-sub">按汇合度排序 · ' + queue.length + ' 份</span></div>' +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>器皿</th><th>细胞系</th><th>代次</th>' +
          '<th class="num">汇合度</th><th class="num">细胞数</th><th class="num">距上次换液</th><th>预计</th><th></th></tr></thead><tbody>' +
          queue.slice(0, 14).map(function (m) {
            var c = m.culture;
            return '<tr><td><b>' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + '</b></td>' +
              '<td><span class="flex center gap6"><i style="width:10px;height:10px;border-radius:9px;background:' + m.line.color + ';border:1.5px solid #794f27"></i>' + U.esc(m.line.name) + '</span></td>' +
              '<td class="mono">P' + c.passage + '</td>' +
              '<td class="num" style="color:' + W.confluenceColor(m.confluence) + ';font-weight:900">' + U.fmtPct(m.confluence) + '</td>' +
              '<td class="num">' + U.fmtCells(m.cells) + '</td>' +
              '<td class="num">' + U.fmtDurShort(m.sinceFedH) + '</td>' +
              '<td class="small">' + (m.confluence >= 1 ? W.pill('已长满', 'red') : m.confluence >= 0.85 ? W.pill('可以传代', 'yellow') : U.fmtDurShort(m.hoursTo85) + '后') + '</td>' +
              '<td><button class="btn xs" data-pass="' + c.id + '" type="button">传代</button></td></tr>';
          }).join('') + '</tbody></table></div>' +
          (queue.length > 14 ? '<p class="small muted mt8">还有 ' + (queue.length - 14) + ' 份，用「传代」按钮可以多选一起处理。</p>' : '') +
          '</div>';
      }

      return head + tabs + readout + queueCard;
    },

    mount: function (root) {
      U.on(root, 'click', '[data-unit]', function (e, t) {
        e.stopPropagation();
        CC.Shell.go('incubator', { unit: t.getAttribute('data-unit') });
      });
      U.on(root, 'click', '.vessel-card', function (e, t) {
        if (e.target.closest('button')) return;
        UI.openDetail(t.getAttribute('data-container'));
      });
      U.on(root, 'click', '[data-act]', function (e, t) {
        var a = t.getAttribute('data-act');
        e.stopPropagation();
        if (a === 'thaw') CC.Wizards.thaw(null, CC.Shell.params().unit || 'inc-a');
        else if (a === 'quickpassage') CC.Wizards.passagePicker();
      });
      U.on(root, 'click', '.vessel-card button[data-act]', function (e, t) {
        e.stopPropagation();
        var a = t.getAttribute('data-act'), id = t.getAttribute('data-id');
        if (a === 'passage') {
          var cs = M.culturesIn(S.state, id);
          if (!cs.length) return;
          CC.Wizards.passage(cs.map(function (c) { return c.id; }));
        } else if (a === 'feed') {
          var cs2 = M.culturesIn(S.state, id);
          if (!cs2.length) return;
          CC.Wizards.feed(cs2.map(function (c) { return c.id; }));
        } else if (a === 'detail') UI.openDetail(id);
      });
      U.on(root, 'click', '[data-pass]', function (e, t) {
        e.stopPropagation();
        CC.Wizards.passage(t.getAttribute('data-pass'));
      });
    }
  };
})();
