/* 细胞小屋 · 日志页与设置页 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W, ST = CC.Stats;

  /* ═══════════════════════════════════════════════════════════
     日志
     ═══════════════════════════════════════════════════════════ */
  var logFilter = { type: 'all', q: '' };

  CC.Screens.log = {
    render: function () {
      var st = S.state;
      var evs = ST.filterEvents({ type: logFilter.type, q: logFilter.q, limit: 400 });
      var counts = {};
      st.events.forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; });

      var head = '<div class="page-head"><div><h1 class="page-title">' + W.ico('log', 30) + '实验日志</h1>' +
        '<div class="page-sub">不可变的事件流 · 共 ' + st.events.length + ' 条 · 每次操作都会留痕</div></div>' +
        '<div class="btn-row"><button class="btn ghost" data-act="export" type="button">' + W.ico('download', 18) + '导出日志</button></div></div>';

      var types = ['all'].concat(Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }));
      var chips = '<div class="chips mb14">' + types.map(function (t) {
        var meta = ST.EVENT_META[t] || { label: t, color: 'grey' };
        var n = t === 'all' ? st.events.length : counts[t];
        return '<button class="chip' + (logFilter.type === t ? ' on' : '') + '" data-ftype="' + t + '" type="button">' +
          U.esc(meta.label) + ' <span style="opacity:.7">' + n + '</span></button>';
      }).join('') + '</div>';

      var search = '<div class="field" style="max-width:360px"><input class="input" data-fq placeholder="搜索日志内容…" value="' + U.esc(logFilter.q) + '"></div>';

      var list = '<div class="card"><div class="col">' + (evs.length ? evs.map(function (e) {
        var meta = ST.EVENT_META[e.type] || { label: e.type, color: 'grey', ico: 'info' };
        return '<div class="flex gap8" style="padding:7px 0;border-bottom:1px dashed var(--line)">' +
          '<div style="flex:0 0 118px" class="small muted nowrap">' + U.fmtDateTime(e.t) + '</div>' +
          '<div style="flex:0 0 74px">' + W.pill(meta.label, meta.color) + '</div>' +
          '<div class="f1" style="font-size:12.5px;line-height:1.6">' + U.esc(e.text) + '</div>' +
          '</div>';
      }).join('') : '<p class="small muted">没有匹配的日志。</p>') + '</div></div>';

      return head + chips + search + list;
    },
    mount: function (root) {
      U.on(root, 'click', '[data-ftype]', function (e, t) {
        logFilter.type = t.getAttribute('data-ftype');
        CC.Shell.renderNow(true);
      });
      U.on(root, 'input', '[data-fq]', U.debounce(function (e, t) {
        logFilter.q = t.value;
        CC.Shell.renderNow(true);
        var inp = U.$('[data-fq]'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }, 320));
      U.on(root, 'click', '[data-act="export"]', function () {
        var st = S.state;
        var rows = ['time,type,text'];
        st.events.forEach(function (e) { rows.push([new Date(e.t).toISOString(), e.type, '"' + String(e.text).replace(/"/g, '""') + '"'].join(',')); });
        if (U.download(S.exportFilename('log.csv'), '\ufeff' + rows.join('\n'), 'text/csv;charset=utf-8')) W.toast('日志已导出', 'good');
      });
    },
    live: false
  };

  /* ═══════════════════════════════════════════════════════════
     设置
     ═══════════════════════════════════════════════════════════ */
  CC.Screens.settings = {
    render: function () {
      var st = S.state;
      var set = st.settings;
      var bytes = 0;
      try { bytes = JSON.stringify(st).length; } catch (e) { }

      var head = '<div class="page-head"><div><h1 class="page-title">' + W.ico('settings', 30) + '设置</h1>' +
        '<div class="page-sub">存档 ' + (bytes / 1024).toFixed(1) + ' KB · 创建于 ' + U.fmtDateFull(st.createdAt) + '</div></div></div>';

      var lab = '<div class="card mb14"><div class="card-h"><h3>' + W.ico('home', 19) + '实验室</h3></div>' +
        '<div class="row"><div class="field"><label>实验室名字</label><input class="input" data-s="labName" value="' + U.esc(set.labName) + '"></div>' +
        '<div class="field"><label>操作人</label><input class="input" data-s="operator" placeholder="你的名字" value="' + U.esc(set.operator) + '"></div></div>' +
        '<div class="field"><label>主题</label><div class="chips">' +
        [['day', '白天'], ['night', '夜晚']].map(function (t) {
          return '<button class="chip' + (set.theme === t[0] ? ' on' : '') + '" data-theme="' + t[0] + '" type="button">' +
            W.art.icon(t[0] === 'day' ? 'sun' : 'moon', { size: 15 }) + t[1] + '</button>';
        }).join('') + '</div></div></div>';

      var sim = '<div class="card mb14"><div class="card-h"><h3>' + W.ico('clock', 19) + '时间与模拟</h3>' +
        '<span class="card-sub">关掉窗口后时间会暂停补算，最多补 96 模拟小时</span></div>' +
        '<div class="field"><label>时间速度</label><div class="chips">' + SIM.SPEEDS.map(function (sp) {
          var on = set.paused ? sp.v === 0 : sp.v === set.speed;
          return '<button class="chip' + (on ? ' on' : '') + '" data-speed="' + sp.v + '" type="button">' + sp.label + '<span style="opacity:.7;margin-left:4px">' + sp.hint + '</span></button>';
        }).join('') + '</div></div>' +
        '<div class="row">' +
        '<div class="field"><label>支原体检测间隔（天）</label><input class="input" type="number" min="14" max="180" data-s="mycoplasmaIntervalDays" value="' + set.mycoplasmaIntervalDays + '"></div>' +
        '<div class="field"><label>默认代次上限</label><input class="input" type="number" min="5" max="200" data-s="passageCapDefault" value="' + set.passageCapDefault + '"></div>' +
        '<div class="field"><label>换液提醒间隔（天）</label><input class="input" type="number" min="1" max="14" data-s="mediumChangeDays" value="' + set.mediumChangeDays + '"></div>' +
        '</div>' +
        '<label class="check"><input type="checkbox" data-s="thawCountsAsPassage"' + (set.thawCountsAsPassage ? ' checked' : '') + '>把「复苏铺板」算作一次传代（不同实验室约定不同）</label>' +
        '<div class="hr"></div>' +
        '<label class="check mb6"><input type="checkbox" data-s="simulateGrowth"' + (set.simulateGrowth !== false ? ' checked' : '') + '>' +
        '<span><b>模拟生长</b> —— 关掉之后系统不再推算细胞数量，只按你记录的数字和提醒走</span></label>' +
        '<div class="small muted mb10">' +
        (set.simulateGrowth !== false
          ? '开启中：系统会用标定过的生长模型推算汇合度与长满时间。管理真实培养时，记得用「记录观察 / 修正实测值」把估算拉回真实值。'
          : '已关闭：全部培养物都进入记录模式。适合把这里当作纯粹的培养记录本用。') +
        '</div>' +
        '<div class="field mt10"><label>污染事件模拟</label><div class="chips">' +
        [['off', '关闭'], ['low', '低'], ['realistic', '真实'], ['high', '高']].map(function (x) {
          return '<button class="chip' + (set.contamination === x[0] ? ' on' : '') + '" data-contam="' + x[0] + '" type="button">' + x[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="hint">' + (set.contamination === 'off'
          ? '已关闭：不会再有随机污染事件。用这个应用记录真实培养数据时建议保持关闭。'
          : '培养过程中会按规范度、培养基陈旧程度、离箱时间等随机触发污染事件。记录真实实验数据时可以关掉。') + '</div></div>' +
        '</div>';

      var data = '<div class="card mb14"><div class="card-h"><h3>' + W.ico('download', 19) + '数据与备份</h3>' +
        '<span class="card-sub">' + (U.storage.available ? '浏览器本地存储可用' : '⚠ 本地存储不可用，请手动导出') + '</span></div>' +
        '<p class="small muted mb10">所有数据都存在你自己的浏览器里，不会上传到任何地方。换电脑或清理浏览器前记得导出备份。</p>' +
        '<div class="btn-row">' +
        '<button class="btn" data-act="export" type="button">' + W.ico('download', 18) + '导出存档 (JSON)</button>' +
        '<button class="btn ghost" data-act="import" type="button">' + W.ico('upload', 18) + '导入存档</button>' +
        '<button class="btn ghost" data-act="copy" type="button">' + W.ico('edit', 18) + '复制到剪贴板</button>' +
        '<button class="btn ghost" data-act="demo" type="button">' + W.ico('cells', 18) + '载入示例实验室</button>' +
        '<button class="btn red" data-act="reset" type="button">' + W.ico('trash', 18) + '重置存档</button>' +
        '</div>' +
        '<div class="hr"></div>' +
        '<div class="grid g3 small">' +
        '<div><b>培养物</b><br>' + st.cultures.length + ' 条记录（' + M.aliveCultures(st).length + ' 份在养）</div>' +
        '<div><b>器皿</b><br>' + st.containers.length + ' 个</div>' +
        '<div><b>冻存管</b><br>' + st.vials.length + ' 支</div>' +
        '<div><b>细胞系</b><br>' + st.lines.length + ' 个已登记</div>' +
        '<div><b>事件</b><br>' + st.events.length + ' 条</div>' +
        '<div><b>事故</b><br>' + st.incidents.length + ' 次</div>' +
        '</div></div>';

      var about = '<div class="card"><div class="card-h"><h3>' + W.ico('info', 19) + '关于</h3></div>' +
        '<div class="flex gap14 wrap">' +
        '<div style="flex:0 0 130px">' + W.art.mascot({ size: 130, mood: 'wave' }) + '</div>' +
        '<div class="f1" style="min-width:240px;font-size:12.5px;line-height:1.85">' +
        '<b>细胞小屋 · Cell Cottage</b> v1.0<br>' +
        '一个可以双击打开的本地细胞培养模拟器。零依赖、离线可用、数据只在你自己机器上。<br><br>' +
        '<b>生物学参数来源：</b>ATCC / Thermo Fisher / Corus / Cellosaurus / ECACC 等公开资料，完整参数表见 <span class="mono">docs/domain-spec.md</span>。<br>' +
        '<b>设计参考：</b>animal-island-ui 的动森风格 token、plate-map 的孔板编辑器、cell-culture-tracker 的谱系模型。<br>' +
        '<b>重要提醒：</b>这是一个教学与记录工具，模拟结果不能替代真实实验判断。真实实验请遵循你所在机构的 SOP。' +
        '</div></div></div>';

      return head + lab + sim + data + about;
    },
    mount: function (root) {
      U.on(root, 'input', '[data-s]', U.debounce(function (e, t) {
        var k = t.getAttribute('data-s');
        var v = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? Number(t.value) : t.value);
        S.state.settings[k] = v;
        if (k === 'labName') { /* 无需重渲染 */ }
        S.saveSoon();
        if (k === 'theme') applyTheme();
        if (k === 'labName' || k === 'operator') CC.Shell.updateBadges();
      }, 400));
      U.on(root, 'change', '[data-s]', function (e, t) {
        var k = t.getAttribute('data-s');
        S.state.settings[k] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? Number(t.value) : t.value);
        S.saveSoon();
        CC.Shell.renderNow(true);
      });
      U.on(root, 'click', '[data-theme]', function (e, t) {
        S.state.settings.theme = t.getAttribute('data-theme');
        applyTheme(); S.saveSoon(); CC.Shell.renderNow(true);
      });
      U.on(root, 'click', '[data-speed]', function (e, t) {
        SIM.setSpeed(Number(t.getAttribute('data-speed')));
        CC.Shell.renderSpeeds(); CC.Shell.renderNow(true);
      });
      U.on(root, 'click', '[data-contam]', function (e, t) {
        S.state.settings.contamination = t.getAttribute('data-contam');
        S.saveSoon(); CC.Shell.renderNow(true);
      });
      U.on(root, 'click', '[data-act]', function (e, t) {
        var a = t.getAttribute('data-act');
        if (a === 'export') CC.Shell.exportSave();
        else if (a === 'import') CC.Shell.importSave();
        else if (a === 'copy') {
          if (U.copy(S.exportJSON())) W.toast('存档已复制到剪贴板（' + (S.exportJSON().length / 1024).toFixed(0) + ' KB）', 'good');
          else W.toast('复制失败，请改用导出文件', 'bad');
        } else if (a === 'demo') {
          W.confirm({
            title: '载入示例实验室？', okText: '载入', ico: 'cells',
            body: '会用一个跑满 20 天培养历史的示例实验室<b>替换当前存档</b>（当前存档会被覆盖）。<br><br>' +
              '示例里有 5 个细胞系、多个器皿和多孔板、完整的事件日志与生长曲线 —— 想先看看这应用长什么样，用这个最快。'
          }).then(function (ok) {
            if (!ok) return;
            var r = CC.Demo.build();
            W.toast('示例实验室已载入：' + r.cultures + ' 份培养物', 'good');
            CC.Shell.renderSpeeds(); CC.Shell.go('lab');
          });
        } else if (a === 'reset') {
          W.confirm({
            title: '重置整个存档？', danger: true, okText: '确认重置', ico: 'warning',
            body: '<b>这会删掉你所有的培养物、细胞系、冻存管和全部历史记录，无法撤销。</b><br><br>' +
              '建议先点「导出存档」留一份备份。<br>重置后会回到全新的细胞小屋（3 管初始冻存细胞）。'
          }).then(function (ok) {
            if (!ok) return;
            S.reset(true);
            W.toast('已重置，欢迎回到全新的细胞小屋', 'info');
            CC.Shell.renderSpeeds();
            CC.Shell.go('lab');
          });
        }
      });
    },
    live: false
  };

  function applyTheme() {
    var t = S.state.settings.theme;
    document.body.classList.toggle('theme-night', t === 'night');
  }
  CC.applyTheme = applyTheme;
})();
