/* 细胞小屋 · 向导
   复苏 / 传代 / 换液 / 计数 / 冻存 / 丢弃 / 支原体 / 观察 / 移动 / 配培养基 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W, A = CC.Actions;
  var WZ = {};

  /* ═══════════════════════════════════════════════════════════
     通用：培养物选择列表
     ═══════════════════════════════════════════════════════════ */
  function cultureRows(selected, opts) {
    opts = opts || {};
    var st = S.state, now = SIM.now();
    var alive = M.aliveCultures(st);
    if (!alive.length) return '<p class="small muted">现在没有任何活着的培养物。</p>';
    var byLine = U.groupBy(alive, function (c) { return c.lineId; });
    var html = '';
    Object.keys(byLine).forEach(function (lid) {
      var line = M.line(st, lid);
      html += '<div class="mb6 flex center gap6" style="font-size:12px;font-weight:800;color:var(--ink-3)">' +
        '<i style="width:11px;height:11px;border-radius:9px;background:' + line.color + ';border:1.5px solid #794f27"></i>' +
        U.esc(line.name) + '</div>';
      byLine[lid].forEach(function (c) {
        var m = SIM.metrics(c, now);
        var on = selected.indexOf(c.id) >= 0;
        html += '<label class="card tight flex center gap8 pointer mb6" style="cursor:pointer;' + (on ? 'border-color:var(--teal);box-shadow:0 0 0 3px var(--teal-l)' : '') + '">' +
          '<input type="checkbox" data-pick="' + c.id + '"' + (on ? ' checked' : '') + ' style="width:19px;height:19px;accent-color:var(--teal)">' +
          '<span style="width:44px;flex:0 0 44px">' + W.art.face({ morphology: line.morphology, color: line.color, accent: line.accent, mood: m.mood, size: 44, accessory: line.accessory, seed: c.seed }) + '</span>' +
          '<div class="f1" style="min-width:0">' +
          '<div style="font-size:12.5px;font-weight:800">' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? ' · ' + c.wellId : '') +
          ' <span class="muted" style="font-weight:600">P' + c.passage + '</span></div>' +
          '<div class="small muted">' + U.fmtCells(m.cells) + ' 细胞 · ' + U.fmtPct(m.confluence) + ' 汇合 · ' +
          U.esc(M.unitById(m.container ? m.container.unitId : 'inc-a').name) + '</div>' +
          (opts.showAlerts && m.alerts.length ? '<div class="small" style="color:var(--red-d);font-weight:700">' + U.esc(m.alerts[0].text) + '</div>' : '') +
          '</div>' +
          '<span class="pill ' + W.alertColor(m.alertLevel) + '">' + U.esc(m.condition.label) + '</span>' +
          '</label>';
      });
    });
    return html;
  }

  function bindPickers(root, selected, onChange) {
    U.on(root, 'change', '[data-pick]', function (e, t) {
      var id = t.getAttribute('data-pick');
      var i = selected.indexOf(id);
      if (t.checked && i < 0) selected.push(id);
      else if (!t.checked && i >= 0) selected.splice(i, 1);
      if (onChange) onChange(selected);
    });
  }

  /* ═══════════════════════════════════════════════════════════
     复苏向导
     ═══════════════════════════════════════════════════════════ */
  WZ.thaw = function (vialId, unitId) {
    var st = S.state, now = SIM.now();
    var s = {
      step: vialId ? 2 : 1,
      vialId: vialId || null,
      lineId: null,
      typeId: null,
      count: 1,
      density: null,
      densityMode: 'maintain',
      useWholeVial: true,
      mediumId: null,
      unitId: unitId || 'inc-a',
      spin: true,
      notes: ''
    };

    /** 统一的复苏推算，step2 与 step3 共用同一份数字 */
    function calc() {
      var vial = M.vial(st, s.vialId);
      var line = vial ? M.line(st, vial.lineId) : M.line(st, s.lineId);
      var vt = CC.Data.vesselById(s.typeId || 'flask-t75');
      var susp = line.growthMode === 'suspension' || vt.growthMode === 'suspension';
      var usable = vial ? vial.cellsPerVial * (s.spin ? 0.88 : 0.78) : 1e6;
      var units = s.count * (vt.wellCount || 1);
      var area = units * vt.areaCm2;
      var vol = units * vt.volumePerWellMl;
      var wanted = s.density || (susp ? (line.seedDensity || 2e5) : (line.seedDensity || 1.5e4));
      var need = susp ? wanted * vol : wanted * area;
      var whole = s.useWholeVial;
      var plated, leftover = 0;
      if (whole || usable <= need) plated = usable;
      else { plated = need; leftover = usable - need; }
      var density = susp ? plated / Math.max(vol, 0.1) : plated / Math.max(area, 1);
      return {
        vial: vial, line: line, vt: vt, susp: susp, usable: usable,
        units: units, area: area, vol: vol, wanted: wanted, need: need,
        whole: whole, plated: plated, leftover: leftover, density: density,
        hours: A.estHoursToConfluence(density, line, susp),
        suggest: A.suggestVessel(line.id, usable)
      };
    }

    function ensureVessel() {
      if (s.typeId) return;
      var c0 = calc();
      s.typeId = c0.suggest;
      s.density = c0.susp ? (c0.line.seedDensity || 2e5) : (c0.line.seedDensity || 1.5e4);
    }

    function render() {
      var body = '';
      var steps = ['选冻存管', '选器皿与密度', '确认复苏'];
      body += '<div class="steps">' + steps.map(function (t, i) {
        var n = i + 1;
        return '<div class="step ' + (s.step === n ? 'on' : '') + ' ' + (s.step > n ? 'done' : '') + '">' +
          '<span class="st-n">' + (s.step > n ? '✓' : n) + '</span>' + t + '</div>' +
          (i < steps.length - 1 ? '<span class="step-sep"></span>' : '');
      }).join('') + '</div>';

      if (s.step === 1) {
        body += '<p class="small muted mb10">从液氮罐里挑一管细胞。复苏会消耗掉这一管。</p>';
        var byLine = U.groupBy(st.vials, function (v) { return v.lineId; });
        if (!st.vials.length) {
          body += '<div class="empty-state">' + W.art.mascot({ size: 120, mood: 'think' }) +
            '<h3>液氮罐是空的</h3><p>你可以先从细胞系图鉴里挑一个细胞系，直接建一支新的工作库。</p>' +
            '<button class="btn green" data-newline type="button">新建细胞系</button></div>';
        } else {
          Object.keys(byLine).forEach(function (lid) {
            var line = M.line(st, lid);
            body += '<div class="mb6 flex center gap6" style="font-size:12px;font-weight:800;color:var(--ink-3)">' +
              '<i style="width:11px;height:11px;border-radius:9px;background:' + line.color + ';border:1.5px solid #794f27"></i>' +
              U.esc(line.name) + ' <span class="muted">' + U.esc(line.alias || '') + '</span></div>';
            byLine[lid].forEach(function (v) {
              var on = s.vialId === v.id;
              body += '<label class="card tight flex center gap8 pointer mb6" style="cursor:pointer;' + (on ? 'border-color:var(--teal);box-shadow:0 0 0 3px var(--teal-l)' : '') + '">' +
                '<input type="radio" name="vial" data-vial="' + v.id + '"' + (on ? ' checked' : '') + ' style="width:19px;height:19px;accent-color:var(--teal)">' +
                '<div class="f1"><div style="font-size:12.5px;font-weight:800">P' + v.passage + ' · ' + U.fmtCells(v.cellsPerVial) + ' 细胞/管</div>' +
                '<div class="small muted">位置 ' + U.esc(v.location.rack + '/' + v.location.box + '/' + v.location.pos) +
                ' · 冻于 ' + U.fmtDateFull(v.frozenAt) + ' · 活力 ' + Math.round(v.viability) + '%</div></div>' +
                '<span style="width:40px;flex:0 0 40px">' + W.art.face({ morphology: line.morphology, color: line.color, accent: line.accent, mood: 'frozen', size: 40, accessory: line.accessory }) + '</span>' +
                '</label>';
            });
          });
          body += '<div class="hr"></div><button class="btn ghost sm" data-newline type="button">' + W.ico('plus', 16) + '新建一支细胞系</button>';
        }
      } else if (s.step === 2) {
        ensureVessel();
        var c = calc();
        var vial = c.vial, line = c.line, susp = c.susp, vt = c.vt;
        if (!s.mediumId) s.mediumId = line.mediumId;

        body += '<div class="card flat tight mb14 flex center gap10">' +
          '<span style="width:52px;flex:0 0 52px">' + W.art.face({ morphology: line.morphology, color: line.color, accent: line.accent, mood: 'frozen', size: 52, accessory: line.accessory }) + '</span>' +
          '<div class="f1"><b>' + U.esc(line.name) + '</b> <span class="muted small">' + U.esc(line.alias || '') + '</span>' +
          '<div class="small muted">' + (vial ? 'P' + vial.passage + ' · ' + U.fmtCells(vial.cellsPerVial) + ' 细胞 · 活力 ' + Math.round(vial.viability) + '%' : '新建细胞系') +
          ' · ' + U.esc(line.mediumId ? CC.Registry.medium(line.mediumId).name : '') + '</div></div>' +
          '<span class="pill ' + (susp ? 'blue' : 'teal') + '">' + (susp ? '悬浮' : '贴壁') + '</span></div>';

        body += '<div class="field"><label>铺到哪种器皿</label></div>';
        body += W.vesselPicker({
          selected: s.typeId,
          filter: function (v) { return susp ? true : v.growthMode !== 'suspension'; }
        });

        /* ── 铺板方式：整管 vs 按密度 ── */
        body += '<div class="chips mb10">' +
          '<button class="chip' + (s.useWholeVial ? ' on' : '') + '" data-whole="1" type="button">整管铺板（实际做法）</button>' +
          '<button class="chip' + (!s.useWholeVial ? ' on' : '') + '" data-whole="0" type="button">按密度铺板</button>' +
          '</div>';

        body += '<div class="row">' +
          '<div class="field"><label>数量</label><input class="input" type="number" min="1" max="24" value="' + s.count + '" data-f="count"></div>' +
          '<div class="field"><label>' + (susp ? '接种密度 (cells/mL)' : '铺板密度 (cells/cm²)') + '</label>' +
          '<input class="input" type="number" step="1000" value="' + U.round(c.wanted, 0) + '" data-f="density"' +
          (s.useWholeVial ? ' disabled title="整管铺板时密度由细胞数和器皿面积决定"' : '') + '></div>' +
          '<div class="field" style="flex:2 1 240px"><label>培养基</label>' + W.mediumPickerRow(s.mediumId).replace('data-role="medium"', 'data-role="medium" data-f="medium"') + '</div>' +
          '</div>';

        body += '<div class="chips mb10">' +
          [['maintain', '维持传代', susp ? 2e5 : 1.5e4], ['expand', '扩增', susp ? 1e5 : 0.8e4],
           ['transfect', '转染', susp ? 3e5 : 3e4], ['assay', '检测', susp ? 2e5 : 2e4]]
            .map(function (p) { return '<button class="chip' + (s.densityMode === p[0] ? ' on' : '') + '" data-dmode="' + p[0] + '" data-dv="' + p[2] + '" type="button">' + p[1] + ' · ' + U.fmtDensity(p[2], susp) + '</button>'; }).join('') +
          '<span class="small muted" style="align-self:center;margin-left:6px">' +
          (s.useWholeVial ? '（整管铺板时密度只是参考值）' : '') + '</span>' +
          '</div>';

        /* ── 实时推算 ── */
        var recommended = susp ? (line.seedDensity || 2e5) : (line.seedDensity || 1.5e4);
        var dev = c.density / recommended;
        var densColor = dev > 3.5 || dev < 0.4 ? 'var(--red-d)' : dev > 2 || dev < 0.6 ? '#b06d21' : 'var(--green-d)';
        body += '<div class="card flat tight mt10">' +
          '<div class="flex between small"><span>这一管可用细胞（扣除复苏损失）</span><b class="mono">' + U.fmtCells(c.usable) + '</b></div>' +
          '<div class="flex between small"><span>实际铺下去的细胞</span><b class="mono">' + U.fmtCells(c.plated) + '</b></div>' +
          (c.leftover > 0 ? '<div class="flex between small"><span>多余丢弃</span><b class="mono" style="color:var(--red-d)">' + U.fmtCells(c.leftover) + '</b></div>' : '') +
          '<div class="hr" style="margin:9px 0"></div>' +
          '<div class="flex between small"><span>' + (susp ? '接种浓度' : '铺板密度') + '</span>' +
          '<b class="mono" style="color:' + densColor + '">' + U.fmtDensity(c.density, susp) + '</b></div>' +
          '<div class="flex between small"><span>该系推荐密度</span><b class="mono muted">' + U.fmtDensity(recommended, susp) + '</b></div>' +
          '<div class="flex between small"><span>铺下去的初始汇合度</span><b class="mono">' + U.fmtPct(Math.min(1, c.density / (susp ? (line.maxDensityPerMl || 2.5e6) : (line.rhoMax || 1e5)))) + '</b></div>' +
          '<div class="flex between small"><span>预计长到 85% 汇合</span><b class="mono">' + U.fmtDur(c.hours) + '</b></div>' +
          '</div>';

        body += W.warnList([
          (c.whole && !susp && c.density > 6e4) ? { level: 'danger', text: '整管铺进 ' + vt.short + ' 的密度是 ' + U.fmtDensity(c.density) + '，太高了 —— 一复苏就接近 80% 汇合，还没等你观察就得传代。建议换成 ' + U.esc(CC.Data.vesselById(c.suggest).name) } : null,
          (c.whole && !susp && c.density < 5e3) ? { level: 'warn', text: '整管铺进 ' + vt.short + ' 只有 ' + U.fmtDensity(c.density) + '，太稀，会长得很慢' } : null,
          (!c.whole && c.leftover > 0) ? { level: 'warn', text: '按密度铺板会剩下 ' + U.fmtCells(c.leftover) + ' 个细胞，解冻后的细胞不能回冻，只能丢掉' } : null,
          (c.vial && c.vial.viability < 60) ? { level: 'warn', text: '冻存活力偏低（' + Math.round(c.vial.viability) + '%），复苏后可能生长缓慢' } : null
        ].filter(Boolean));

        body += '<div class="small muted mt8">系统推荐器皿：<b>' + U.esc(CC.Data.vesselById(c.suggest).name) + '</b>' +
          (c.suggest === s.typeId ? '（当前已选中）' : ' —— 按这管细胞的数量，用它铺板密度最接近推荐值') + '</div>';

        body += '<div class="row mt10"><label class="check"><input type="checkbox" data-f="spin"' + (s.spin ? ' checked' : '') + '>离心去 DMSO（标准法，损失约 12%）</label></div>';
        body += '<div class="small muted mt4">不离心直接稀释铺板损失更大（约 22%），但对敏感细胞更温和。</div>';

        body += '<div class="field mt10"><label>放置位置</label>' + W.slotSelect(s.unitId, 1, 0).replace(/data-role="unit"/, 'data-f="unit"') + '</div>';
        body += '<div class="field"><label>备注</label><input class="input" data-f="notes" placeholder="例如：第 3 支工作库，用于下周的转染" value="' + U.esc(s.notes) + '"></div>';
      } else if (s.step === 3) {
        var c3 = calc();
        var vial2 = c3.vial, line2 = c3.line, vt2 = c3.vt, susp2 = c3.susp;
        var rows = [
          ['细胞系', '<b>' + U.esc(line2.name) + '</b> ' + U.esc(line2.alias || '') + ' <span class="pill purple">P' + (vial2 ? vial2.passage : 0) + '</span>'],
          ['来源', vial2 ? ('液氮罐 ' + vial2.location.rack + '/' + vial2.location.box + '/' + vial2.location.pos + ' · ' + U.fmtCells(vial2.cellsPerVial) + '/管') : '新建细胞系'],
          ['去向', s.count + ' × ' + U.esc(vt2.name) + '（共 ' + U.round(c3.area, 0) + ' cm²）'],
          ['铺板方式', c3.whole ? '整管铺板（' + U.fmtCells(c3.plated) + ' 细胞）' : '按密度铺板（' + U.fmtCells(c3.plated) + ' 细胞' + (c3.leftover > 0 ? '，丢弃 ' + U.fmtCells(c3.leftover) : '') + '）'],
          [susp2 ? '接种浓度' : '铺板密度', '<b class="mono">' + U.fmtDensity(c3.density, susp2) + '</b>（推荐 ' + U.fmtDensity(susp2 ? (line2.seedDensity || 2e5) : (line2.seedDensity || 1.5e4), susp2) + '）'],
          ['每器皿细胞数', U.fmtCells(c3.plated / s.count)],
          ['每器皿培养基', U.round(A.volumeFor(s.typeId, vt2.wellCount), 1) + ' mL ' + U.esc(CC.Registry.medium(s.mediumId).name)],
          ['复苏方式', s.spin ? '37°C 水浴 → 离心 200–300 ×g 5 min → 重悬铺板' : '37°C 水浴 → 直接 1:10 稀释铺板（不离心）'],
          ['预计长到 85%', U.fmtDur(c3.hours)],
          ['放置', U.esc(M.unitById(s.unitId).name)]
        ];
        body += W.kv(rows);
        body += '<div class="card flat tight mt10 small" style="line-height:1.8">' +
          '<b>' + W.ico('info', 14) + ' 复苏要点</b><br>' +
          '· 水浴快速解冻，剩一小块冰时取出，别让它完全化到室温<br>' +
          '· 逐滴加入预温培养基，避免渗透压冲击<br>' +
          '· 离心后重悬铺板，<b>约 24 小时后换一次液</b>去掉残留 DMSO 和死细胞<br>' +
          '· 复苏后 24–48 小时才恢复到正常生长速度，前几天长得慢是正常的</div>';
        if (line2.quirk) body += '<div class="small mt8" style="background:rgba(169,140,240,.12);border:2px solid rgba(169,140,240,.4);border-radius:12px;padding:8px 11px"><b>' + U.esc(line2.name) + ' 的脾气：</b>' + U.esc(line2.quirk) + '</div>';
      }
      return body;
    }

    var api = W.modal({
      title: '复苏细胞', ico: 'thaw', wide: true,
      body: render(),
      footer: footer(),
      onMount: function (api2) {
        bind(api2);
      }
    });

    function footer() {
      var f = '';
      if (s.step > 1) f += '<button class="btn ghost" data-nav="back" type="button">上一步</button>';
      if (s.step < 3) f += '<button class="btn" data-nav="next" type="button">下一步</button>';
      else f += '<button class="btn green" data-nav="go" type="button">' + W.ico('thaw', 16) + '开始复苏</button>';
      f += '<button class="btn ghost" data-close="1" type="button">取消</button>';
      return f;
    }
    function refresh() { api.setBody(render()); api.setFooter(footer()); bind(api); }

    function bind(api2) {
      if (api2._ccBound) return; api2._ccBound = true;
      U.on(api2.el, 'click', '[data-nav]', function (e, t) {
        var n = t.getAttribute('data-nav');
        if (n === 'back') { s.step--; refresh(); return; }
        if (n === 'next') {
          if (s.step === 1 && !s.vialId && !s.lineId) { W.toast('先选一管细胞', 'warn'); return; }
          s.step++; refresh(); return;
        }
        if (n === 'go') {
          var r = A.thaw({
            vialId: s.vialId, vesselTypeId: s.typeId, count: s.count, density: s.density,
            useWholeVial: s.useWholeVial,
            mediumId: s.mediumId, unitId: s.unitId, spin: s.spin, notes: s.notes
          });
          api2.close();
          if (!r.ok) { W.toast(r.error || '复苏失败', 'bad'); return; }
          W.toast('复苏成功！铺了 ' + r.cultures.length + ' 份培养，' + U.fmtCells(r.cells) + ' 个细胞', 'good');
          r.warnings.forEach(function (w) { W.toast(w, 'warn', 5000); });
          if (r.mediumShortfall > 0) W.toast('培养基库存不足，缺 ' + r.mediumShortfall + ' mL', 'warn');
          CC.Shell.go('incubator', { unit: s.unitId });
        }
      });
      U.on(api2.el, 'change', '[data-vial]', function (e, t) { s.vialId = t.getAttribute('data-vial'); s.lineId = null; s.typeId = null; refresh(); });
      U.on(api2.el, 'change', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        s[k] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? Number(t.value) : t.value);
        if (k === 'unit') { s.unitId = t.value; }
        if (k !== 'notes') refresh();
      });
      U.on(api2.el, 'click', '[data-whole]', function (e, t) {
        s.useWholeVial = t.getAttribute('data-whole') === '1';
        refresh();
      });
      U.on(api2.el, 'click', '[data-vessel]', function (e, t) {
        s.typeId = t.getAttribute('data-vessel'); refresh();
      });
      U.on(api2.el, 'click', '[data-dmode]', function (e, t) {
        s.densityMode = t.getAttribute('data-dmode');
        s.density = Number(t.getAttribute('data-dv'));
        refresh();
      });
      U.on(api2.el, 'click', '[data-newline]', function () { api2.close(); WZ.newLine(function (id) { s.lineId = id; s.vialId = null; s.step = 2; WZ.thaw(null); }); });
      U.on(api2.el, 'click', '[data-newformula]', function () { WZ.mediumForm(); });
      U.on(api2.el, 'click', '[data-reagents]', function () { WZ.reagentBrowser(function (mid) { if (mid) s.mediumId = mid; refresh(); }); });
    }
  };

  /* 新建细胞系 */
  WZ.newLine = function (cb) {
    var body = '<div class="card flat tight mb10 flex center gap8" style="border-color:var(--purple)">' +
      '<span style="width:30px;height:30px;flex:0 0 30px">' + W.art.icon('edit', { size: 30 }) + '</span>' +
      '<div class="f1"><b style="font-size:13px">自己填参数新建一个</b>' +
      '<div class="small muted">名称、倍增时间、培养基配方、注意事项、形象全部自己定，还能挂在某个母系下做分支</div></div>' +
      '<button class="btn sm purple" data-custom type="button">开始</button></div>' +
      '<div class="hr"></div>' +
      '<p class="small muted mb10">或者从内建目录里挑一个（共 ' + CC.Data.LINE_LIST.length + ' 系）。想派生分支就点那一行右边的「＋分支」。</p>' +
      '<div class="field"><label>搜索</label><input class="input" data-q placeholder="输入名称，例如 HeLa、293、HMC3、星形胶质…"></div>' +
      '<div class="grid g2" data-list style="max-height:420px;overflow-y:auto">' +
      CC.Data.LINE_LIST.map(function (id) {
        var l = CC.Data.lineById(id);
        return '<div class="flex gap6 center" data-row="' + id + '" style="align-items:stretch">' +
          '<button class="pick f1" data-line="' + id + '" type="button" style="flex-direction:row;text-align:left;gap:9px;padding:8px 10px">' +
          '<span style="width:44px;flex:0 0 44px">' + W.art.face({ morphology: l.morphology, color: l.color, accent: l.accent, mood: 'happy', size: 44, accessory: l.accessory }) + '</span>' +
          '<span class="f1" style="min-width:0"><span class="p-name" style="display:block">' + U.esc(l.name) + '</span>' +
          '<span class="p-meta" style="display:block">' + U.esc(l.alias || '') + ' · ' + U.esc(l.species) + ' · Td ' + l.doublingTimeH + 'h</span></span>' +
          '</button>' +
          '<button class="btn xs ghost" data-branch="' + id + '" type="button" title="以它为母系新建分支">＋分支</button>' +
          '</div>';
      }).join('') + '</div>';
    W.modal({
      title: '新建细胞系', ico: 'cells', body: body, wide: true,
      onMount: function (api) {
        U.on(api.el, 'input', '[data-q]', function (e, t) {
          var q = t.value.toLowerCase();
          U.$$('[data-line]', api.el).forEach(function (b) {
            var l = CC.Data.lineById(b.getAttribute('data-line'));
            var hay = (l.name + l.alias + l.species + l.tissue).toLowerCase();
            b.style.display = hay.indexOf(q) >= 0 ? '' : 'none';
          });
        });
        U.on(api.el, 'click', '[data-custom]', function () { api.close(); CC.LineEditor.open({}); });
        U.on(api.el, 'click', '[data-branch]', function (e, t) {
          e.stopPropagation();
          api.close();
          CC.LineEditor.open({ parentLineId: t.getAttribute('data-branch') });
        });
        U.on(api.el, 'click', '[data-line]', function (e, t) {
          var id = t.getAttribute('data-line');
          var st = S.state, now = SIM.now();
          var line = M.ensureLine(st, id, now);
          /* 新建即视为有一支工作库 */
          var v = M.newVial(st, { lineId: id, passage: 0, pdl: 0, cellsPerVial: 2e6, volumeMl: 1, frozenAt: now, viability: 92, note: '新建工作库' });
          st.vials.push(v);
          S.log('system', '登记了新的细胞系 ' + line.name + '，并建立了一支工作库');
          S.saveSoon(); S.emit('change', { reason: 'newLine' });
          api.close();
          if (cb) cb(id); else W.toast('已登记 ' + line.name + '，液氮罐里多了一支工作库', 'good');
        });
      }
    });
  };

  /* ═══════════════════════════════════════════════════════════
     传代向导
     ═══════════════════════════════════════════════════════════ */
  WZ.passagePicker = function () {
    var selected = [];
    var body = '<p class="small muted mb10">选一个或多个来源器皿。多选时会把细胞合在一起重新分配（必须是同一个细胞系）。</p>' +
      '<div data-list>' + cultureRows(selected, { showAlerts: true }) + '</div>' +
      '<div class="card flat tight mt10" data-sum></div>';
    var api = W.modal({
      title: '选择传代来源', ico: 'passage', wide: true, body: body,
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn" data-go type="button">下一步：定比例</button>',
      onMount: function (api2) {
        var upd = function () {
          var plan = selected.length ? A.passageMath(selected, [{ typeId: 'flask-t75', count: 1 }]) : null;
          U.$('[data-sum]', api2.el).innerHTML = selected.length
            ? '<div class="flex between"><span>已选 <b>' + selected.length + '</b> 份培养</span>' +
              '<span>合计 <b class="mono">' + U.fmtCells(plan.totalCells) + '</b> 细胞 · <b class="mono">' + U.round(plan.sourceArea, 1) + '</b> cm²</span></div>' +
              (plan.errors.length ? '<div class="small" style="color:var(--red-d);font-weight:700;margin-top:4px">' + U.esc(plan.errors[0]) + '</div>' : '')
            : '<span class="muted small">还没选任何来源</span>';
        };
        bindPickers(api2.el, selected, function () {
          U.$$('.card.tight', api2.el).forEach(function (c) { });
          upd();
        });
        upd();
        U.on(api2.el, 'click', '[data-go]', function () {
          if (!selected.length) { W.toast('至少选一个来源', 'warn'); return; }
          var plan = A.passageMath(selected, [{ typeId: 'flask-t75', count: 1 }]);
          if (plan.errors.length) { W.toast(plan.errors[0], 'bad'); return; }
          api2.close();
          WZ.passage(selected.slice());
        });
      }
    });
  };

  /** 主传代向导 */
  WZ.passage = function (cultureIds) {
    var st = S.state, now = SIM.now();
    var ids = Array.isArray(cultureIds) ? cultureIds.slice() : [cultureIds];
    var first = M.culture(st, ids[0]);
    if (!first) { W.toast('找不到来源培养物', 'bad'); return; }
    var line = M.line(st, first.lineId);
    var srcArea = U.sum(ids.map(function (id) { return M.vesselTypeOf(st, M.culture(st, id)).areaCm2; }), function (x) { return x; });
    var srcTypeId = M.container(st, first.containerId).typeId;

    var s = {
      step: 1,
      ids: ids,
      ratio: U.clamp(Math.round((line.splitMin + line.splitMax) / 2), 2, 50),
      targets: [],
      mediumId: line.mediumId,
      harvestPct: 1,
      unitId: 'inc-a',
      plateFormat: 'plate-6',
      plateWells: [],
      notes: ''
    };
    /* 默认给一个去向：和来源同类型的器皿，按比例算数量 */
    s.targets.push({ typeId: srcTypeId, count: Math.max(1, s.ratio) });

    function recalcFromRatio() {
      /* 按比例重新计算"瓶/皿"类去向的数量；孔板类保持用户选定的孔 */
      s.targets.forEach(function (t) {
        if (t.wells) return;
        var vt = CC.Data.vesselById(t.typeId);
        t.count = Math.max(1, Math.round(s.ratio * srcArea / (vt.wellCount * vt.areaCm2)));
      });
    }
    recalcFromRatio();

    function plan() { return A.passageMath(s.ids, s.targets, s.harvestPct); }

    function render() {
      var p = plan();
      var body = '';
      var steps = ['来源', '比例与去向', '确认'];
      body += '<div class="steps">' + steps.map(function (t, i) {
        var n = i + 1;
        return '<div class="step ' + (s.step === n ? 'on' : '') + ' ' + (s.step > n ? 'done' : '') + '">' +
          '<span class="st-n">' + (s.step > n ? '✓' : n) + '</span>' + t + '</div>' +
          (i < steps.length - 1 ? '<span class="step-sep"></span>' : '');
      }).join('') + '</div>';

      if (s.step === 1) {
        body += '<p class="small muted mb10">传代就是把这些细胞消化下来，按你定的比例重新分配到新的器皿里。</p>' +
          '<div data-list>' + cultureRows(s.ids, { showAlerts: true }) + '</div>' +
          '<div class="card flat tight mt10"><div class="flex between"><span>合计</span>' +
          '<span><b class="mono">' + U.fmtCells(p.totalCells) + '</b> 细胞 · <b class="mono">' + U.round(p.sourceArea, 1) + '</b> cm² 总面积</span></div></div>';
        if (p.errors.length) body += W.warnList(p.errors.map(function (e) { return { level: 'danger', text: e }; }));
      } else if (s.step === 2) {
        /* ── 比例 ── */
        body += '<div class="card flat tight mb14">' +
          '<div class="flex between center mb6"><b style="font-size:13px">' + W.ico('split', 15) + ' 传代比例</b>' +
          '<span class="mono" style="font-size:19px;font-weight:900">1 : ' + s.ratio + '</span></div>' +
          '<input type="range" min="2" max="50" step="1" value="' + s.ratio + '" data-f="ratio">' +
          '<div class="flex between small muted"><span>1:2（留得多）</span><span>1:10 常用</span><span>1:50（分得稀）</span></div>' +
          '<div class="small mt6" style="background:rgba(25,200,185,.1);border:2px solid rgba(25,200,185,.35);border-radius:12px;padding:6px 10px">' +
          '名义比例 <b>1:' + s.ratio + '</b> 表示细胞密度被稀释 ' + s.ratio + ' 倍，也就是需要再分裂 <b>log₂(' + s.ratio + ') = ' +
          U.round(Math.log2(s.ratio), 1) + '</b> 次才能长回来。<br>' +
          '当前去向总面积 <b>' + U.round(p.targetArea, 1) + ' cm²</b> ÷ 来源总面积 <b>' + U.round(p.sourceArea, 1) + ' cm²</b> = <b>有效稀释 1:' +
          U.round(p.dilution, 2) + '</b></div>' +
          '</div>';

        /* ── 去向：按比例 ── */
        body += '<div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('flask', 15) + ' 去向：按比例分到瓶 / 皿</div>' +
          '<div class="chips mb10">' + ['flask', 'dish', 'stack', 'spinner'].map(function (g) {
            var grp = CC.Data.VESSEL_GROUPS.filter(function (x) { return x.id === g; })[0];
            if (!grp) return '';
            return grp.ids.map(function (id) {
              var vt = CC.Data.vesselById(id);
              var active = s.targets.some(function (t) { return t.typeId === id; });
              return '<button class="chip' + (active ? ' on' : '') + '" data-addtype="' + id + '" type="button">' +
                W.art.vesselIcon(id, 16) + U.esc(vt.short) + '</button>';
            }).join('');
          }).join('') + '</div>';

        /* ── 去向：精确选孔 ── */
        body += '<div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('plate', 15) + ' 去向：分到多孔板的指定孔位</div>' +
          '<div class="chips mb10">' + ['plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96'].map(function (id) {
            var vt = CC.Data.vesselById(id);
            var active = s.targets.some(function (t) { return t.typeId === id && t.wells; });
            return '<button class="chip' + (active ? ' on' : '') + '" data-plate="' + id + '" type="button">' + U.esc(vt.short) + '（' + vt.wellCount + ' 孔）</button>';
          }).join('') + '</div>';

        var plateTarget = s.targets.filter(function (t) { return t.wells; })[0];
        if (plateTarget) {
          body += renderPlatePicker(plateTarget, p);
        } else {
          body += '<div class="small muted mb10">选一种多孔板，然后点选具体孔位 —— 未选中的孔留空，可以做对照。</div>';
        }

        /* ── 去向清单 ── */
        body += '<div class="hr"></div><div class="mb6" style="font-size:12.5px;font-weight:800">去向清单</div>';
        if (!s.targets.length) body += '<p class="small muted">还没有选任何去向。</p>';
        else {
          body += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>器皿</th><th class="num">数量</th>' +
            '<th class="num">每份细胞</th><th class="num">密度</th><th class="num">预计长满</th><th></th></tr></thead><tbody>';
          s.targets.forEach(function (t, i) {
            var vt = CC.Data.vesselById(t.typeId);
            var wells = t.wells && t.wells.length;
            var n = wells ? 1 : t.count;
            var areaEach = (wells || vt.wellCount) * vt.areaCm2;
            var cellsEach = p.density * areaEach;
            var dens = p.suspension ? p.density : p.density;
            body += '<tr><td><b>' + U.esc(vt.short) + '</b>' + (wells ? ' <span class="pill teal">' + wells + ' 孔</span>' : '') +
              '<div class="small muted">' + U.round(areaEach, 1) + ' cm²/份</div></td>' +
              '<td class="num">' + (wells ? '<button class="btn xs ghost" data-wellminus="' + i + '">−</button> <b>' + wells + '</b> <button class="btn xs ghost" data-wellplus="' + i + '">+</button>' : '<button class="btn xs ghost" data-minus="' + i + '">−</button> <b>' + n + '</b> <button class="btn xs ghost" data-plus="' + i + '">+</button>') + '</td>' +
              '<td class="num">' + U.fmtCells(cellsEach) + '</td>' +
              '<td class="num">' + U.fmtDensity(dens, p.suspension) + '</td>' +
              '<td class="num small">' + U.fmtDurShort(p.suspension ? A.estHoursToConfluence(dens, line, true) : A.estHoursToConfluence(dens, line, false)) + '</td>' +
              '<td><button class="btn xs ghost" data-del="' + i + '" type="button">移除</button></td></tr>';
          });
          body += '</tbody></table></div>';
        }

        /* ── 汇总 ── */
        body += '<div class="card flat tight mt10">' +
          '<div class="flex between small"><span>收获细胞</span><b class="mono">' + U.fmtCells(p.harvestedCells) + ' / ' + U.fmtCells(p.totalCells) + '</b></div>' +
          '<div class="flex between small"><span>去向总面积</span><b class="mono">' + U.round(p.targetArea, 1) + ' cm²（' + p.containers + ' 个器皿 / ' + p.wells + ' 份培养）</b></div>' +
          '<div class="flex between small"><span>有效稀释倍数</span><b class="mono" style="color:' + (Math.abs(p.dilution - 1) < 0.12 ? 'var(--red-d)' : 'inherit') + '">1 : ' + U.round(p.dilution, 2) + '</b></div>' +
          '<div class="flex between small"><span>铺板密度</span><b class="mono">' + U.fmtDensity(p.density, p.suspension) + '</b></div>' +
          '<div class="flex between small"><span>传代后</span><b class="mono">P' + p.nextPassage + ' · PDL +' + U.round(p.pdlAdded, 2) + ' → ' + U.round(p.pdlAfter, 1) + '</b></div>' +
          '</div>';
        body += W.warnList(p.warnings);
        if (p.errors.length) body += W.warnList(p.errors.map(function (e) { return { level: 'danger', text: e }; }));
      } else {
        /* ── 确认 ── */
        var rows = [
          ['细胞系', '<b>' + U.esc(line.name) + '</b> <span class="pill purple">P' + first.passage + ' → P' + p.nextPassage + '</span>'],
          ['来源', p.sources.map(function (x) { return U.esc(x.container ? x.container.label : '?'); }).join('、') + '（' + U.round(p.sourceArea, 1) + ' cm²）'],
          ['收获', U.fmtCells(p.harvestedCells) + ' 个细胞' + (s.harvestPct < 1 ? '（收获 ' + U.fmtPct(s.harvestPct) + '，其余留在原瓶）' : '（全部收获，原瓶将清空）')],
          ['去向', p.perTarget.map(function (t) {
            return U.esc(t.vesselType.short) + (t.wells ? ' ' + t.wells.length + ' 孔（' + t.wells.join('、') + '）' : ' × ' + t.count);
          }).join('　+　')],
          ['有效稀释', '1 : ' + U.round(p.dilution, 2) + '　（名义 1:' + s.ratio + '）'],
          ['铺板密度', U.fmtDensity(p.density, p.suspension)],
          ['培养基', U.round(p.mediumMl, 1) + ' mL ' + U.esc(CC.Registry.medium(s.mediumId).name) + '　' + W.mediumStockLine(s.mediumId)],
          ['预计长到 85%', U.fmtDur(A.estHoursToConfluence(p.density, line, p.suspension))],
          ['耗材成本', '$' + U.round(p.totalCost, 2)],
          ['PDL', U.round(p.pdlBefore, 1) + ' → ' + U.round(p.pdlAfter, 1) + '（+' + U.round(p.pdlAdded, 2) + '）']
        ];
        body += W.kv(rows);
        body += '<div class="field mt12"><label>用哪种培养基</label>' + W.mediumPickerRow(s.mediumId) + '</div>';
        body += '<div class="field"><label>操作备注</label><input class="input" data-f="notes" placeholder="例如：消化 3 分钟，细胞成单分散" value="' + U.esc(s.notes) + '"></div>';
        body += '<div class="field"><label>放置到</label>' + W.slotSelect(s.unitId, 1, 0).replace(/data-role="unit"/, 'data-f="unit"') + '</div>';
        if (p.warnings.length) body += '<div class="mt10">' + W.warnList(p.warnings) + '</div>';
        body += '<div class="card flat tight mt10 small" style="line-height:1.8">' +
          '<b>' + W.ico('info', 14) + ' 操作提示（' + U.esc(
            line.detachBy === 'scrape' ? '用细胞刮刀，不能用胰酶'
              : line.detachBy === 'none' ? '悬浮细胞，不需要消化' : 'Trypsin-EDTA 0.25%') + '）</b><br>' +
          (line.detachBy === 'none'
            ? '· ' + U.esc(line.name) + ' 是悬浮细胞，不用洗不用消化<br>' +
              '· 直接把培养液连同细胞一起吸到离心管，轻轻吹打散开团块（别过度吹打，会伤细胞）<br>' +
              '· 取一部分按比例加入预温的新鲜培养基，稀释到 ' + U.fmtDensity(p.density, true) + '<br>' +
              '· 悬浮细胞看不出汇合度，必须靠<b>计数</b>判断密度'
            : line.detachBy === 'scrape'
              ? '· 这类细胞贴得很松，用细胞刮刀刮下来，胰酶会伤它们<br>' +
                '· 先吸弃旧培养基，加少量新鲜培养基覆盖，刮刀沿一个方向刮<br>' +
                '· 吹打均匀后按比例分装到新器皿'
              : '· 吸弃旧培养基，用无 Ca²⁺/Mg²⁺ 的 PBS 洗一遍（' + U.round(p.sourceArea * 0.15, 1) + ' mL）<br>' +
                '· 加 Trypsin-EDTA 0.25%，每 25 cm² 用 1 mL → 共约 ' + U.round(p.sourceArea / 25, 1) + ' mL<br>' +
                '· 37°C 消化 1–5 分钟，每 30–60 秒看一眼，细胞变圆开始脱落就停<br>' +
                '· 加 2–3 倍体积含血清培养基中和，轻轻吹打 5–10 次') +
          (line.quirk ? '<br>· <b>' + U.esc(line.name) + '：</b>' + U.esc(line.quirk) : '') +
          '</div>';
      }
      return body;
    }

    function renderPlatePicker(t, p) {
      var vt = CC.Data.vesselById(t.typeId);
      var wells = {};
      var sel = t.wells || [];
      sel.forEach(function (w) {
        wells[w] = { color: line.color, confluence: U.clamp(p.density / (line.rhoMax || 1e5), 0.02, 1), mediumColor: '#e8734a', selected: true, label: w };
      });
      var map = W.art.plateMap({ format: t.typeId, width: 340, wells: wells, showLabels: true, cellMorphology: line.morphology, seed: 7 });
      var perWell = p.density * vt.areaCm2;
      var outer = sel.filter(function (w) { return A.isOuterWell(t.typeId, w); }).length;
      var hasInner = hasInnerWells(t.typeId);
      return '<div class="plate-wrap card flat tight mb10">' +
        '<div class="plate-svg" data-plate-svg>' + map + '</div>' +
        '<div class="plate-legend f1" style="min-width:190px">' +
        '<div style="font-size:12.5px;font-weight:800">' + U.esc(vt.name) + '</div>' +
        '<div class="small muted">每孔 ' + U.round(vt.areaCm2, 1) + ' cm² · 加 ' + vt.volumePerWellMl + ' mL 培养基</div>' +
        '<div class="flex center gap6 mt4"><i class="lg-dot" style="background:' + line.color + '"></i>已选 ' + sel.length + ' / ' + vt.wellCount + ' 孔</div>' +
        '<div class="small">每孔将获得 <b class="mono">' + U.fmtCells(perWell) + '</b> 细胞<br>密度 <b class="mono">' + U.fmtDensity(p.density, p.suspension) + '</b></div>' +
        (outer ? '<div class="small" style="color:#b06d21;font-weight:700">其中 ' + outer + ' 个在最外圈（边缘效应）</div>' : '') +
        '<div class="well-tools">' +
        '<button class="btn xs ghost" data-wellall type="button">全选</button>' +
        '<button class="btn xs ghost" data-wellnone type="button">清空</button>' +
        (hasInner ? '<button class="btn xs ghost" data-wellinner type="button">只选内圈</button>' : '') +
        '<button class="btn xs ghost" data-wellrow type="button">整行</button>' +
        '</div>' +
        '<div class="small muted">点孔位即可选中/取消。</div>' +
        '</div></div>';
    }

    var api = W.modal({
      title: '传代 · ' + line.name, ico: 'passage', wide: true, body: render(), footer: footer(),
      onMount: function (a) { bind(a); }
    });
    function footer() {
      var f = '';
      if (s.step > 1) f += '<button class="btn ghost" data-nav="back" type="button">上一步</button>';
      if (s.step < 3) f += '<button class="btn" data-nav="next" type="button">下一步</button>';
      else f += '<button class="btn green" data-nav="go" type="button">' + W.ico('passage', 16) + '执行传代</button>';
      f += '<button class="btn ghost" data-close="1" type="button">取消</button>';
      return f;
    }
    function refresh() { recalcFromRatio(); api.setBody(render()); api.setFooter(footer()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'click', '[data-nav]', function (e, t) {
        var n = t.getAttribute('data-nav');
        if (n === 'back') { s.step--; refresh(); return; }
        if (n === 'next') {
          var p = plan();
          if (s.step === 1) {
            if (!s.ids.length) { W.toast('至少选一个来源', 'warn'); return; }
            if (p.errors.length) { W.toast(p.errors[0], 'bad'); return; }
          }
          if (s.step === 2) {
            if (p.errors.length) { W.toast(p.errors[0], 'bad'); return; }
            if (!p.targetArea) { W.toast('先选去向', 'warn'); return; }
          }
          s.step++; refresh(); return;
        }
        if (n === 'go') {
          var p2 = plan();
          if (!p2.ok) { W.toast(p2.errors[0] || '方案不完整', 'bad'); return; }
          var r = A.passage(p2, { mediumId: s.mediumId, ratio: s.ratio, harvestPct: s.harvestPct, notes: s.notes, unitId: s.unitId });
          a.close();
          if (!r.ok) { W.toast(r.error, 'bad'); return; }
          W.toast('传代完成！' + line.name + ' P' + p2.nextPassage + '，' + r.cultures.length + ' 份新培养', 'good');
          if (r.mediumShortfall > 0) W.toast('培养基库存不足，缺 ' + r.mediumShortfall + ' mL', 'warn');
          CC.Shell.go('incubator', { unit: s.unitId });
        }
      });
      U.on(a.el, 'change', '[data-pick]', function (e, t) {
        var id = t.getAttribute('data-pick');
        var i = s.ids.indexOf(id);
        if (t.checked && i < 0) s.ids.push(id);
        else if (!t.checked && i >= 0) s.ids.splice(i, 1);
        srcArea = U.sum(s.ids.map(function (x) { return M.vesselTypeOf(S.state, M.culture(S.state, x)).areaCm2; }), function (x) { return x; });
        refresh();
      });
      U.on(a.el, 'input', '[data-f="ratio"]', function (e, t) {
        s.ratio = Number(t.value);
        var lab = U.$('[data-ratio-label]', a.el);
        refresh();
      });
      U.on(a.el, 'click', '[data-addtype]', function (e, t) {
        var id = t.getAttribute('data-addtype');
        var i = -1;
        s.targets.forEach(function (x, k) { if (x.typeId === id && !x.wells) i = k; });
        if (i >= 0) s.targets.splice(i, 1);
        else s.targets.push({ typeId: id, count: 1 });
        refresh();
      });
      U.on(a.el, 'click', '[data-plate]', function (e, t) {
        var id = t.getAttribute('data-plate');
        s.targets = s.targets.filter(function (x) { return !x.wells; });
        s.targets.push({ typeId: id, wells: [] });
        s.plateFormat = id;
        refresh();
      });
      U.on(a.el, 'click', '[data-plus]', function (e, t) {
        var i = Number(t.getAttribute('data-plus'));
        s.targets[i].count = Math.min(99, s.targets[i].count + 1);
        syncRatioFromTargets(); refresh();
      });
      U.on(a.el, 'click', '[data-minus]', function (e, t) {
        var i = Number(t.getAttribute('data-minus'));
        s.targets[i].count = Math.max(1, s.targets[i].count - 1);
        syncRatioFromTargets(); refresh();
      });
      U.on(a.el, 'click', '[data-del]', function (e, t) {
        s.targets.splice(Number(t.getAttribute('data-del')), 1); refresh();
      });
      U.on(a.el, 'click', '[data-wellplus], [data-wellminus]', function (e, t) {
        var i = Number(t.getAttribute('data-wellplus') || t.getAttribute('data-wellminus'));
        var tgt = s.targets[i];
        if (!tgt) return;
        var vt = CC.Data.vesselById(tgt.typeId);
        var all = vt.wellIds || [];
        if (t.getAttribute('data-wellplus')) {
          for (var k = 0; k < all.length; k++) if ((tgt.wells || []).indexOf(all[k]) < 0) { tgt.wells.push(all[k]); break; }
        } else if ((tgt.wells || []).length > 0) tgt.wells.pop();
        refresh();
      });
      /* 孔位点击 */
      U.on(a.el, 'click', '[data-well]', function (e, t) {
        e.stopPropagation();
        var tgt = s.targets.filter(function (x) { return x.wells; })[0];
        if (!tgt) return;
        var w = t.getAttribute('data-well');
        var i = tgt.wells.indexOf(w);
        if (i >= 0) tgt.wells.splice(i, 1); else tgt.wells.push(w);
        tgt.wells.sort(wellSort);
        refresh();
      });
      var plateTgt = s.targets.filter(function (x) { return x.wells; })[0];
      var vt = plateTgt ? CC.Data.vesselById(plateTgt.typeId) : null;
      U.on(a.el, 'click', '[data-wellall]', function () { if (plateTgt) { plateTgt.wells = (vt.wellIds || []).slice(); refresh(); } });
      U.on(a.el, 'click', '[data-wellnone]', function () { if (plateTgt) { plateTgt.wells = []; refresh(); } });
      U.on(a.el, 'click', '[data-wellinner]', function () {
        if (plateTgt) { plateTgt.wells = (vt.wellIds || []).filter(function (w) { return !A.isOuterWell(plateTgt.typeId, w); }); refresh(); }
      });
      U.on(a.el, 'click', '[data-wellrow]', function () {
        if (plateTgt) {
          var L = 'ABCDEFGHIJKLMNOP';
          var row = plateTgt.wells.length ? String(plateTgt.wells[0])[0] : 'A';
          plateTgt.wells = (vt.wellIds || []).filter(function (w) { return String(w)[0] === row; });
          refresh();
        }
      });
      U.on(a.el, 'change', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        if (k === 'notes') { s.notes = t.value; return; }
        if (k === 'unit') { s.unitId = t.value; return; }
        s[k] = t.type === 'number' ? Number(t.value) : t.value;
        refresh();
      });
      U.on(a.el, 'click', '[data-newformula]', function () { WZ.mediumForm(); });
      U.on(a.el, 'click', '[data-reagents]', function () { WZ.reagentBrowser(function (mid) { if (mid) s.mediumId = mid; refresh(); }); });
    }
    function syncRatioFromTargets() {
      var p = plan();
      if (p.dilution > 0) s.ratio = U.clamp(Math.round(p.dilution), 2, 50);
    }
    function wellSort(a, b) {
      var L = 'ABCDEFGHIJKLMNOP';
      if (a[0] !== b[0]) return L.indexOf(a[0]) - L.indexOf(b[0]);
      return parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10);
    }
  };

  /* ═══════════════════════════════════════════════════════════
     换液
     ═══════════════════════════════════════════════════════════ */
  WZ.feedPicker = function () {
    var selected = [];
    var api = W.modal({
      title: '换液 · 选择培养物', ico: 'media', wide: true,
      body: '<p class="small muted mb10">换液会清掉代谢废物、补充营养，pH 也会回到正常。</p><div>' + cultureRows(selected) + '</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">下一步</button>',
      onMount: function (a) {
        bindPickers(a.el, selected);
        U.on(a.el, 'click', '[data-go]', function () {
          if (!selected.length) { W.toast('先选几个培养物', 'warn'); return; }
          a.close(); WZ.feed(selected.slice());
        });
      }
    });
  };

  WZ.feed = function (cultureIds) {
    var st = S.state, now = SIM.now();
    var ids = Array.isArray(cultureIds) ? cultureIds.slice() : [cultureIds];
    var first = M.culture(st, ids[0]);
    if (!first) return;
    var line = M.line(st, first.lineId);
    var totalVol = U.sum(ids.map(function (id) { return M.culture(st, id).volumeMl; }), function (x) { return x; });
    var body = '<div class="card flat tight mb10"><div class="flex between"><span>共 ' + ids.length + ' 份培养</span>' +
      '<span>需要 <b class="mono">' + U.round(totalVol, 1) + '</b> mL 培养基</span></div></div>' +
      '<div class="field"><label>培养基</label>' + W.mediumPickerRow(line.mediumId).replace('data-role="medium"', 'data-role="medium" data-f="medium"') + '</div>' +
      '<div class="field"><label>每份体积 (mL)</label><input class="input" type="number" step="0.5" value="' + U.round(totalVol / ids.length, 1) + '" data-f="vol"></div>' +
      '<div class="card flat tight small" style="line-height:1.8">' +
      '<b>' + W.ico('info', 14) + ' 换液提示</b><br>' +
      '· 吸弃旧培养基，沿壁加入预温的新鲜培养基，别冲到细胞层<br>' +
      '· 维持培养一般每周换 2–3 次；' + U.esc(line.name) + ' 建议每周 ' + line.mediumChangePerWeek + ' 次<br>' +
      '· 换液时顺手看一眼培养基颜色：橙红正常，发黄说明长过头或污染</div>';
    W.modal({
      title: '换液 · ' + line.name, ico: 'media', body: body,
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn green" data-go type="button">确认换液</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-newformula]', function () { WZ.mediumForm(); });
        U.on(a.el, 'click', '[data-reagents]', function () { WZ.reagentBrowser(function (mid2) {
          var sel = U.$('[data-f="medium"]', a.el); if (sel && mid2) sel.value = mid2;
        }); });
        U.on(a.el, 'click', '[data-go]', function () {
          var mid = U.$('[data-f="medium"]', a.el).value;
          var vol = Number(U.$('[data-f="vol"]', a.el).value) || null;
          var r = A.feed(ids, { mediumId: mid, volumeMl: vol });
          a.close();
          W.toast('换液完成：' + r.count + ' 份培养，用了 ' + r.volumeMl + ' mL', 'good');
          if (r.mediumShortfall > 0) W.toast('培养基库存不足，缺 ' + r.mediumShortfall + ' mL', 'warn');
        });
      }
    });
  };

  /* ═══════════════════════════════════════════════════════════
     计数
     ═══════════════════════════════════════════════════════════ */
  WZ.countPicker = function () {
    var selected = [];
    var api = W.modal({
      title: '细胞计数 · 选择培养物', ico: 'count', wide: true,
      body: '<p class="small muted mb10">选一份培养物来计数。</p><div>' + cultureRows(selected) + '</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">下一步</button>',
      onMount: function (a) {
        bindPickers(a.el, selected);
        U.on(a.el, 'click', '[data-go]', function () {
          if (!selected.length) { W.toast('先选一份', 'warn'); return; }
          a.close(); WZ.count(selected[0]);
        });
      }
    });
  };

  WZ.count = function (cultureId) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c) return;
    var m = SIM.metrics(c, now);
    var s = { squares: 4, total: 0, dilution: 2, viable: 0, dead: 0, mode: 'hemo' };

    function conc() {
      return (s.total / Math.max(1, s.squares)) * 1e4 * s.dilution;
    }
    function render() {
      var cc = conc();
      var viab = (s.viable + s.dead) > 0 ? s.viable / (s.viable + s.dead) * 100 : null;
      var total = cc * c.volumeMl;
      var body = '<div class="card flat tight mb10 flex center gap10">' +
        '<span style="width:48px;flex:0 0 48px">' + W.art.face({ morphology: m.line.morphology, color: m.line.color, accent: m.line.accent, mood: m.mood, size: 48, accessory: m.line.accessory, seed: c.seed }) + '</span>' +
        '<div class="f1"><b>' + U.esc(m.container ? m.container.label : '?') + '</b> <span class="pill purple">P' + c.passage + '</span>' +
        '<div class="small muted">系统推算 ' + U.fmtCells(c.cells) + ' 细胞 · ' + U.fmtPct(m.confluence) + ' 汇合 · 体积 ' + U.round(c.volumeMl, 1) + ' mL</div></div></div>';

      body += '<div class="chips mb12">' +
        '<button class="chip' + (s.mode === 'hemo' ? ' on' : '') + '" data-mode="hemo" type="button">血球计数板</button>' +
        '<button class="chip' + (s.mode === 'direct' ? ' on' : '') + '" data-mode="direct" type="button">直接输入浓度</button>' +
        '</div>';

      if (s.mode === 'hemo') {
        body += '<div class="row">' +
          '<div class="field"><label>计了几个大方格</label><input class="input" type="number" min="1" max="25" value="' + s.squares + '" data-n="squares"></div>' +
          '<div class="field"><label>数到的细胞总数</label><input class="input" type="number" min="0" value="' + s.total + '" data-n="total"></div>' +
          '<div class="field"><label>稀释倍数</label><input class="input" type="number" step="0.5" min="1" value="' + s.dilution + '" data-n="dilution"></div>' +
          '</div>' +
          '<div class="row">' +
          '<div class="field"><label>活细胞数（台盼蓝不着色）</label><input class="input" type="number" min="0" value="' + s.viable + '" data-n="viable"></div>' +
          '<div class="field"><label>死细胞数（染蓝）</label><input class="input" type="number" min="0" value="' + s.dead + '" data-n="dead"></div>' +
          '</div>' +
          '<div class="card flat tight small" style="line-height:1.8">' +
          '细胞/mL = (总数 ÷ 大方格数) × 10⁴ × 稀释倍数<br>' +
          '＝ (' + s.total + ' ÷ ' + s.squares + ') × 10⁴ × ' + s.dilution + ' ＝ <b class="mono">' + U.fmtSci(cc, 2) + ' cells/mL</b><br>' +
          '改良 Neubauer 计数板每个大方格 = 1 mm × 1 mm × 0.1 mm = 1×10⁻⁴ mL。数 4 个角格，总数应在 100–200 之间才准确。</div>';
      } else {
        body += '<div class="field"><label>测得浓度 (cells/mL)</label><input class="input" type="number" step="1000" value="' + Math.round(cc) + '" data-n="direct"></div>';
      }

      body += '<div class="card flat tight mt10">' +
        '<div class="flex between small"><span>实测浓度</span><b class="mono">' + U.fmtSci(cc, 2) + ' /mL</b></div>' +
        '<div class="flex between small"><span>按 ' + U.round(c.volumeMl, 1) + ' mL 计算总细胞</span><b class="mono">' + U.fmtCells(total) + '</b></div>' +
        (viab != null ? '<div class="flex between small"><span>活力</span><b class="mono">' + U.round(viab, 1) + '%</b>' +
          (viab < 70 ? ' <span class="pill red">偏低</span>' : viab < 85 ? ' <span class="pill yellow">一般</span>' : ' <span class="pill green">良好</span>') + '</div>' : '') +
        '<div class="flex between small"><span>与系统推算的比值</span><b class="mono">' + (c.cells > 0 ? U.round(total / c.cells, 2) : '—') + '×</b></div>' +
        '</div>';
      if (viab != null && viab < 50) body += W.warnList([{ level: 'danger', text: '活力低于 50%，按常规应当丢弃这一份培养' }]);
      return body;
    }
    var api = W.modal({
      title: '细胞计数', ico: 'count', body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn purple" data-go type="button">记录计数结果</button>',
      onMount: function (a) {
        bind(a);
      }
    });
    function refresh() { api.setBody(render()); bind(api); }
    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'click', '[data-mode]', function (e, t) { s.mode = t.getAttribute('data-mode'); refresh(); });
      U.on(a.el, 'input', '[data-n]', function (e, t) {
        var k = t.getAttribute('data-n');
        if (k === 'direct') { s.total = Number(t.value) / 1e4 * s.squares / s.dilution; }
        else s[k] = Number(t.value);
        refresh();
      });
      U.on(a.el, 'click', '[data-go]', function () {
        var cc = conc();
        var viab = (s.viable + s.dead) > 0 ? s.viable / (s.viable + s.dead) * 100 : null;
        var r = A.count(cultureId, { cellsPerMl: cc, volumeMl: c.volumeMl, viability: viab, source: s.mode });
        a.close();
        W.toast('已记录：' + U.fmtCells(r.cells) + ' 细胞' + (viab != null ? '，活力 ' + U.round(viab) + '%' : ''), 'good');
      });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     冻存
     ═══════════════════════════════════════════════════════════ */
  WZ.freezePicker = function () {
    var selected = [];
    var api = W.modal({
      title: '冻存 · 选择培养物', ico: 'freeze', wide: true,
      body: '<p class="small muted mb10">把多余的细胞存进液氮罐，以备将来。</p><div>' + cultureRows(selected) + '</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">下一步</button>',
      onMount: function (a) {
        bindPickers(a.el, selected);
        U.on(a.el, 'click', '[data-go]', function () {
          if (!selected.length) { W.toast('先选一份', 'warn'); return; }
          a.close(); WZ.freeze(selected);
        });
      }
    });
  };

  WZ.freeze = function (cultureIds) {
    var st = S.state, now = SIM.now();
    var ids = Array.isArray(cultureIds) ? cultureIds.slice() : [cultureIds];
    var first = M.culture(st, ids[0]);
    if (!first) return;
    var line = M.line(st, first.lineId);
    var totalCells = U.sum(ids.map(function (id) { return M.culture(st, id).cells; }), function (x) { return x; });
    var s = { perVial: line.cryoDensity || 2e6, volumeMl: 1, cryo: '10% DMSO + 90% FBS' };
    function render() {
      var n = Math.floor(totalCells / s.perVial);
      var body = '<div class="card flat tight mb10"><div class="flex between"><span>可收获细胞</span>' +
        '<b class="mono">' + U.fmtCells(totalCells) + '</b></div>' +
        '<div class="flex between small"><span>该系建议冻存浓度</span><b class="mono">' + U.fmtSci(line.cryoDensity || 2e6, 1) + ' /mL</b></div></div>' +
        '<div class="row">' +
        '<div class="field"><label>每管细胞数</label><input class="input" type="number" step="100000" value="' + s.perVial + '" data-f="perVial"></div>' +
        '<div class="field"><label>每管体积 (mL)</label><input class="input" type="number" step="0.1" value="' + s.volumeMl + '" data-f="volumeMl"></div>' +
        '</div>' +
        '<div class="field"><label>冷冻保护剂</label><select class="input" data-f="cryo">' +
        ['10% DMSO + 90% FBS', '5% DMSO + 完全培养基（ATCC 法）', '无血清冻存液（CryoStor CS10）']
          .map(function (x) { return '<option' + (x === s.cryo ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
        '<div class="card flat tight"><div class="flex between"><span>将冻存</span><b class="mono">' + Math.max(1, n) + ' 管</b></div>' +
        '<div class="flex between small"><span>剩余在原器皿</span><b class="mono">' + U.fmtCells(Math.max(0, totalCells - Math.max(1, n) * s.perVial)) + '</b></div>' +
        (n < 1 ? '<div class="small" style="color:var(--red-d);font-weight:700;margin-top:4px">细胞不够一管，仍会冻 1 管，但数量偏少</div>' : '') + '</div>' +
        '<div class="card flat tight mt10 small" style="line-height:1.8">' +
        '<b>' + W.ico('info', 14) + ' 冻存要点</b><br>' +
        '· 取对数生长期、活力 &gt;90% 的细胞，离心 200–300 ×g 5 min<br>' +
        '· 用冷的冻存液重悬，DMSO 要<b>逐滴</b>加并放在冰上（室温下 DMSO 有毒）<br>' +
        '· 每管 1 mL 分装，标记细胞系、代次、日期、数量<br>' +
        '· <b>−1 °C/min</b> 降到 −80°C（用 Mr. Frosty 异丙醇盒），过夜后转液氮<br>' +
        '· 长期保存必须是液氮气相 −150 ~ −190°C，<b>不要放在 −80°C</b></div>' +
        '<div class="small muted mt8">冻存过程会有约 10% 损失，系统已自动计入冻存管的活力和数量。</div>';
      return body;
    }
    var api = W.modal({
      title: '冻存 · ' + line.name, ico: 'freeze', body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">' + W.ico('snowflake', 16) + '确认冻存</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }
    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'input', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        s[k] = k === 'cryo' ? t.value : Number(t.value) || s[k];
        refresh();
      });
      U.on(a.el, 'change', '[data-f="cryo"]', function (e, t) { s.cryo = t.value; });
      U.on(a.el, 'click', '[data-go]', function () {
        var r = A.freeze(ids, { cellsPerVial: s.perVial, volumeMl: s.volumeMl, cryo: s.cryo });
        a.close();
        if (!r.ok) { W.toast('冻存失败', 'bad'); return; }
        W.toast('冻存了 ' + r.vials.length + ' 管，已放进液氮罐', 'good');
        r.warnings.forEach(function (w) { W.toast(w, 'warn', 5000); });
      });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     丢弃 / 观察 / 支原体 / 移动
     ═══════════════════════════════════════════════════════════ */
  WZ.discard = function (ids) {
    ids = Array.isArray(ids) ? ids : [ids];
    var reasons = ['污染，必须丢弃', '细胞老化/不再需要', '实验结束', '形态异常', '误操作', '其它'];
    W.modal({
      title: '丢弃培养物', ico: 'trash', narrow: true,
      body: '<p class="small mb10">丢弃会把这份培养标记为结束（记录仍会保留在日志和统计里）。</p>' +
        '<div class="field"><label>原因</label><select class="input" data-r>' +
        reasons.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>补充说明</label><input class="input" data-n placeholder="可选"></div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn red" data-go type="button">确认丢弃</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-go]', function () {
          var r = U.$('[data-r]', a.el).value;
          var n = U.$('[data-n]', a.el).value;
          var res = A.discard(ids, r + (n ? '：' + n : ''));
          a.close();
          W.toast('已丢弃 ' + res.count + ' 份培养', 'info');
        });
      }
    });
  };

  WZ.observe = function (cultureId) {
    var st = S.state;
    var c = M.culture(st, cultureId);
    if (!c) return;
    var m = SIM.metrics(c);
    W.modal({
      title: '观察记录', ico: 'magnifier',
      body: '<div class="card flat tight mb10"><b>' + U.esc(m.container ? m.container.label : '?') + '</b> · ' +
        U.esc(m.line.name) + ' P' + c.passage + ' · ' + U.esc(m.condition.label) + '</div>' +
        '<div class="field"><label>你看到了什么</label>' +
        '<textarea class="input" data-n placeholder="例如：细胞贴壁良好，形态舒展，无碎片；或 汇合度约 70%，边缘有少量漂浮细胞">' + U.esc(c.notes || '') + '</textarea></div>' +
        '<div class="small muted">观察记录会写进日志，将来排查问题时有据可查。</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn yellow" data-go type="button">保存观察</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-go]', function () {
          A.observe(cultureId, U.$('[data-n]', a.el).value);
          a.close(); W.toast('观察已记录', 'good');
        });
      }
    });
  };

  WZ.mycoPicker = function () {
    var selected = [];
    var api = W.modal({
      title: '支原体检测 · 选择样本', ico: 'bug', wide: true,
      body: '<p class="small muted mb10">支原体肉眼看不见，不会让培养基变浑浊，必须定期检测。建议每 4–12 周一次，新进细胞必检、冻存前必检。</p>' +
        '<div class="btn-row mb10"><button class="btn xs ghost" data-all type="button">全选所有培养物</button></div>' +
        '<div>' + cultureRows(selected) + '</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">下一步</button>',
      onMount: function (a) {
        bindPickers(a.el, selected);
        U.on(a.el, 'click', '[data-all]', function () {
          selected.length = 0;
          M.aliveCultures(S.state).forEach(function (c) { selected.push(c.id); });
          a.close(); WZ.mycoplasma(selected);
        });
        U.on(a.el, 'click', '[data-go]', function () {
          if (!selected.length) { W.toast('先选样本', 'warn'); return; }
          a.close(); WZ.mycoplasma(selected);
        });
      }
    });
  };

  WZ.mycoplasma = function (ids) {
    ids = Array.isArray(ids) ? ids : [ids];
    W.modal({
      title: '支原体检测结果', ico: 'bug',
      body: '<p class="small mb10">记录检测结果。阳性的话，这一系的所有培养物都会被标记，统计里也会记一次事故。</p>' +
        '<div class="field"><label>方法</label><select class="input" data-m>' +
        ['PCR (16S rRNA)', '荧光素酶法 (MycoAlert)', 'DNA 染色 (Hoechst/DAPI)', '培养法（2–4 周）'].map(function (x) { return '<option>' + x + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="flex gap8"><button class="btn green f1" data-r="negative" type="button">阴性 ✓</button>' +
        '<button class="btn red f1" data-r="positive" type="button">阳性 ⚠</button></div>' +
        '<div class="small muted mt10">检测结果会更新这几份培养物的检测日期。阳性时建议：立即隔离、停止使用该系、丢弃或用药处理并连续 3 次阴性才算清除。</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-r]', function (e, t) {
          var r = t.getAttribute('data-r');
          var method = U.$('[data-m]', a.el).value;
          var res = A.mycoplasmaTest(ids, r, method);
          a.close();
          if (r === 'positive') W.toast('已记录阳性结果 —— 建议整系隔离处理', 'bad', 6000);
          else W.toast('检测阴性，' + res.count + ' 个样本已更新', 'good');
        });
      }
    });
  };

  WZ.moveContainer = function (containerId) {
    var st = S.state;
    var ct = M.container(st, containerId);
    if (!ct) return;
    var s = { unit: ct.unitId, shelf: ct.shelf, slot: ct.slot };
    function render() {
      var u = M.unitById(s.unit);
      var occ = M.slotOccupied(st, s.unit, s.shelf, s.slot, containerId);
      return '<p class="small muted mb10">把「' + U.esc(ct.label) + '」移到别的位置。</p>' +
        '<div class="field"><label>培养箱 / 位置</label>' +
        '<div class="row">' +
        '<select class="input f1" data-s="unit">' + M.UNITS.map(function (x) {
          return '<option value="' + x.id + '"' + (x.id === s.unit ? ' selected' : '') + '>' + U.esc(x.name) + '</option>';
        }).join('') + '</select>' +
        '<select class="input" data-s="shelf" style="max-width:120px">' + (function () {
          var o = ''; for (var i = 1; i <= u.shelves; i++) o += '<option value="' + i + '"' + (i === s.shelf ? ' selected' : '') + '>第 ' + i + ' 层</option>'; return o;
        })() + '</select>' +
        '<select class="input" data-s="slot" style="max-width:120px">' + (function () {
          var o = ''; for (var i = 0; i < u.slots; i++) o += '<option value="' + i + '"' + (i === s.slot ? ' selected' : '') + '>第 ' + (i + 1) + ' 位</option>'; return o;
        })() + '</select>' +
        '</div></div>' +
        (occ ? '<div class="small" style="color:var(--red-d);font-weight:700">这个位置已经被「' + U.esc(occ.label) + '」占了</div>' : '') +
        (s.unit === 'bench' ? '<div class="small" style="color:#b06d21;font-weight:700;margin-top:6px">工作台不在培养箱里，细胞不会生长，长时间放置会掉活力。</div>' : '');
    }
    var api = W.modal({
      title: '移动器皿', ico: 'grid', body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button><button class="btn" data-go type="button">确认移动</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }
    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'change', '[data-s]', function (e, t) {
        var k = t.getAttribute('data-s');
        s[k] = k === 'unit' ? t.value : Number(t.value);
        refresh();
      });
      U.on(a.el, 'click', '[data-go]', function () {
        var r = A.moveContainer(containerId, s.unit, s.shelf, s.slot);
        if (!r.ok) { W.toast(r.error, 'bad'); return; }
        a.close(); W.toast('已移动', 'good');
      });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     配培养基
     ═══════════════════════════════════════════════════════════ */
  /* ═══════════════════════════════════════════════════════════
     培养基配方编辑器 —— 自己写配方（基础培养基 + 血清 + 添加剂）
     ═══════════════════════════════════════════════════════════ */
  WZ.mediumForm = function (existingId) {
    var R = CC.Registry;
    var ex = existingId ? R.findCustom(existingId) : null;
    var s = {
      name: ex ? ex.name : '',
      basalMediumId: ex ? ex.basalMediumId : 'dmem-hg',
      serumType: ex ? ex.serumType : 'FBS',
      serumPct: ex ? ex.serumPct : 10,
      supplements: ex ? U.clone(ex.supplements || []) : [
        { supplementId: 'pen-strep', name: '青链霉素 P/S', conc: '100 U/mL + 100 µg/mL' },
        { supplementId: 'glutamine', name: 'L-谷氨酰胺', conc: '2 mM' }
      ],
      note: ex ? ex.note : ''
    };

    function preview() {
      var basal = R.basalInfo(s.basalMediumId) || {};
      var serum = R.serumInfo(s.serumType);
      var parts = [(basal.short || basal.name || '?')];
      if (s.serumPct > 0) parts.push(s.serumPct + '% ' + serum.short);
      s.supplements.forEach(function (x) { parts.push(x.name); });
      return parts.join(' + ');
    }

    function render() {
      var basal = R.basalInfo(s.basalMediumId) || {};
      var serum = R.serumInfo(s.serumType);
      var opts = R.basalOptions();
      var body = '';

      body += '<div class="field"><label>配方名称</label>' +
        '<input class="input" data-f="name" placeholder="例如：HeLa 完全培养基 / 星形胶质细胞培养基" value="' + U.esc(s.name) + '"></div>';

      body += '<div class="field"><label>基础培养基</label><select class="input" data-f="basal">' +
        opts.map(function (o) {
          return '<option value="' + U.esc(o.id) + '"' + (o.id === s.basalMediumId ? ' selected' : '') + '>' + U.esc(o.label) + '</option>';
        }).join('') + '</select>' +
        '<div class="hint">' + U.esc(basal.glucose || '') + ' · 需要 ' + (basal.co2Pct == null ? 5 : basal.co2Pct) + '% CO₂' +
        (basal.note ? ' · ' + U.esc(basal.note) : '') + '</div></div>';

      body += '<div class="field"><label>血清</label><div class="chips mb6">' +
        R.SERUMS.map(function (x) {
          return '<button class="chip' + (s.serumType === x.id ? ' on' : '') + '" data-serum="' + x.id + '" type="button">' + U.esc(x.short) + '</button>';
        }).join('') + '</div>' +
        '<div class="flex gap8 center">' +
        '<input type="range" min="0" max="30" step="0.5" value="' + s.serumPct + '" data-f="serumPct" style="flex:1">' +
        '<b class="mono" style="min-width:56px;text-align:right">' + s.serumPct + '%</b></div>' +
        '<div class="hint">' + U.esc(serum.note) + '</div></div>';

      body += '<div class="field"><label>添加剂</label><div class="chips">' +
        CC.Data.SUPPLEMENT_LIST.map(function (id) {
          var sp = CC.Data.SUPPLEMENT_BY_ID(id);
          var on = s.supplements.some(function (x) { return x.supplementId === id; });
          return '<button class="chip' + (on ? ' on' : '') + '" data-supp="' + id + '" type="button" title="' + U.esc(sp.conc) + '">' +
            U.esc(sp.short || sp.name) + (on ? ' ✓' : '') + '</button>';
        }).join('') + '</div>' +
        '<div class="small muted mt4">点一下加入 / 取消；浓度按标准配方自动填。也可以自己加一条：</div>' +
        '<div class="flex gap6 mt4"><input class="input" data-cname placeholder="添加剂名称" style="flex:1">' +
        '<input class="input" data-cconc placeholder="浓度" style="max-width:130px">' +
        '<button class="btn sm ghost" data-addsupp type="button">加入</button></div>';

      var custom = s.supplements.filter(function (x) { return !x.supplementId; });
      if (custom.length) {
        body += '<div class="col gap4 mt6">' + s.supplements.map(function (x, i) {
          if (x.supplementId) return '';
          return '<div class="flex center gap6 small"><span class="f1">' + U.esc(x.name) + ' · ' + U.esc(x.conc) + '</span>' +
            '<button class="btn xs ghost" data-delsupp="' + i + '" type="button">移除</button></div>';
        }).join('') + '</div>';
      }
      body += '</div>';

      body += '<div class="field"><label>备注</label><textarea class="input" data-f="note" placeholder="例如：本实验室自制，4°C 存放 3 周内用完">' + U.esc(s.note) + '</textarea></div>';

      var cost = R.formulaCost({ basalMediumId: s.basalMediumId, serumType: s.serumType, serumPct: s.serumPct, supplements: s.supplements });
      body += '<div class="card flat tight">' +
        '<div style="font-size:13px;font-weight:800">' + U.esc(s.name || '（未命名）') + '</div>' +
        '<div class="small" style="margin-top:3px">' + U.esc(preview()) + '</div>' +
        '<div class="hr" style="margin:9px 0"></div>' +
        '<div class="flex between small"><span>估算成本</span><b class="mono">$' + U.round(cost, 4) + ' / mL</b></div>' +
        '<div class="flex between small"><span>配 500 mL</span><b class="mono">$' + U.round(cost * 500, 2) + '</b></div>' +
        '</div>';

      body += '<div class="card flat tight small mt10" style="line-height:1.8">' +
        '<b>' + W.ico('info', 14) + ' 配制与保存</b><br>' +
        '· 完全培养基 4°C 避光保存，建议 2–4 周内用完<br>' +
        '· L-谷氨酰胺在 37°C 下会自发降解，2–3 天损失 10–20%；用 GlutaMAX 可以避免<br>' +
        '· 血清提前 37°C 水浴化开、轻轻混匀，避免反复冻融<br>' +
        '· 加血清和添加剂在生物安全柜内操作，加完做一次 0.22 µm 过滤更稳妥</div>';

      return body;
    }

    var api = W.modal({
      title: ex ? ('编辑配方 · ' + ex.name) : '新建培养基配方', ico: 'beaker', wide: true,
      body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        (ex ? '<button class="btn red" data-del type="button">删除配方</button>' : '') +
        '<button class="btn green" data-save type="button">' + (ex ? '保存修改' : '创建配方') + '</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'input', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        if (k === 'note') { s.note = t.value; return; }
        if (k === 'name') { s.name = t.value; refresh(); return; }
        if (k === 'serumPct') { s.serumPct = Number(t.value); refresh(); return; }
        s[k] = t.value; refresh();
      });
      U.on(a.el, 'change', '[data-f="basal"]', function (e, t) { s.basalMediumId = t.value; refresh(); });
      U.on(a.el, 'click', '[data-serum]', function (e, t) { s.serumType = t.getAttribute('data-serum'); refresh(); });
      U.on(a.el, 'click', '[data-supp]', function (e, t) {
        var id = t.getAttribute('data-supp');
        var sp = CC.Data.SUPPLEMENT_BY_ID(id);
        var i = -1;
        s.supplements.forEach(function (x, k) { if (x.supplementId === id) i = k; });
        if (i >= 0) s.supplements.splice(i, 1);
        else s.supplements.push({ supplementId: id, name: sp.name, conc: sp.conc });
        refresh();
      });
      U.on(a.el, 'click', '[data-addsupp]', function () {
        var n = U.$('[data-cname]', a.el).value.trim();
        if (!n) { W.toast('先填添加剂名称', 'warn'); return; }
        s.supplements.push({ supplementId: null, name: n, conc: U.$('[data-cconc]', a.el).value.trim() || '按需' });
        refresh();
      });
      U.on(a.el, 'click', '[data-delsupp]', function (e, t) {
        s.supplements.splice(Number(t.getAttribute('data-delsupp')), 1); refresh();
      });
      U.on(a.el, 'click', '[data-save]', function () {
        if (!s.name.trim()) { W.toast('给配方起个名字', 'warn'); return; }
        var rec = ex ? R.updateCustomMedia(ex.id, s) : R.addCustomMedia(s);
        if (!rec) { W.toast('保存失败', 'bad'); return; }
        S.log('medium', (ex ? '修改了' : '新建了') + '培养基配方「' + rec.name + '」：' + preview(), { formulaId: rec.id });
        S.saveSoon(); S.emit('change', { reason: 'formula' });
        a.close();
        W.toast((ex ? '配方已更新' : '配方已创建') + '：' + rec.name, 'good');
      });
      U.on(a.el, 'click', '[data-del]', function () {
        var used = R.customMediaUsage(ex.id);
        W.confirm({
          title: '删除这个配方？', danger: true, okText: '删除', ico: 'warning',
          body: '「' + U.esc(ex.name) + '」' + (used ? ' 目前有 <b>' + used + '</b> 处在使用中，删除后它们会显示为未知培养基（数据不会丢）。' : ' 还没有任何培养物在用它。')
        }).then(function (ok) {
          if (!ok) return;
          R.removeCustomMedia(ex.id);
          S.log('medium', '删除了培养基配方「' + ex.name + '」');
          S.saveSoon(); S.emit('change', { reason: 'formula' });
          a.close();
          W.toast('配方已删除', 'info');
        });
      });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     把某个培养基按体积入库存
     ═══════════════════════════════════════════════════════════ */
  WZ.mediumBatchForm = function (mediumId) {
    var mid = mediumId || 'dmem-hg';
    W.modal({
      title: '培养基入库', ico: 'beaker',
      body: '<div class="field"><label>培养基</label>' + W.mediaSelect(mid) + '</div>' +
        '<div class="row">' +
        '<div class="field"><label>体积 (mL)</label><input class="input" type="number" step="50" value="500" data-v></div>' +
        '<div class="field"><label>批次号</label><input class="input" data-l placeholder="自动生成"></div>' +
        '<div class="field"><label>有效期（天）</label><input class="input" type="number" value="28" data-e></div>' +
        '</div>' +
        '<div class="card flat tight small" style="line-height:1.8">' +
        '完全培养基 4°C 避光保存，2–4 周内用完；L-谷氨酰胺在 37°C 下 2–3 天会降解 10–20%。<br>' +
        '入库后每次换液 / 传代会自动从库存里扣减。</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn ghost" data-newformula type="button">先写个配方</button>' +
        '<button class="btn green" data-go type="button">入库</button>',
      onMount: function (a) {
        U.on(a.el, 'change', '[data-role="medium"]', function (e, t) { mid = t.value; });
        U.on(a.el, 'click', '[data-newformula]', function () { a.close(); WZ.mediumForm(); });
        U.on(a.el, 'click', '[data-go]', function () {
          var b = A.addMediumBatch({
            mediumId: mid,
            volumeMl: Number(U.$('[data-v]', a.el).value) || 500,
            lot: U.$('[data-l]', a.el).value || undefined,
            expiresDays: Number(U.$('[data-e]', a.el).value) || 28
          });
          a.close();
          W.toast('已入库：' + CC.Registry.medium(b.mediumId).name + ' ' + b.volumeMl + ' mL', 'good');
        });
      }
    });
  };

  /* ═══════════════════════════════════════════════════════════
     试剂目录浏览器 —— 按名称或真实货号搜索，直接加到库存
     ═══════════════════════════════════════════════════════════ */
  WZ.reagentBrowser = function (onPick) {
    var R = CC.Registry;
    if (!R.hasReagentCatalog()) {
      W.modal({
        title: '试剂目录', ico: 'beaker', narrow: true,
        body: '<p class="small" style="line-height:1.8">试剂目录数据文件 <span class="mono">js/data/reagents.js</span> 没有加载，' +
          '所以现在不能按货号搜索。<br><br>你仍然可以：</p>' +
          '<div class="btn-row mt10"><button class="btn sm green" data-close="1" type="button">关闭</button>' +
          '<button class="btn sm ghost" data-mf type="button">自己写一个配方</button></div>',
        onMount: function (a) {
          U.on(a.el, 'click', '[data-mf]', function () { a.close(); WZ.mediumForm(); });
        }
      });
      return;
    }

    var s = { q: '', vendor: '', category: '', limit: 60 };

    function results() {
      return R.searchReagents(s.q, { vendor: s.vendor || null, category: s.category || null, limit: s.limit });
    }

    function render() {
      var list = results();
      var body = '';

      body += '<div class="row mb10">' +
        '<div class="field f1" style="min-width:220px"><label>搜索（名称或货号）</label>' +
        '<input class="input" data-q placeholder="例如 mTeSR1 / 100-0013 / D2650 / trypsin" value="' + U.esc(s.q) + '"></div>' +
        '<div class="field"><label>品牌</label><select class="input" data-vendor>' +
        '<option value="">全部</option>' +
        CC.Data.REAGENT_VENDORS.map(function (v) { return '<option' + (s.vendor === v ? ' selected' : '') + '>' + U.esc(v) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label>类别</label><select class="input" data-cat>' +
        '<option value="">全部</option>' +
        CC.Data.REAGENT_CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (s.category === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>'; }).join('') +
        '</select></div>' +
        '</div>';

      body += '<div class="small muted mb8">共 ' + CC.Data.REAGENTS.length + ' 个真实产品 · 匹配 <b>' + list.length + '</b> 个' +
        (list.length >= s.limit ? '（只显示前 ' + s.limit + ' 个，再输入几个字缩小范围）' : '') + '</div>';

      if (!list.length) {
        body += '<p class="small muted">没找到。换个关键词，或者清空品牌/类别筛选。</p>';
      } else {
        body += '<div class="tbl-wrap" style="max-height:min(56vh,560px);overflow-y:auto">' +
          '<table class="tbl"><thead><tr><th>产品</th><th>货号</th><th class="num">规格</th><th class="num">目录价</th><th></th></tr></thead><tbody>' +
          list.map(function (rg) {
            return '<tr><td><b>' + U.esc(rg.name) + '</b>' +
              '<div class="small muted">' + U.esc(rg.vendor) + ' · ' + U.esc(rg.nameEn || '') + '</div>' +
              (rg.note ? '<div class="small muted clamp2">' + U.esc(rg.note) + '</div>' : '') + '</td>' +
              '<td class="mono small">' + U.esc(rg.cat || '—') + '</td>' +
              '<td class="num small">' + U.esc(rg.size || '—') + '</td>' +
              '<td class="num small">' + (rg.priceUsd ? ('$' + rg.priceUsd) : '—') + '</td>' +
              '<td class="nowrap"><button class="btn xs" data-use="' + U.esc(rg.id) + '" type="button">选用</button>' +
              '<button class="btn xs ghost" data-stock="' + U.esc(rg.id) + '" type="button">入库</button>' +
              (rg.url ? '<a class="btn xs ghost" href="' + U.esc(rg.url) + '" target="_blank" rel="noopener noreferrer">官网</a>' : '') +
              '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }

      var sites = R.vendorSites();
      body += '<div class="card flat tight small mt10" style="line-height:1.8">' +
        '<b>' + W.ico('info', 14) + ' 说明</b><br>' +
        '· 货号来自各厂商公开目录，价格是量级参考，请以你自己的采购价为准<br>' +
        '· 「选用」会把这一项当作当前用的培养基；「入库」按体积建一个批次，之后换液会自动扣减<br>' +
        '· 「官网」直接打开厂商的产品页（需要联网）；这一页本身离线可用<br>' +
        '· 目录里没有的产品，可以自己写配方，或者用「手动添加」把它录进来。也可以直接去厂商站点找：' +
        sites.map(function (x) {
          return '<a href="' + U.esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + U.esc(x.name) + '</a>';
        }).join(' · ') + '</div>';

      return body;
    }

    var api = W.modal({
      title: '试剂目录 · 按货号或名称搜索', ico: 'beaker', wide: true,
      body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        '<button class="btn ghost" data-newformula type="button">自己写配方</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'input', '[data-q]', U.debounce(function (e, t) {
        s.q = t.value; refresh();
        var inp = U.$('[data-q]', api.el);
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }, 260));
      U.on(a.el, 'change', '[data-vendor]', function (e, t) { s.vendor = t.value; refresh(); });
      U.on(a.el, 'change', '[data-cat]', function (e, t) { s.category = t.value; refresh(); });
      U.on(a.el, 'click', '[data-newformula]', function () { api.close(); WZ.mediumForm(); });
      U.on(a.el, 'click', '[data-use]', function (e, t) {
        var rg = R.reagentById(t.getAttribute('data-use'));
        if (!rg) return;
        var mid = R.reagentMediumId(rg.id);
        api.close();
        if (onPick) onPick(mid);
        else W.toast('已选用：' + rg.name, 'good');
      });
      U.on(a.el, 'click', '[data-stock]', function (e, t) {
        var rg = R.reagentById(t.getAttribute('data-stock'));
        if (!rg) return;
        api.close();
        WZ.reagentStockForm(rg, onPick);
      });
    }
  };

  /** 把一个目录试剂按体积入库存 */
  WZ.reagentStockForm = function (rg, onPick) {
    var R = CC.Registry;
    var mid = R.reagentMediumId(rg.id);
    var guessMl = 500;
    if (rg.sizeMl) guessMl = rg.sizeMl;
    else if (rg.size) {
      var mm = /([\d.]+)\s*(L|mL|ml)/.exec(rg.size);
      if (mm) guessMl = mm[2].toLowerCase() === 'l' ? parseFloat(mm[1]) * 1000 : parseFloat(mm[1]);
    }
    W.modal({
      title: '入库 · ' + rg.name, ico: 'beaker',
      body: '<div class="card flat tight mb10">' +
        '<div style="font-size:13px;font-weight:800">' + U.esc(rg.name) + '</div>' +
        '<div class="small muted">' + U.esc(rg.vendor) + (rg.cat ? ' · 货号 ' + U.esc(rg.cat) : '') +
        (rg.size ? ' · 规格 ' + U.esc(rg.size) : '') + '</div>' +
        (rg.note ? '<div class="small mt6" style="line-height:1.7">' + U.esc(rg.note) + '</div>' : '') + '</div>' +
        '<div class="row">' +
        '<div class="field"><label>入库体积 (mL)</label><input class="input" type="number" step="10" value="' + guessMl + '" data-v></div>' +
        '<div class="field"><label>批次号</label><input class="input" data-l placeholder="自动生成"></div>' +
        '<div class="field"><label>有效期（天）</label><input class="input" type="number" value="' + (rg.category === 'serum' ? 365 : 28) + '" data-e></div>' +
        '</div>' +
        '<div class="small muted">入库后会出现在所有「选择培养基」的下拉框里，换液和传代时自动扣减。</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn green" data-go type="button">入库并选用</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-go]', function () {
          var b = A.addMediumBatch({
            mediumId: mid,
            volumeMl: Number(U.$('[data-v]', a.el).value) || guessMl,
            lot: U.$('[data-l]', a.el).value || undefined,
            expiresDays: Number(U.$('[data-e]', a.el).value) || 28
          });
          a.close();
          W.toast('已入库：' + rg.name + ' ' + b.volumeMl + ' mL', 'good');
          if (onPick) onPick(mid);
        });
      }
    });
  };

  /* ═══════════════════════════════════════════════════════════
     手动修正实测值 —— 管理真实培养时的核心操作
     ═══════════════════════════════════════════════════════════ */
  function toLocalInput(ms) {
    var d = new Date(ms);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromLocalInput(v, fallback) {
    if (!v) return fallback;
    var t = new Date(v).getTime();
    return isFinite(t) ? t : fallback;
  }

  /** 快速记录观察到的汇合度（最常用的一次操作） */
  WZ.observeQuick = function (cultureId) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c) return;
    var m = SIM.metrics(c, now);
    var s = { pct: Math.round(m.confluence * 100), note: '' };
    var PRESETS = [
      { v: 10, t: '刚铺下去' }, { v: 25, t: '稀疏' }, { v: 40, t: '约四成' },
      { v: 60, t: '约六成' }, { v: 75, t: '约七成半' }, { v: 85, t: '可以传代' }, { v: 100, t: '长满' }
    ];

    function render() {
      var K = SIM.capacity(c);
      var cells = s.pct / 100 * K;
      var body = '<div class="card flat tight mb10 flex center gap10">' +
        '<span style="width:44px;flex:0 0 44px">' + W.art.face({ morphology: m.line.morphology, color: m.line.color, accent: m.line.accent, mood: m.mood, size: 44, accessory: m.line.accessory, seed: c.seed }) + '</span>' +
        '<div class="f1"><b>' + U.esc(m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '') + '</b> ' +
        U.esc(m.line.name) + ' <span class="pill purple">P' + c.passage + '</span>' +
        '<div class="small muted">系统估算汇合度 ' + U.fmtPct(m.confluence) + '（' + U.fmtCells(m.cells) + ' 细胞）</div></div></div>';

      body += '<div class="field"><label>你看到的汇合度</label>' +
        '<div class="chips mb10">' + PRESETS.map(function (p) {
          return '<button class="chip' + (s.pct === p.v ? ' on' : '') + '" data-preset="' + p.v + '" type="button">' +
            p.v + '% <span style="opacity:.7">' + p.t + '</span></button>';
        }).join('') + '</div>' +
        '<div class="flex gap10 center">' +
        '<input type="range" min="0" max="100" step="1" value="' + s.pct + '" data-pct style="flex:1">' +
        '<b class="mono" style="font-size:19px;min-width:64px;text-align:right">' + s.pct + '%</b></div>' +
        '<div class="small muted mt4">对应约 <b class="mono">' + U.fmtCells(cells) + '</b> 个细胞（' +
        U.fmtDensity(cells / Math.max(1, m.vesselType.areaCm2), m.suspension) + '）</div></div>';

      body += '<div class="field"><label>观察备注</label>' +
        '<textarea class="input" data-note placeholder="例如：形态舒展无碎片；或 边缘有少量漂浮细胞">' + U.esc(s.note) + '</textarea></div>';

      if (s.pct >= 85) body += W.warnList([{ level: 'info', text: '达到 ' + s.pct + '% —— 按常规该传代了' }]);

      return body;
    }

    var api = W.modal({
      title: '记录观察', ico: 'magnifier', body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn ghost" data-more type="button">更多字段</button>' +
        '<button class="btn yellow" data-save type="button">记录</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }
    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'click', '[data-preset]', function (e, t) { s.pct = Number(t.getAttribute('data-preset')); refresh(); });
      U.on(a.el, 'input', '[data-pct]', function (e, t) { s.pct = Number(t.value); refresh(); });
      U.on(a.el, 'input', '[data-note]', function (e, t) { s.note = t.value; });
      U.on(a.el, 'click', '[data-more]', function () { api.close(); WZ.editCulture(cultureId); });
      U.on(a.el, 'click', '[data-save]', function () {
        var r = A.observeConfluence(cultureId, s.pct, s.note);
        api.close();
        if (r.ok) W.toast('已记录：汇合度 ' + s.pct + '%', 'good');
        else W.toast(r.error || '记录失败', 'bad');
      });
    }
  };

  /** 完整的手动编辑面板 */
  WZ.editCulture = function (cultureId) {
    var st = S.state, now = SIM.now();
    var c = M.culture(st, cultureId);
    if (!c) return;
    var m = SIM.metrics(c, now);
    var s = {
      pct: U.round(m.confluence * 100, 1),
      viability: Math.round(c.viability),
      nutrition: Math.round(c.nutrition * 100),
      passage: c.passage,
      pdl: U.round(c.pdl || 0, 1),
      volumeMl: U.round(c.volumeMl, 1),
      mediumId: c.mediumId,
      lastFedAt: c.lastFedAt,
      seededAt: c.seededAt,
      locked: !!c.locked,
      notes: c.notes || '',
      usePct: true
    };

    function render() {
      var K = SIM.capacity(c);
      var cells = s.usePct ? s.pct / 100 * K : s.cells;
      var body = '';

      body += '<div class="card flat tight mb10">' +
        '<div class="flex between small"><span>系统当前估算</span>' +
        '<b class="mono">' + U.fmtPct(m.confluence) + ' · ' + U.fmtCells(m.cells) + ' · 活力 ' + Math.round(c.viability) + '%</b></div>' +
        '<div class="small muted mt4">下面是你要写入的实测值。改完之后系统会从这个新状态继续推算。</div></div>';

      body += '<div class="field"><label>汇合度 / 细胞数（二选一填）</label>' +
        '<div class="chips mb6">' +
        '<button class="chip' + (s.usePct ? ' on' : '') + '" data-mode="pct" type="button">按汇合度</button>' +
        '<button class="chip' + (!s.usePct ? ' on' : '') + '" data-mode="cells" type="button">按细胞数</button>' +
        '</div>';
      if (s.usePct) {
        body += '<div class="flex gap10 center">' +
          '<input type="range" min="0" max="150" step="0.5" value="' + s.pct + '" data-pct style="flex:1">' +
          '<input class="input" type="number" step="0.5" value="' + s.pct + '" data-pctn style="max-width:96px">' +
          '<b class="mono">%</b></div>' +
          '<div class="small muted mt4">≈ ' + U.fmtCells(cells) + ' 个细胞</div>';
      } else {
        body += '<input class="input" type="number" step="10000" value="' + Math.round(m.cells) + '" data-cells>' +
          '<div class="small muted mt4">≈ ' + U.fmtPct(cells / Math.max(K, 1)) + ' 汇合度</div>';
      }
      body += '</div>';

      body += '<div class="row">' +
        '<div class="field"><label>活力 (%)</label><input class="input" type="number" min="0" max="100" value="' + s.viability + '" data-f="viability"></div>' +
        '<div class="field"><label>培养基营养 (%)</label><input class="input" type="number" min="0" max="100" value="' + s.nutrition + '" data-f="nutrition"></div>' +
        '<div class="field"><label>代次 P</label><input class="input" type="number" min="0" value="' + s.passage + '" data-f="passage"></div>' +
        '<div class="field"><label>PDL</label><input class="input" type="number" step="0.1" min="0" value="' + s.pdl + '" data-f="pdl"></div>' +
        '</div>';

      body += '<div class="row">' +
        '<div class="field"><label>培养基体积 (mL)</label><input class="input" type="number" step="0.5" value="' + s.volumeMl + '" data-f="volumeMl"></div>' +
        '<div class="field"><label>上次换液时间</label><input class="input" type="datetime-local" value="' + toLocalInput(s.lastFedAt) + '" data-fed></div>' +
        '<div class="field"><label>接种时间</label><input class="input" type="datetime-local" value="' + toLocalInput(s.seededAt) + '" data-seed></div>' +
        '</div>';

      body += '<div class="field"><label>培养基</label>' + W.mediumPickerRow(s.mediumId).replace('data-role="medium"', 'data-role="medium" data-med') + '</div>';

      body += '<label class="check mb10"><input type="checkbox" data-locked' + (s.locked ? ' checked' : '') + '>' +
        '<span>锁定为实测值 —— 不再模拟生长，只按你记录的数字和提醒走</span></label>' +
        '<div class="small muted mb10">' +
        (s.locked ? '已锁定。适合把真实培养的实测数据当准绳、不想让模型插手的场景。' : '未锁定。系统会从这个状态继续推算生长曲线与长满时间。') +
        '</div>';

      body += '<div class="field"><label>备注</label><textarea class="input" data-note>' + U.esc(s.notes) + '</textarea></div>';

      return body;
    }

    var api = W.modal({
      title: '修正实测值', ico: 'edit', wide: true, body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn green" data-save type="button">保存修正</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }
    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'click', '[data-mode]', function (e, t) {
        var mode = t.getAttribute('data-mode');
        if (mode === 'cells') { s.cells = Math.round(s.pct / 100 * SIM.capacity(c)); s.usePct = false; }
        else { s.pct = U.round((s.cells || 0) / Math.max(SIM.capacity(c), 1) * 100, 1); s.usePct = true; }
        refresh();
      });
      U.on(a.el, 'input', '[data-pct]', function (e, t) { s.pct = Number(t.value); refresh(); });
      U.on(a.el, 'input', '[data-pctn]', function (e, t) { s.pct = Number(t.value); refresh(); });
      U.on(a.el, 'input', '[data-cells]', function (e, t) { s.cells = Number(t.value); refresh(); });
      U.on(a.el, 'input', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        s[k] = k === 'passage' ? Math.round(Number(t.value)) : Number(t.value);
      });
      U.on(a.el, 'change', '[data-locked]', function (e, t) { s.locked = t.checked; refresh(); });
      U.on(a.el, 'change', '[data-fed]', function (e, t) { s.lastFedAt = fromLocalInput(t.value, s.lastFedAt); });
      U.on(a.el, 'change', '[data-seed]', function (e, t) { s.seededAt = fromLocalInput(t.value, s.seededAt); });
      U.on(a.el, 'change', '[data-med]', function (e, t) { s.mediumId = t.value; });
      U.on(a.el, 'input', '[data-note]', function (e, t) { s.notes = t.value; });
      U.on(a.el, 'click', '[data-newformula]', function () { WZ.mediumForm(); });
      U.on(a.el, 'click', '[data-reagents]', function () { WZ.reagentBrowser(function (mid) { if (mid) s.mediumId = mid; refresh(); }); });
      U.on(a.el, 'click', '[data-save]', function () {
        var patch = {
          viability: s.viability, nutrition: s.nutrition, passage: s.passage, pdl: s.pdl,
          volumeMl: s.volumeMl, mediumId: s.mediumId, lastFedAt: s.lastFedAt, seededAt: s.seededAt,
          locked: s.locked, notes: s.notes
        };
        if (s.usePct) patch.confluence = s.pct; else patch.cells = s.cells;
        var r = A.editCulture(cultureId, patch);
        api.close();
        if (!r.ok) { W.toast(r.error || '保存失败', 'bad'); return; }
        W.toast('已修正：' + (r.changes.length ? r.changes.slice(0, 2).join('，') : '已保存'), 'good', 4200);
      });
    }
  };
  /* ═══════════════════════════════════════════════════════════
     孔板编排 —— 在一块孔板里放不同的细胞系
     ═══════════════════════════════════════════════════════════ */
  /** 6 孔 / 4 孔这种小板的每个孔都在外圈，"只选内圈"没有意义 */
  function hasInnerWells(format) {
    var vt = CC.Data.vesselById(format);
    if (!vt.rows || !vt.cols || vt.rows < 3 || vt.cols < 3) return false;
    return (vt.wellIds || []).some(function (w) { return !CC.Actions.isOuterWell(format, w); });
  }

  WZ.plateEditor = function (containerId) {
    var st = S.state, now = SIM.now();
    var s = {
      containerId: containerId || null,
      typeId: 'plate-6',
      lineId: null,
      sourceId: '',            // '' = 手动输入细胞数
      cells: '',
      density: '',
      mediumId: null,
      volumePerWellMl: null,
      selected: [],
      notes: ''
    };

    /* 默认选中一个细胞系：编辑已有板时优先选板上已用的系 */
    (function initLine() {
      if (s.lineId) return;
      if (s.containerId) {
        var stt0 = A.plateStatus(s.containerId);
        if (stt0 && stt0.lines.length) { s.lineId = stt0.lines[0].line.id; return; }
      }
      var all = U.uniq(CC.Data.LINE_LIST.concat(st.lines.map(function (l) { return l.id; })));
      if (all.length) s.lineId = all[0];
    })();

    function vt() { return CC.Data.vesselById(s.typeId); }
    function status() {
      if (s.containerId) return A.plateStatus(s.containerId);
      var v = vt();
      return {
        container: null, vesselType: v, wells: {}, used: 0, total: v.wellCount,
        free: v.wellCount, lines: [], mixed: false
      };
    }
    function line() { return s.lineId ? M.line(st, s.lineId) : null; }

    function render() {
      var stt = status();
      var v = stt.vesselType;
      var hasInner = hasInnerWells(s.typeId);
      var ln = line();
      var susp = ln ? (ln.growthMode === 'suspension' || v.growthMode === 'suspension') : false;
      var body = '';

      /* ── 板型 / 概况 ── */
      if (!s.containerId) {
        body += '<div class="field"><label>用哪种孔板</label><div class="chips">' +
          ['plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96'].map(function (id) {
            var x = CC.Data.vesselById(id);
            return '<button class="chip' + (s.typeId === id ? ' on' : '') + '" data-plate="' + id + '" type="button">' +
              U.esc(x.short) + '（' + x.wellCount + ' 孔）</button>';
          }).join('') + '</div></div>';
      } else {
        var lineNames = stt.lines.map(function (x) { return x.line.name + '×' + x.count; }).join('、');
        body += '<div class="card flat tight mb10">' +
          '<div class="flex between center gap8">' +
          '<div><b style="font-size:13px">' + U.esc(stt.container.label) + '</b>' +
          '<div class="small muted">' + U.esc(v.name) + ' · 已用 ' + stt.used + '/' + stt.total + ' 孔' +
          (stt.mixed ? ' · <b style="color:var(--purple-d)">混合了 ' + stt.lines.length + ' 个细胞系</b>' : '') + '</div></div>' +
          (stt.mixed ? W.pill('多细胞系', 'purple') : '') + '</div>' +
          (lineNames ? '<div class="small muted mt4">' + U.esc(lineNames) + '</div>' : '') +
          '</div>';
      }

      /* ── 孔位图 ── */
      var wells = {};
      Object.keys(stt.wells).forEach(function (w) {
        var x = stt.wells[w];
        wells[w] = {
          color: x.line.color, confluence: Math.max(0.32, x.confluence),
          mediumColor: x.mediumColor, empty: false, sick: x.sick, label: w
        };
      });
      s.selected.forEach(function (w) {
        if (wells[w]) return;
        wells[w] = { color: (ln ? ln.color : '#19c8b9'), confluence: 0.4, selected: true, label: w };
      });

      body += '<div class="plate-wrap">' +
        '<div class="plate-svg">' + W.art.plateMap({
          format: s.typeId, width: 360, wells: wells, showLabels: true,
          cellMorphology: ln ? ln.morphology : 'epithelial', seed: 11
        }) + '</div>' +
        '<div class="plate-legend f1" style="min-width:210px">' +
        '<div class="small muted">点空孔选中（可多选），点已有细胞的孔可以查看或清空。</div>' +
        '<div class="well-tools">' +
        '<button class="btn xs ghost" data-pickfree type="button">全选空孔</button>' +
        (hasInner ? '<button class="btn xs ghost" data-pickinner type="button">只选内圈</button>' : '') +
        '<button class="btn xs ghost" data-clearsel type="button">清空选择</button>' +
        '</div>' +
        '<div class="flex center gap6 small mt4"><i class="lg-dot" style="background:' + (ln ? ln.color : '#ccc') + '"></i>' +
        '已选 <b>' + s.selected.length + '</b> 孔' + (ln ? '（将铺 ' + U.esc(ln.name) + '）' : '') + '</div>' +
        (stt.used ? '<div class="hr" style="margin:8px 0"></div><div class="small muted">板上现有：</div>' +
          stt.lines.map(function (x) {
            return '<div class="flex center gap6 small"><i class="lg-dot" style="background:' + x.line.color + '"></i>' +
              U.esc(x.line.name) + ' × ' + x.count + ' 孔</div>';
          }).join('') : '') +
        '</div></div>';

      /* ── 要铺什么 ── */
      body += '<div class="hr"></div>';
      body += '<div class="field"><label>铺哪个细胞系</label>' + W.lineSelect(s.lineId).replace('data-role="line"', 'data-role="line" data-line-sel') + '</div>';

      if (ln) {
        var srcs = M.aliveCultures(st).filter(function (c) { return c.lineId === ln.id && c.alive; });
        body += '<div class="field"><label>细胞从哪来</label><select class="input" data-src>' +
          '<option value="">手动输入细胞数（比如刚从别处数完）</option>' +
          srcs.map(function (c) {
            var m = SIM.metrics(c, now);
            return '<option value="' + c.id + '"' + (s.sourceId === c.id ? ' selected' : '') + '>' +
              U.esc((m.container ? m.container.label : '?') + (c.wellId ? '·' + c.wellId : '')) +
              ' · ' + U.fmtCells(c.cells) + ' 细胞 · ' + U.fmtPct(m.confluence) + '</option>';
          }).join('') + '</select>' +
          (srcs.length ? '' : '<div class="hint">这一系现在没有在养的培养物，先手动填细胞数，或者先去复苏一管。</div>') + '</div>';

        if (!s.sourceId) {
          body += '<div class="row">' +
            '<div class="field"><label>细胞总数</label><input class="input" type="number" step="10000" data-cells placeholder="留空则按推荐密度算"></div>' +
            '</div>';
        }

        body += '<div class="row">' +
          '<div class="field"><label>' + (susp ? '每孔接种密度 (cells/mL)' : '每孔铺板密度 (cells/cm²)') + '</label>' +
          '<input class="input" type="number" step="1000" data-density placeholder="留空用该系推荐值 ' +
          U.fmtDensity(ln.seedDensity || (susp ? 2e5 : 1.5e4), susp) + '"></div>' +
          '<div class="field"><label>每孔培养基 (mL)</label>' +
          '<input class="input" type="number" step="0.1" value="' + (s.volumePerWellMl || v.volumePerWellMl) + '" data-vol></div>' +
          '</div>';
        body += '<div class="field"><label>培养基</label>' + W.mediumPickerRow(s.mediumId || ln.mediumId).replace('data-role="medium"', 'data-role="medium" data-med') + '</div>';

        /* 预估 */
        var perWell = null, totalCells = null;
        if (s.cells && isFinite(Number(s.cells))) { totalCells = Number(s.cells); perWell = totalCells / Math.max(1, s.selected.length); }
        else {
          var d = (s.density && isFinite(Number(s.density))) ? Number(s.density) : (ln.seedDensity || (susp ? 2e5 : 1.5e4));
          perWell = susp ? d * (s.volumePerWellMl || v.volumePerWellMl) : d * v.areaCm2;
          totalCells = perWell * Math.max(1, s.selected.length);
        }
        var src = s.sourceId ? M.culture(st, s.sourceId) : null;
        var enough = !src || src.cells >= totalCells;
        body += '<div class="card flat tight mt10">' +
          '<div class="flex between small"><span>将铺入</span><b class="mono">' + s.selected.length + ' 孔 × ' + U.fmtCells(perWell) + '</b></div>' +
          '<div class="flex between small"><span>合计需要细胞</span><b class="mono">' + U.fmtCells(totalCells) + '</b></div>' +
          '<div class="flex between small"><span>每孔密度</span><b class="mono">' +
          U.fmtDensity(susp ? perWell / (s.volumePerWellMl || v.volumePerWellMl) : perWell / v.areaCm2, susp) + '</b></div>' +
          (src ? '<div class="flex between small"><span>来源可用</span><b class="mono" style="color:' + (enough ? 'var(--green-d)' : 'var(--red-d)') + '">' +
            U.fmtCells(src.cells) + '</b></div>' : '') +
          '</div>';
        if (!enough) body += W.warnList([{ level: 'warn', text: '来源细胞不够，铺进去会按实际数量少放一些' }]);
        if (v.wellCount > 1) {
          var outer = s.selected.filter(function (w) { return A.isOuterWell(s.typeId, w); });
          if (outer.length) body += W.warnList([{ level: 'info', text: '有 ' + outer.length + ' 个选中孔在最外圈（' + outer.slice(0, 6).join('、') + '），做定量检测时注意边缘蒸发效应' }]);
        }
      }

      body += '<div class="field mt10"><label>备注</label><input class="input" data-notes placeholder="例如：左三个孔加药，右三个做对照" value="' + U.esc(s.notes) + '"></div>';
      return body;
    }

    var api = W.modal({
      title: s.containerId ? '孔板编排' : '新建孔板并铺细胞', ico: 'plate', wide: true,
      body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        '<button class="btn green" data-go type="button">' + W.ico('plate', 16) + '铺进选中的孔</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'click', '[data-plate]', function (e, t) { s.typeId = t.getAttribute('data-plate'); s.selected = []; refresh(); });
      U.on(a.el, 'change', '[data-line-sel]', function (e, t) { s.lineId = t.value; s.sourceId = ''; refresh(); });
      U.on(a.el, 'change', '[data-src]', function (e, t) { s.sourceId = t.value; refresh(); });
      U.on(a.el, 'input', '[data-cells]', function (e, t) { s.cells = t.value; refresh(); });
      U.on(a.el, 'input', '[data-density]', function (e, t) { s.density = t.value; refresh(); });
      U.on(a.el, 'input', '[data-vol]', function (e, t) { s.volumePerWellMl = Number(t.value) || null; refresh(); });
      U.on(a.el, 'input', '[data-notes]', function (e, t) { s.notes = t.value; });
      U.on(a.el, 'change', '[data-med]', function (e, t) { s.mediumId = t.value; });
      U.on(a.el, 'click', '[data-newformula]', function () { WZ.mediumForm(); });
      U.on(a.el, 'click', '[data-reagents]', function () { WZ.reagentBrowser(function (mid) { if (mid) s.mediumId = mid; refresh(); }); });

      /* 孔位点击 */
      U.on(a.el, 'click', '[data-well]', function (e, t) {
        e.stopPropagation();
        var w = t.getAttribute('data-well');
        var stt = status();
        if (stt.wells[w]) {
          /* 已有细胞：打开那一孔的详情 */
          api.close();
          CC.UI.openDetail(stt.container.id);
          return;
        }
        var i = s.selected.indexOf(w);
        if (i >= 0) s.selected.splice(i, 1); else s.selected.push(w);
        s.selected.sort(function (x, y) {
          var L = 'ABCDEFGHIJKLMNOP';
          if (x[0] !== y[0]) return L.indexOf(x[0]) - L.indexOf(y[0]);
          return parseInt(x.slice(1), 10) - parseInt(y.slice(1), 10);
        });
        refresh();
      });
      U.on(a.el, 'click', '[data-pickfree]', function () {
        var stt = status(), ids = CC.Data.vesselById(s.typeId).wellIds || [];
        s.selected = ids.filter(function (w) { return !stt.wells[w]; });
        refresh();
      });
      U.on(a.el, 'click', '[data-pickinner]', function () {
        var stt = status(), ids = CC.Data.vesselById(s.typeId).wellIds || [];
        s.selected = ids.filter(function (w) { return !stt.wells[w] && !A.isOuterWell(s.typeId, w); });
        refresh();
      });
      U.on(a.el, 'click', '[data-clearsel]', function () { s.selected = []; refresh(); });
      U.on(a.el, 'click', '[data-go]', function () {
        if (!s.lineId) { W.toast('先选一个细胞系', 'warn'); return; }
        if (!s.selected.length) { W.toast('先点几个空孔', 'warn'); return; }
        var payload = {
          containerId: s.containerId, typeId: s.typeId, lineId: s.lineId,
          sourceCultureId: s.sourceId || null, wells: s.selected.slice(),
          mediumId: s.mediumId || undefined, volumePerWellMl: s.volumePerWellMl || undefined,
          notes: s.notes
        };
        if (s.cells && isFinite(Number(s.cells))) payload.cells = Number(s.cells);
        else if (s.density && isFinite(Number(s.density))) payload.density = Number(s.density);
        var r = A.addToPlate(payload);
        if (!r.ok) { W.toast(r.error, 'bad'); return; }
        api.close();
        W.toast('已铺入 ' + r.wells.length + ' 孔：' + M.line(st, s.lineId).name +
          '（每孔 ' + U.fmtCells(r.perWell) + '）', 'good', 4200);
        if (r.skipped && r.skipped.length) W.toast(r.skipped.join('、') + ' 已被占用，跳过了', 'warn');
        if (r.mediumShortfall > 0) W.toast('培养基库存不足，缺 ' + r.mediumShortfall + ' mL', 'warn');
      });
    }
  };

  /* ═══════════════════════════════════════════════════════════
     往已有孔板里加一种新细胞系（从孔板详情里调用）
     ═══════════════════════════════════════════════════════════ */
  WZ.plateAddLine = function (containerId) {
    var stt = A.plateStatus(containerId);
    if (!stt) { W.toast('器皿不存在', 'bad'); return; }
    WZ.plateEditor(containerId);
  };
  CC.Wizards = WZ;
})();
