/* 细胞小屋 · 细胞系图鉴 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W;
  var UI = CC.UI = CC.UI || {};

  CC.Screens.lines = {
    render: function () {
      var st = S.state, now = SIM.now();
      var usedIds = U.uniq(st.cultures.map(function (c) { return c.lineId; }).concat(st.vials.map(function (v) { return v.lineId; })));
      var all = U.uniq(CC.Data.LINE_LIST.concat(st.lines.map(function (l) { return l.id; })));

      var head = '<div class="page-head"><div><h1 class="page-title">' + W.ico('cells', 30) + '细胞系图鉴</h1>' +
        '<div class="page-sub">已登记 ' + usedIds.length + ' / ' + all.length + ' 系 · 自己建的细胞系可以挂在母系下面做分支（比如 iPSC → T-iPSC / M6-iPSC）</div></div>' +
        '<div class="btn-row">' +
        '<button class="btn ghost" data-act="newline" type="button">' + W.ico('plus', 18) + '新建细胞系</button>' +
        '<button class="btn green" data-act="newline-from" type="button">' + W.ico('cells', 18) + '从内建库派生</button>' +
        '</div></div>';

      function cardFor(id, depth) {
        var l = M.line(st, id);
        var has = usedIds.indexOf(id) >= 0;
        var custom = M.isCustomLine(st, id);
        var kids = M.branchCount(st, id);
        var cs = st.cultures.filter(function (c) { return c.alive && c.lineId === id; });
        var vials = st.vials.filter(function (v) { return v.lineId === id; });
        var ms = cs.map(function (c) { return SIM.metrics(c, now); });
        var maxP = 0;
        st.cultures.filter(function (c) { return c.lineId === id; }).forEach(function (c) { if (c.passage > maxP) maxP = c.passage; });
        var warn = ms.filter(function (m) { return m.alertLevel === 'warn' || m.alertLevel === 'danger'; }).length;

        return '<div class="line-card" data-line="' + id + '" style="' + (has ? '' : 'opacity:.62') +
          (depth ? ';margin-left:26px;border-style:dashed' : '') + '">' +
          '<i class="lc-stripe" style="background:' + l.color + '"></i>' +
          (depth ? '<i style="position:absolute;left:-18px;top:50%;width:14px;height:2px;background:var(--line-2)"></i>' : '') +
          '<div class="lc-char">' + W.art.character({
            morphology: l.morphology, color: l.color, accent: l.accent,
            mood: has ? (warn ? 'stressed' : 'happy') : 'sleepy',
            size: depth ? 68 : 84, accessory: l.accessory, seed: U.hashStr(id)
          }) + '</div>' +
          '<div class="lc-body">' +
          '<div class="lc-name">' + U.esc(l.name) +
          (depth ? '<span class="pill grey" style="font-size:10px">分支</span>' : '') +
          (custom ? '<span class="pill purple" style="font-size:10px">自建</span>' : '') +
          (has ? '' : '<span class="pill grey" style="font-size:10px">未登记</span>') + '</div>' +
          '<div class="lc-alias">' + U.esc(l.alias || '') + ' · ' + U.esc(l.species) + ' · ' + U.esc(l.tissue || '') + '</div>' +
          '<div class="lc-bio clamp2">' + U.esc(l.personality || l.quirk || '') + '</div>' +
          '<div class="lc-stats">' +
          W.pill('Td ' + l.doublingTimeH + 'h', 'blue') +
          W.pill((l.growthMode === 'suspension' ? '悬浮' : l.growthMode === 'mixed' ? '混合' : '贴壁'), 'teal') +
          (cs.length ? W.pill(cs.length + ' 份在养', warn ? 'yellow' : 'green') : '') +
          (vials.length ? W.pill(vials.length + ' 管库存', 'purple', 'freeze') : '') +
          (maxP ? W.pill('最高 P' + maxP, 'grey') : '') +
          (kids ? W.pill(kids + ' 个分支', 'orange') : '') +
          '</div>' +
          '<div class="btn-row mt6">' +
          '<button class="btn xs ghost" data-derive="' + id + '" type="button" title="以它为母系新建一个分支">＋分支</button>' +
          (custom ? '<button class="btn xs ghost" data-editline="' + id + '" type="button">编辑</button>' : '') +
          '</div>' +
          '</div></div>';
      }

      var roots = all.filter(function (id) { var l = M.line(st, id); return !l.parentLineId; });
      var orphans = all.filter(function (id) {
        var l = M.line(st, id);
        return l.parentLineId && all.indexOf(l.parentLineId) < 0;
      });
      var cards = '';
      roots.forEach(function (id) {
        cards += cardFor(id, 0);
        st.lines.filter(function (l) { return l.parentLineId === id; }).forEach(function (b) { cards += cardFor(b.id, 1); });
      });
      orphans.forEach(function (id) { cards += cardFor(id, 0); });

      return head + '<div class="grid g-auto">' + cards + '</div>';
    },
    mount: function (root) {
      U.on(root, 'click', '[data-derive]', function (e, t) {
        e.stopPropagation();
        CC.LineEditor.open({ parentLineId: t.getAttribute('data-derive') });
      });
      U.on(root, 'click', '[data-editline]', function (e, t) {
        e.stopPropagation();
        CC.LineEditor.open({ lineId: t.getAttribute('data-editline') });
      });
      U.on(root, 'click', '.line-card', function (e, t) {
        if (e.target.closest('button')) return;
        UI.lineDetail(t.getAttribute('data-line'));
      });
      U.on(root, 'click', '[data-act="newline"]', function () { CC.LineEditor.open({}); });
      U.on(root, 'click', '[data-act="newline-from"]', function () { CC.Wizards.newLine(); });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     细胞系详情
     ═══════════════════════════════════════════════════════════ */
  UI.lineDetail = function (lineId) {
    var st = S.state, now = SIM.now();
    var l = M.line(st, lineId);
    var cs = st.cultures.filter(function (c) { return c.alive && c.lineId === lineId; });
    var allC = st.cultures.filter(function (c) { return c.lineId === lineId; });
    var vials = st.vials.filter(function (v) { return v.lineId === lineId; });
    var ms = cs.map(function (c) { return SIM.metrics(c, now); });
    var maxP = 0, maxPdl = 0;
    allC.forEach(function (c) { if (c.passage > maxP) maxP = c.passage; if ((c.pdl || 0) > maxPdl) maxPdl = c.pdl; });
    var cap = l.maxPassage || st.settings.passageCapDefault || 30;
    var med = CC.Registry.medium(l.mediumId);
    var incidents = st.incidents.filter(function (i) { return i.lineId === lineId; });
    var totalCells = U.sum(ms, function (m) { return m.cells; });

    var body = '';
    /* ── 头部 ── */
    body += '<div class="flex gap14 wrap mb14" style="align-items:flex-start">' +
      '<div style="flex:0 0 150px;text-align:center">' +
      '<div class="anim-bob">' + W.art.character({
        morphology: l.morphology, color: l.color, accent: l.accent,
        mood: ms.length ? (ms.some(function (m) { return m.alertLevel === 'danger'; }) ? 'sick' : ms.some(function (m) { return m.alertLevel === 'warn'; }) ? 'crowded' : 'proud') : 'sleepy',
        size: 150, accessory: l.accessory, seed: U.hashStr(lineId)
      }) + '</div>' +
      '<div class="small muted mt4">' + U.esc(U.morphText(l.morphology)) + '</div>' +
      '</div>' +
      '<div class="f1" style="min-width:250px">' +
      '<h3 style="font-size:22px">' + U.esc(l.name) + ' <span class="muted" style="font-size:14px">' + U.esc(l.alias || '') + '</span></h3>' +
      '<div class="small muted">' + U.esc(l.species) + ' · ' + U.esc(l.tissue || '') + ' · BSL-' + l.bsl + '</div>' +
      '<div class="mt8" style="font-size:13.5px;line-height:1.7;background:' + U.alpha(l.color, .12) + ';border:2px solid ' + U.alpha(l.color, .45) + ';border-radius:14px;padding:9px 12px">' +
      '<b>' + W.ico('heart', 14) + ' 性格：</b>' + U.esc(l.personality || '') + '</div>' +
      '<div class="flex gap4 wrap mt8">' +
      W.pill(cs.length + ' 份在养', cs.length ? 'green' : 'grey', 'cells') +
      W.pill(vials.length + ' 管冻存', vials.length ? 'purple' : 'grey', 'freeze') +
      W.pill('最高 P' + maxP + ' / 上限 P' + cap, maxP > cap ? 'red' : 'grey') +
      W.pill('PDL ' + U.round(maxPdl, 1), 'blue') +
      (incidents.length ? W.pill(incidents.length + ' 次事故', 'red', 'bug') : '') +
      '</div></div></div>';

    /* ── 参数表 ── */
    body += '<div class="grid g2">';
    body += '<div class="card flat tight"><h4 class="mb6">' + W.ico('info', 16) + ' 培养参数</h4>' + W.kv([
      ['倍增时间', '<b class="mono">' + l.doublingTimeH + ' h</b>'],
      ['饱和密度', l.rhoMax ? '<b class="mono">' + U.fmtDensity(l.rhoMax) + '</b>' : '<span class="muted">不适用（悬浮）</span>'],
      ['密度上限', l.maxDensityPerMl ? '<b class="mono">' + U.fmtDensity(l.maxDensityPerMl, true) + '</b>' : '<span class="muted">—</span>'],
      ['传代比例', '1:' + l.splitMin + ' – 1:' + l.splitMax],
      ['推荐铺板密度', U.fmtDensity(l.seedDensity, l.growthMode === 'suspension')],
      ['消化方式', l.detachBy === 'trypsin' ? 'Trypsin-EDTA 0.25%' : l.detachBy === 'scrape' ? '细胞刮刀（不用胰酶）' : l.detachBy === 'edta' ? 'EDTA 团块传代' : l.detachBy === 'accutase' ? 'Accutase' : '不需要消化'],
      ['培养基', U.esc(med.name) + ' + ' + U.serumText(l.serumPct, l.serumType)],
      ['换液频率', '每周 ' + l.mediumChangePerWeek + ' 次'],
      ['冻存浓度', U.fmtSci(l.cryoDensity || 2e6, 1) + ' /mL'],
      ['复苏活力', '约 ' + l.thawViability + '%']
    ]) + '</div>';
    body += '<div class="card flat tight"><h4 class="mb6">' + W.ico('warning', 16) + ' 注意事项</h4>' +
      '<p style="font-size:12.5px;line-height:1.75">' + U.esc(l.quirk || '暂无特殊注意事项。') + '</p>' +
      '<div class="hr"></div><h4 class="mb6">' + W.ico('beaker', 16) + ' 培养基配方</h4>' +
      '<div class="small muted" style="line-height:1.8">' + U.esc(med.name) + '（' + U.esc(med.glucose) + '，' + med.co2Pct + '% CO₂）<br>' +
      '＋ ' + U.esc(U.serumText(l.serumPct, l.serumType)) +
      (l.supplements && l.supplements.length ? '<br>＋ ' + l.supplements.map(function (sid) {
        var sp = CC.Data.SUPPLEMENT_BY_ID(sid);
        return U.esc(sp.name) + '（' + U.esc(sp.conc) + '）';
      }).join('<br>＋ ') : '') + '</div>' +
      (med.note ? '<div class="small muted mt8">' + U.esc(med.note) + '</div>' : '') +
      '</div>';
    body += '</div>';

    /* ── 在养培养物 ── */
    body += '<div class="mt14"><h4 class="mb6">' + W.ico('flask', 16) + ' 正在培养的（' + cs.length + ' 份，合计 ' + U.fmtCells(totalCells) + ' 细胞）</h4>';
    if (!cs.length) body += '<p class="small muted">这一系现在没有在养的培养物。可以从液氮罐复苏一管。</p>';
    else {
      body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>器皿</th><th>位置</th><th>代次</th><th class="num">细胞数</th>' +
        '<th class="num">汇合度</th><th class="num">活力</th><th>状态</th><th></th></tr></thead><tbody>' +
        ms.map(function (m) {
          var c = m.culture;
          return '<tr><td><b>' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + '</b></td>' +
            '<td class="small muted">' + U.esc(M.unitById(m.container ? m.container.unitId : 'inc-a').name) + ' ' + (m.container ? m.container.shelf : 1) + ' 层</td>' +
            '<td class="mono">P' + c.passage + '</td><td class="num">' + U.fmtCells(m.cells) + '</td>' +
            '<td class="num" style="color:' + W.confluenceColor(m.confluence) + ';font-weight:900">' + U.fmtPct(m.confluence) + '</td>' +
            '<td class="num">' + Math.round(c.viability) + '%</td>' +
            '<td>' + W.pill(m.condition.label, m.condition.color) + '</td>' +
            '<td><button class="btn xs ghost" data-open="' + c.containerId + '" type="button">详情</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    body += '</div>';

    /* ── 冻存库存 ── */
    body += '<div class="mt14"><h4 class="mb6">' + W.ico('freeze', 16) + ' 冻存库存（' + vials.length + ' 管）</h4>';
    if (!vials.length) body += '<p class="small muted">还没有冻存任何一管。建议在对数生长期、活力 &gt;90% 时冻存，保住一整个工作库。</p>';
    else {
      body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>代次</th><th class="num">每管细胞</th><th class="num">活力</th><th>位置</th><th>冻存日期</th><th></th></tr></thead><tbody>' +
        U.sortBy(vials, function (v) { return v.passage; }).map(function (v) {
          return '<tr><td class="mono">P' + v.passage + '</td><td class="num">' + U.fmtCells(v.cellsPerVial) + '</td>' +
            '<td class="num">' + Math.round(v.viability) + '%</td>' +
            '<td class="mono small">' + U.esc(v.location.rack + '/' + v.location.box + '/' + v.location.pos) + '</td>' +
            '<td class="small muted">' + U.fmtDateFull(v.frozenAt) + '</td>' +
            '<td><button class="btn xs" data-thawv="' + v.id + '" type="button">复苏</button></td></tr>';
        }).join('') + '</tbody></table></div>';
      if (vials.length < 2) body += '<p class="small mt8" style="color:#b06d21;font-weight:700">库存只剩 ' + vials.length + ' 管，建议再冻几管备用。</p>';
    }
    body += '</div>';

    /* ── 传代历史 ── */
    var hist = st.events.filter(function (e) { return e.type === 'passage' && e.data && e.data.lineId === lineId; });
    body += '<div class="mt14"><h4 class="mb6">' + W.ico('passage', 16) + ' 传代历史（' + hist.length + ' 次）</h4>';
    if (!hist.length) body += '<p class="small muted">还没有传代记录。</p>';
    else {
      body += '<div class="tbl-wrap" style="max-height:260px;overflow-y:auto"><table class="tbl"><thead><tr><th>时间</th><th>事件</th><th class="num">稀释</th><th class="num">细胞</th></tr></thead><tbody>' +
        hist.slice().reverse().map(function (e) {
          return '<tr><td class="small muted nowrap">' + U.fmtDateTime(e.t) + '</td>' +
            '<td class="small">' + U.esc(e.text.replace(/^传代\s*/, '')) + '</td>' +
            '<td class="num mono">' + (e.data.dilution ? '1:' + U.round(e.data.dilution, 1) : '—') + '</td>' +
            '<td class="num mono">' + (e.data.cells ? U.fmtCells(e.data.cells) : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    body += '</div>';

    /* ── 备注 ── */
    body += '<div class="field mt14"><label>这一系的备注</label>' +
      '<textarea class="input" data-lnote placeholder="例如：本实验室从 ATCC 引入，工作库在 R1/B2；实验请用 P20 以内的细胞">' + U.esc((M.line(st, lineId).notes) || '') + '</textarea>' +
      '<button class="btn xs ghost mt4" data-savenote type="button">保存备注</button></div>';

    var api = W.modal({
      title: l.name + ' · 细胞系档案', ico: 'cells', body: body, wide: true,
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        (vials.length ? '<button class="btn" data-thawv="' + vials[0].id + '" type="button">' + W.ico('thaw', 16) + '复苏一管</button>' : '') +
        (cs.length ? '<button class="btn green" data-open2="' + cs[0].containerId + '" type="button">去培养箱看</button>' : ''),
      onMount: function (a) {
        U.on(a.el, 'click', '[data-open]', function (e, t) { a.close(); UI.openDetail(t.getAttribute('data-open')); });
        U.on(a.el, 'click', '[data-open2]', function (e, t) { a.close(); CC.Shell.go('incubator', {}); UI.openDetail(t.getAttribute('data-open2')); });
        U.on(a.el, 'click', '[data-thawv]', function (e, t) { a.close(); CC.Wizards.thaw(t.getAttribute('data-thawv')); });
        U.on(a.el, 'click', '[data-savenote]', function () {
          var rec = M.line(S.state, lineId);
          rec.notes = U.$('[data-lnote]', a.el).value;
          S.log('system', '更新了 ' + rec.name + ' 的备注');
          S.saveSoon(); S.emit('change', { reason: 'lineNote' });
          W.toast('备注已保存', 'good');
        });
      }
    });
    return api;
  };
})();
