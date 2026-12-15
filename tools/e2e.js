/* 端到端测试：在真实浏览器里驱动界面，验证每一屏、每个向导、每个弹窗都能跑通。
   用法：在 index.html 里临时挂上本文件，跑完摘掉即可（默认不挂载）。 */
(function () {
  var LOG = [];
  var ERRORS = [];
  var NL = String.fromCharCode(10);

  window.addEventListener('error', function (e) {
    ERRORS.push(e.message + ' @ ' + (e.filename || '?') + ':' + (e.lineno || '?'));
  });
  var _ce = console.error;
  console.error = function () {
    var args = Array.prototype.slice.call(arguments);
    ERRORS.push('console.error: ' + args.map(function (a) {
      return (a && a.stack) ? String(a.stack).split(NL).slice(0, 3).join(' <- ') : String(a);
    }).join(' '));
    _ce.apply(console, arguments);
  };

  var TOASTS = [];
  function step(name, fn) {
    try { var r = fn(); LOG.push('PASS  ' + name + (r ? '  :: ' + r : '')); }
    catch (e) { LOG.push('FAIL  ' + name + '  :: ' + (e && e.message)); }
  }
  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function txt(n) { return n ? n.textContent.trim() : ''; }
  function click(el) { if (!el) throw new Error('元素不存在'); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  function change(el) { el.dispatchEvent(new Event('change', { bubbles: true })); }
  function modal() { return q('#modal-root .modal'); }
  function closeModal() { CC.W.closeAllModals(); }

  /* 等应用真的启动完成再跑断言 —— 固定延时在冷启动时会假失败 */
  (function waitReady(tries) {
    var app = document.getElementById('app');
    var ready = !!(window.CC && CC.Store && CC.Store.state && app && !app.hidden);
    if (!ready && tries > 0) { setTimeout(function () { waitReady(tries - 1); }, 100); return; }
    setTimeout(run, 600);
  })(200);

  function run() {
    var CC = window.CC, S = CC.Store, M = CC.Model, SIM = CC.Sim;

    /* 截图模式：?shot=plate|formula|reagents|thaw|edit|observe|lineeditor|passage
       只打开指定弹窗，不跑测试 —— 方便逐个人工验收界面。 */
    var SHOT = /(^|[?&])shot=([^&]+)/.exec(location.search);
    if (SHOT) {
      var name = decodeURIComponent(SHOT[2]);
      try {
        if (name === 'plate') {
          var pl = S.state.containers.filter(function (c) { return CC.Data.vesselById(c.typeId).kind === 'plate'; })[0];
          CC.Wizards.plateEditor(pl ? pl.id : undefined);
        } else if (name === 'formula') CC.Wizards.mediumForm();
        else if (name === 'reagents') CC.Wizards.reagentBrowser();
        else if (name === 'thaw') CC.Wizards.thaw(S.state.vials[0].id);
        else if (name === 'edit') CC.Wizards.editCulture(M.aliveCultures(S.state)[0].id);
        else if (name === 'observe') CC.Wizards.observeQuick(M.aliveCultures(S.state)[0].id);
        else if (name === 'lineeditor') CC.LineEditor.open({ parentLineId: 'ipsc' });
        else if (name === 'passage') CC.Wizards.passage(M.aliveCultures(S.state)[0].id);
        else if (name === 'detail') CC.UI.openDetail(S.state.containers[0].id);
        else if (name === 'line') CC.UI.lineDetail('ipsc');
        else if (name === 'mediumshelf') CC.UI.mediumModal();
        document.title = 'SHOT ' + name;
      } catch (e) { document.title = 'SHOT-ERR ' + e.message; }
      return;
    }
    var _toast = CC.W.toast;
    CC.W.toast = function (msg, kind, ms) { TOASTS.push(kind + ': ' + String(msg).replace(/<[^>]+>/g, '')); return _toast.apply(CC.W, arguments); };

    step('应用已启动且示例实验室已载入', function () {
      if (!q('#app') || q('#app').hidden) throw new Error('app 仍隐藏');
      var n = M.aliveCultures(S.state).length;
      if (n < 5) throw new Error('培养物太少: ' + n);
      return n + ' 份培养物';
    });

    ['lab', 'incubator', 'lines', 'stats', 'log', 'settings'].forEach(function (sc) {
      step('渲染屏幕 ' + sc, function () {
        CC.Shell.go(sc);
        var html = q('#screen').innerHTML;
        if (html.length < 400) throw new Error('内容过少 ' + html.length);
        if (html.indexOf('渲染出错') >= 0) throw new Error('出现错误卡片');
        return html.length + ' 字节';
      });
    });

    ['overview', 'curves', 'passage', 'queue', 'stock', 'cost'].forEach(function (tab) {
      step('渲染统计页签 ' + tab, function () {
        CC.Shell.go('stats', { tab: tab });
        var html = q('#screen').innerHTML;
        if (html.indexOf('渲染出错') >= 0) throw new Error('出现错误卡片');
        var cv = q('#screen canvas.cc-chart');
        if (cv && cv.width < 100) throw new Error('图表画布未初始化 width=' + cv.width);
        return cv ? ('画布 ' + cv.width + 'x' + cv.height) : '无图表';
      });
    });

    step('曲线页真的有数据画出来', function () {
      CC.Shell.go('stats', { tab: 'curves' });
      var lbl = q('#screen [data-pts="confluence"]');
      if (!lbl) throw new Error('缺少采样点计数');
      if (lbl.textContent.indexOf('采样点') < 0) throw new Error('采样点计数异常: ' + lbl.textContent);
      var cv = q('#screen canvas.cc-chart');
      if (!cv || cv.width < 100) throw new Error('画布未初始化');
      var g = cv.getContext('2d');
      var d = g.getImageData(0, 0, cv.width, cv.height).data;
      var nz = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 200) nz++;
      if (nz < 200) throw new Error('画布上几乎没有不透明像素: ' + nz);
      return lbl.textContent.trim() + '；不透明像素 ' + nz;
    });

    step('打开器皿详情并画生长曲线', function () {
      var c = M.aliveCultures(S.state).filter(function (x) { return !x.wellId; })[0];
      CC.UI.openDetail(c.containerId);
      var m = modal();
      if (!m) throw new Error('弹窗没打开');
      var cv = q('canvas.cc-chart', m);
      if (!cv) throw new Error('详情里没有曲线画布');
      if (cv.width < 100) throw new Error('曲线画布未初始化');
      if (m.innerHTML.indexOf('汇合度') < 0) throw new Error('缺少汇合度区块');
      closeModal();
      return '曲线画布 ' + cv.width + 'x' + cv.height;
    });

    step('打开细胞系档案', function () {
      CC.UI.lineDetail('hela');
      var m = modal();
      if (!m || m.innerHTML.indexOf('培养参数') < 0) throw new Error('档案内容缺失');
      var svg = m.querySelectorAll('svg').length;
      closeModal();
      return svg + ' 个 SVG';
    });

    step('打开传代谱系树', function () {
      var c = M.aliveCultures(S.state)[0];
      CC.UI.lineageModal(c.id);
      var m = modal();
      if (!m || !q('.lineage svg', m)) throw new Error('谱系图没画出来');
      var nodes = qa('.lg-node', m).length;
      closeModal();
      return nodes + ' 个节点';
    });

    step('复苏向导：三步走完并真的执行', function () {
      var before = M.aliveCultures(S.state).length;
      var vialsBefore = S.state.vials.length;
      CC.Wizards.thaw();
      var m = modal();
      if (!m) throw new Error('向导没打开');
      var vial = q('[data-vial]', m);
      if (!vial) throw new Error('第一步没有冻存管可选');
      vial.checked = true; change(vial);
      click(q('[data-nav="next"]', m));
      m = modal();
      if (!q('[data-vessel]', m)) throw new Error('第二步没有器皿可选');
      var vName = txt(q('.pick.on .p-name', m)) || '默认';
      click(q('[data-nav="next"]', m));
      m = modal();
      if (m.innerHTML.indexOf('复苏要点') < 0) throw new Error('第三步没有确认信息');
      TOASTS.length = 0;
      click(q('[data-nav="go"]', m));
      var nThaw = TOASTS.filter(function (t) { return t.indexOf('复苏成功') >= 0; }).length;
      if (nThaw !== 1) throw new Error('点一次却执行了 ' + nThaw + ' 次复苏');
      var after = M.aliveCultures(S.state).length;
      if (after !== before + 1) throw new Error('复苏后培养物应恰好 +1，实际 ' + before + ' -> ' + after);
      if (S.state.vials.length !== vialsBefore - 1) throw new Error('冻存管没有扣减');
      return '点一次只执行一次；器皿 ' + vName + '，培养物 ' + before + ' -> ' + after;
    });

    step('复苏向导：整管 / 按密度 两种模式可切换', function () {
      CC.Wizards.thaw(S.state.vials[0].id);
      var m = modal();
      if (!m) throw new Error('没打开');
      var wholeBtn = q('[data-whole="1"]', m);
      var densBtn = q('[data-whole="0"]', m);
      if (!wholeBtn || !densBtn) throw new Error('缺少铺板方式切换');
      if (wholeBtn.className.indexOf('on') < 0) throw new Error('默认不是整管铺板');
      click(densBtn);
      m = modal();
      var inp = q('[data-f="density"]', m);
      if (inp && inp.disabled) throw new Error('按密度模式下密度输入框仍是禁用');
      closeModal();
      return '整管=默认，按密度可编辑';
    });

    step('传代向导：按 1:3 传代并真的执行', function () {
      var src = M.aliveCultures(S.state).filter(function (c) { return !c.wellId && SIM.confluence(c) > 0.4; })[0];
      if (!src) throw new Error('找不到合适的来源');
      var pBefore = S.state.counters.passages;
      CC.Wizards.passage(src.id);
      var m = modal();
      if (!m) throw new Error('向导没打开');
      if (m.innerHTML.indexOf('合计') < 0) throw new Error('第一步内容缺失');
      click(q('[data-nav="next"]', m));
      m = modal();
      if (m.innerHTML.indexOf('传代比例') < 0) throw new Error('第二步没有比例滑杆');
      var r = q('[data-f="ratio"]', m);
      if (!r) throw new Error('找不到比例输入');
      r.value = '3';
      r.dispatchEvent(new Event('input', { bubbles: true }));
      m = modal();
      if (m.innerHTML.indexOf('有效稀释') < 0) throw new Error('没有显示有效稀释倍数');
      click(q('[data-nav="next"]', m));
      m = modal();
      if (m.innerHTML.indexOf('耗材成本') < 0) throw new Error('确认页内容缺失');
      var plan = CC.Actions.passageMath([src.id], [{ typeId: 'flask-t75', count: 3 }], 1);
      if (plan.errors.length) throw new Error('方案本身有错: ' + plan.errors.join(' / '));
      TOASTS.length = 0;
      click(q('[data-nav="go"]', m));
      var doneToasts = TOASTS.filter(function (t) { return t.indexOf('传代完成') >= 0; }).length;
      if (doneToasts !== 1) throw new Error('点一次却执行了 ' + doneToasts + ' 次传代（重复绑定监听器）');
      if (S.state.counters.passages !== pBefore + 1) {
        throw new Error('传代计数没增加（弹窗还开着=' + !!modal() + '）；提示: ' + TOASTS.slice(-3).join(' | '));
      }
      return '点一次只执行一次；传代计数 ' + pBefore + ' -> ' + S.state.counters.passages;
    });

    step('传代向导：24 孔板选孔与边缘效应提示', function () {
      var src = M.aliveCultures(S.state).filter(function (c) { return !c.wellId; })[0];
      CC.Wizards.passage(src.id);
      var m = modal();
      click(q('[data-nav="next"]', m));
      m = modal();
      var plateBtn = q('[data-plate="plate-24"]', m);
      if (!plateBtn) throw new Error('找不到 24 孔板按钮');
      click(plateBtn);
      m = modal();
      var wells = qa('[data-well]', m);
      if (wells.length !== 24) throw new Error('孔位数不对: ' + wells.length);
      click(q('[data-wellinner]', m));
      m = modal();
      var innerCount = qa('[data-well]', m).length;
      var outer = qa('[data-well]', m).filter(function (w) { return w.getAttribute('data-well') === 'A1'; })[0];
      click(outer);
      m = modal();
      var hasEdge = m.innerHTML.indexOf('最外圈') >= 0 || m.innerHTML.indexOf('边缘') >= 0;
      closeModal();
      return '24 孔全渲染(' + innerCount + ')，边缘提示=' + hasEdge;
    });

    ['feed', 'count', 'freeze'].forEach(function (kind) {
      step('打开 ' + kind + ' 向导', function () {
        var c = M.aliveCultures(S.state)[0];
        if (kind === 'feed') CC.Wizards.feed(c.id);
        else if (kind === 'count') CC.Wizards.count(c.id);
        else CC.Wizards.freeze(c.id);
        var m = modal();
        if (!m) throw new Error('没打开');
        var len = m.innerHTML.length;
        closeModal();
        return len + ' 字节';
      });
    });

    step('支原体检测记录', function () {
      CC.Wizards.mycoplasma([M.aliveCultures(S.state)[0].id]);
      var m = modal();
      if (m.innerHTML.indexOf('阴性') < 0) throw new Error('缺少结果选项');
      closeModal(); return 'ok';
    });
    step('移动器皿对话框', function () {
      CC.Wizards.moveContainer(S.state.containers[0].id);
      var m = modal();
      if (m.innerHTML.indexOf('第 1 层') < 0) throw new Error('缺少层选择');
      closeModal(); return 'ok';
    });
    step('培养基库存与配培养基', function () {
      CC.UI.mediumModal();
      var m = modal();
      if (m.innerHTML.indexOf('批次') < 0) throw new Error('库存表缺失');
      closeModal();
      CC.Wizards.mediumForm();
      m = modal();
      if (m.innerHTML.indexOf('基础培养基') < 0) throw new Error('配方表单缺失');
      closeModal(); return 'ok';
    });
    step('耗材柜 / 废液桶 / 液氮罐', function () {
      CC.UI.cabinetModal(); if (!modal()) throw new Error('耗材柜没打开'); closeModal();
      CC.UI.wasteModal(); if (!modal()) throw new Error('废液桶没打开'); closeModal();
      CC.UI.freezerModal(); if (!modal()) throw new Error('液氮罐没打开'); closeModal();
      return 'ok';
    });
    step('使用指南', function () {
      CC.Shell.help();
      var m = modal();
      if (m.innerHTML.indexOf('一天的流程') < 0) throw new Error('指南内容缺失');
      closeModal(); return 'ok';
    });
    step('待办与警报中心', function () {
      CC.Shell.bell();
      var m = modal();
      if (!m) throw new Error('没打开');
      var len = m.innerHTML.length;
      closeModal(); return len + ' 字节';
    });

    step('执行一次换液', function () {
      var c = M.aliveCultures(S.state)[0];
      var before = c.nutrition;
      var f = S.state.counters.feeds;
      CC.Actions.feed([c.id], {});
      if (S.state.counters.feeds !== f + 1) throw new Error('换液计数没增加');
      if (M.culture(S.state, c.id).nutrition !== 1) throw new Error('营养没恢复');
      return '营养 ' + (before * 100).toFixed(0) + '% -> 100%';
    });
    step('执行一次细胞计数', function () {
      var c = M.aliveCultures(S.state)[0];
      var n = S.state.counters.counts;
      CC.Actions.count(c.id, { cellsPerMl: 8e5, volumeMl: 12, viability: 95 });
      if (S.state.counters.counts !== n + 1) throw new Error('计数没记录');
      return '记录 ' + M.culture(S.state, c.id).cells.toExponential(2) + ' 细胞';
    });
    step('时间推进后细胞在生长', function () {
      var c = M.aliveCultures(S.state).filter(function (x) { return SIM.confluence(x) < 0.6; })[0];
      if (!c) throw new Error('找不到未长满的培养物');
      var n0 = c.cells;
      SIM.fastForward(24);
      var n1 = M.culture(S.state, c.id).cells;
      if (!(n1 > n0)) throw new Error('24 小时后没有增长: ' + n0 + ' -> ' + n1);
      return '汇合度 ' + (SIM.confluence(M.culture(S.state, c.id)) * 100).toFixed(0) + '%，细胞 ' +
        (n0 / 1e6).toFixed(2) + 'M -> ' + (n1 / 1e6).toFixed(2) + 'M';
    });
    step('存档导出与再导入', function () {
      var json = S.exportJSON();
      var before = S.state.cultures.length;
      var r = S.importJSON(json);
      if (!r.ok) throw new Error('导入失败 ' + r.error);
      if (S.state.cultures.length !== before) throw new Error('数量不一致');
      return (json.length / 1024).toFixed(0) + ' KB 往返一致';
    });
    step('夜晚主题可切换', function () {
      S.state.settings.theme = 'night'; CC.applyTheme();
      var isNight = document.body.classList.contains('theme-night');
      CC.Shell.go('lab');
      var ok = q('#screen').innerHTML.indexOf('渲染出错') < 0;
      S.state.settings.theme = 'day'; CC.applyTheme();
      if (!isNight || !ok) throw new Error('夜主题异常');
      return '白天/夜晚都正常';
    });
    step('屏幕上点一次按钮只触发一次（监听器不累积）', function () {
      /* 先反复重渲染几次，模拟时间流逝 */
      for (var i = 0; i < 6; i++) { CC.Shell.go('incubator', { unit: 'inc-a' }); CC.Shell.renderNow(true); }
      var card = q('#screen .vessel-card:not(.empty)');
      if (!card) throw new Error('培养箱里没有器皿卡片');
      var btn = q('button[data-act="passage"]', card);
      if (!btn) throw new Error('卡片上没有传代按钮');
      TOASTS.length = 0;
      click(btn);
      var open = qa('#modal-root .modal').length;
      CC.W.closeAllModals();
      if (open !== 1) throw new Error('点一次却打开了 ' + open + ' 个弹窗（监听器重复绑定）');
      /* 顺带验证顶部导航也只会切换一次 */
      var nav = q('[data-screen="lab"]');
      click(nav);
      var labOpen = qa('#screen .room-wrap').length;
      if (labOpen !== 1) throw new Error('导航点击异常，实验室面板 ' + labOpen + ' 个');
      return '重渲染 6 次后仍只触发 1 次';
    });

/* ══════ 本轮新增功能的验收 ══════ */

    step('★ 培养基下拉框真的有选项（曾因数据形状搞错而空白）', function () {
      var c = M.aliveCultures(S.state)[0];
      CC.Wizards.feed(c.id);
      var m = modal();
      var sel = q('[data-f="medium"]', m);
      if (!sel) throw new Error('找不到培养基下拉框');
      var opts = qa('option', sel);
      if (opts.length < 10) throw new Error('选项太少: ' + opts.length);
      var bad = opts.filter(function (o) { return !o.value || o.value === 'undefined'; });
      if (bad.length) throw new Error(bad.length + ' 个选项的 value 是空的');
      var groups = qa('optgroup', sel).length;
      var txt = opts.slice(0, 3).map(function (o) { return o.textContent.slice(0, 12); }).join(' / ');
      closeModal();
      return opts.length + ' 个选项 / ' + groups + ' 个分组：' + txt;
    });

    step('★ 复苏向导里选中的器皿会高亮并显示已选', function () {
      CC.Wizards.thaw(S.state.vials[0].id);
      var m = modal();
      var on = q('.pick.on[data-vessel]', m);
      if (!on) throw new Error('没有器皿处于选中态');
      if (m.innerHTML.indexOf('已选：') < 0) throw new Error('没有显示已选器皿');
      var chosen = on.getAttribute('data-vessel');
      var other = qa('[data-vessel]', m).filter(function (b) { return b.getAttribute('data-vessel') !== chosen; })[0];
      if (!other) throw new Error('没有第二个器皿可选');
      click(other);
      m = modal();
      var on2 = q('.pick.on[data-vessel]', m);
      if (!on2 || on2.getAttribute('data-vessel') === chosen) throw new Error('高亮没有跟着切换');
      var name = txt(q('.pick.on .p-name', m));
      closeModal();
      return '高亮可切换，已选：' + name;
    });

    step('★ 培养基配方编辑器：能创建并出现在下拉框里', function () {
      var before = CC.Registry.customMedia().length;
      CC.Wizards.mediumForm();
      var m = modal();
      var nameInp = q('[data-f="name"]', m);
      if (!nameInp) throw new Error('没有名称输入框');
      nameInp.value = 'E2E 测试培养基';
      nameInp.dispatchEvent(new Event('input', { bubbles: true }));
      m = modal();
      if (m.innerHTML.indexOf('估算成本') < 0) throw new Error('没有配方预览');
      click(q('[data-save]', m));
      var after = CC.Registry.customMedia().length;
      if (after !== before + 1) throw new Error('配方没有创建：' + before + ' -> ' + after);
      var rec = CC.Registry.customMedia()[after - 1];
      var selHtml = CC.W.mediaSelect(rec.id);
      if (selHtml.indexOf(rec.name) < 0) throw new Error('新配方没有出现在下拉框里');
      var med = CC.Registry.medium(rec.id);
      if (!med || med.name !== rec.name) throw new Error('配方无法解析');
      return rec.name + ' ｜ ' + med.composition + ' ｜ ' + (String.fromCharCode(36) + CC.Util.round(med.costPerMl, 4)) + '/mL';
    });

    step('★ 自定义细胞系 + 分支（iPSC 下面派生一个克隆）', function () {
      var beforeLines = S.state.lines.length;
      CC.LineEditor.open({ parentLineId: 'ipsc' });
      var m = modal();
      var nameInp = q('[data-f="name"]', m);
      if (!nameInp) throw new Error('编辑器没打开');
      nameInp.value = 'E2E-iPSC 克隆';
      nameInp.dispatchEvent(new Event('input', { bubbles: true }));
      m = modal();
      click(q('[data-rand]', m));
      m = modal();
      if (m.innerHTML.indexOf('随机') < 0) throw new Error('缺少随机形象按钮');
      click(q('[data-save]', m));
      if (S.state.lines.length !== beforeLines + 1) throw new Error('细胞系没有创建');
      var rec = S.state.lines[S.state.lines.length - 1];
      if (rec.parentLineId !== 'ipsc') throw new Error('没有挂到 iPSC 下面，实际 ' + rec.parentLineId);
      if (!rec.color || !rec.morphology || !rec.accessory) throw new Error('形象字段不完整');
      var kids = M.branchCount(S.state, 'ipsc');
      return rec.name + ' 挂到 iPSC，形象 ' + rec.morphology + '/' + rec.color + '/' + rec.accessory +
        '，iPSC 现有 ' + kids + ' 个分支';
    });

    step('★ 同一块孔板里放不同的细胞系', function () {
      var st0 = S.state;
      var plate0 = st0.containers.filter(function (c) { return CC.Data.vesselById(c.typeId).kind === 'plate'; })[0];
      var demoLines = '';
      if (plate0) {
        var s0 = CC.Actions.plateStatus(plate0.id);
        demoLines = s0.lines.map(function (x) { return x.line.name + 'x' + x.count; }).join('+');
      }
      var hela = M.aliveCultures(st0).filter(function (c) { return c.lineId === 'hela' && !c.wellId; })[0];
      var a549 = M.aliveCultures(st0).filter(function (c) { return c.lineId === 'a549' && !c.wellId; })[0];
      if (!hela || !a549) throw new Error('缺少 HeLa 或 A549 来源');
      var r1 = CC.Actions.addToPlate({
        typeId: 'plate-6', lineId: 'hela', sourceCultureId: hela.id,
        wells: ['A1', 'A2'], density: 2e4, mediumId: 'emem'
      });
      if (!r1.ok) throw new Error('铺 HeLa 失败: ' + r1.error);
      var r2 = CC.Actions.addToPlate({
        containerId: r1.container.id, lineId: 'a549', sourceCultureId: a549.id,
        wells: ['A3', 'B1'], density: 2e4, mediumId: 'f12k'
      });
      if (!r2.ok) throw new Error('铺 A549 失败: ' + r2.error);
      var s2 = CC.Actions.plateStatus(r1.container.id);
      if (!s2.mixed) throw new Error('板子上没有混合细胞系');
      if (s2.used !== 4) throw new Error('孔数不对: ' + s2.used);
      if (s2.lines.length !== 2) throw new Error('细胞系数量不对: ' + s2.lines.length);
      var r3 = CC.Actions.addToPlate({
        containerId: r1.container.id, lineId: 'hela', sourceCultureId: hela.id,
        wells: ['A1'], density: 2e4, mediumId: 'emem'
      });
      if (r3.ok) throw new Error('重复铺同一个孔竟然成功了');
      return '新建的板：' + s2.lines.map(function (x) { return x.line.name + 'x' + x.count + '孔'; }).join(' + ') +
        '；示例实验室原有的板：' + demoLines;
    });

    step('★ 手动修正实测值 + 锁定为实测值', function () {
      var c = M.aliveCultures(S.state).filter(function (x) { return !x.wellId; })[0];
      var beforeConf = SIM.confluence(c);
      var r = CC.Actions.editCulture(c.id, { confluence: 42, viability: 88, passage: 7, notes: 'E2E 手动修正' });
      if (!r.ok) throw new Error('修正失败');
      var after = SIM.confluence(M.culture(S.state, c.id));
      if (Math.abs(after - 0.42) > 0.01) throw new Error('汇合度没有写进去: ' + after);
      var cc = M.culture(S.state, c.id);
      if (cc.passage !== 7 || Math.round(cc.viability) !== 88) throw new Error('代次/活力没有写进去');
      if (!cc.lastEditedAt) throw new Error('没有记录修正时间');
      CC.Actions.editCulture(c.id, { locked: true });
      var n0 = M.culture(S.state, c.id).cells;
      SIM.fastForward(48);
      var n1 = M.culture(S.state, c.id).cells;
      if (n1 !== n0) throw new Error('锁定后仍然在模拟生长: ' + n0 + ' -> ' + n1);
      CC.Actions.editCulture(c.id, { locked: false });
      return '汇合度 ' + (beforeConf * 100).toFixed(0) + '% -> 42%，锁定后 48 小时细胞数不变';
    });

    step('★ 试剂目录：按真实货号或名称搜索', function () {
      if (!CC.Registry.hasReagentCatalog()) throw new Error('试剂目录没有加载');
      var n = CC.Data.REAGENTS.length;
      if (n < 120) throw new Error('目录太小: ' + n);
      var byCat = CC.Data.searchReagents('85850');
      if (!byCat.length) throw new Error('按货号 85850 搜不到 mTeSR1');
      var spaced = CC.Data.searchReagents('100 0013');
      var plain = CC.Data.searchReagents('1000013');
      if (!spaced.length || !plain.length) throw new Error('货号规范化搜索失败');
      if (spaced[0].id !== plain[0].id) throw new Error('三种写法命中的不是同一条');
      var byName = CC.Data.searchReagents('dmem');
      if (byName.length < 3) throw new Error('按名称搜索命中太少: ' + byName.length);
      var sera = CC.Data.searchReagents('', { category: 'serum' });
      if (!sera.length || sera.some(function (r) { return r.category !== 'serum'; })) throw new Error('类别筛选失效');
      CC.Wizards.reagentBrowser();
      var m = modal();
      if (!m) throw new Error('试剂浏览器没打开');
      var rows = qa('[data-use]', m).length;
      if (rows < 10) throw new Error('列表没渲染出来: ' + rows);
      closeModal();
      return n + ' 个产品；85850 -> ' + byCat[0].name + '；dmem 命中 ' + byName.length + ' 条；血清 ' + sera.length + ' 条';
    });

    step('★ 房间视图不做定时重渲染（悬停提示不会闪）', function () {
      CC.Shell.go('lab');
      if (CC.Screens.lab.live !== false) throw new Error('lab 屏幕仍标记为跟随定时器重渲染');
      var before = q('#screen .room-item');
      if (!before) throw new Error('房间没有家具');
      for (var i = 0; i < 5; i++) CC.Shell.tick();
      var after = q('#screen .room-item');
      if (after !== before) throw new Error('家具 DOM 被重建了（悬停会闪）');
      if (!q('#screen [data-live-badge]')) throw new Error('缺少可局部更新的徽标节点');
      if (!q('#screen [data-live-stat="cultures"]')) throw new Error('缺少可局部更新的统计节点');
      return '家具节点跨 5 次 tick 保持同一对象，徽标与统计可局部更新';
    });

    step('★ 孔板编排界面能打开并渲染孔位', function () {
      var plate = S.state.containers.filter(function (c) { return CC.Data.vesselById(c.typeId).kind === 'plate'; })[0];
      CC.Wizards.plateEditor(plate.id);
      var m = modal();
      if (!m) throw new Error('编排界面没打开');
      var wells = qa('[data-well]', m).length;
      if (wells < 6) throw new Error('孔位没渲染: ' + wells);
      if (m.innerHTML.indexOf('细胞系') < 0) throw new Error('缺少细胞系信息');
      closeModal();
      CC.Wizards.plateEditor();
      m = modal();
      if (qa('[data-plate]', m).length < 4) throw new Error('新建模式缺少板型选择');
      closeModal();
      return '已有板 ' + wells + ' 个孔位；新建模式板型可选';
    });

    step('★ 细胞系下拉框按母系分组（分支缩进）', function () {
      var html = CC.W.lineSelect('ipsc');
      if (html.indexOf('optgroup') < 0) throw new Error('没有分组');
      if (html.indexOf('↳') < 0) throw new Error('分支没有缩进标记');
      if (html.indexOf('T-iPSC') < 0) throw new Error('示例里的分支 T-iPSC 没有出现');
      var opts = (html.match(/<option/g) || []).length;
      return opts + ' 个选项，含分支缩进与分组';
    });

    step('★ 新增的 NPC 细胞系（HMC3 / 星形胶质）在目录里', function () {
      var need = ['hmc3', 'astroc', 'bv2', 'u87', 'pc12', 'nsc'];
      var missing = need.filter(function (id) { return !CC.Data.LINES[id]; });
      if (missing.length) throw new Error('缺少: ' + missing.join(', '));
      var total = CC.Data.LINE_LIST.length;
      if (total < 39) throw new Error('细胞系总数偏少: ' + total);
      var g = CC.Data.LINE_GROUPS.filter(function (x) { return x.id === 'neural'; })[0];
      if (!g || g.ids.length < 10) throw new Error('神经与胶质分组缺失或不完整');
      var hmc3 = CC.Data.LINES.hmc3;
      return total + ' 个细胞系；HMC3：' + hmc3.mediumId + ' + ' + hmc3.serumPct + '% ' + (hmc3.serumType || 'FBS') +
        '，BSL-' + hmc3.bsl + '；神经与胶质组 ' + g.ids.length + ' 系';
    });

    step('★ 默认行为符合"管理真实培养"的定位', function () {
      var set = S.state.settings;
      if (set.speed !== 1) throw new Error('默认速度不是实时(1x)，实际 ' + set.speed);
      if (set.contamination !== 'off') throw new Error('默认污染模拟不是关闭，实际 ' + set.contamination);
      if (set.simulateGrowth === false) throw new Error('默认关闭了生长模拟');
      var speeds = SIM.SPEEDS.map(function (s) { return s.label; });
      if (speeds.indexOf('实时') < 0) throw new Error('速度档里没有「实时」');
      return '默认 ' + set.speed + 'x 实时 · 污染模拟 ' + set.contamination + ' · 速度档：' + speeds.join('/');
    });

    step('数据完整性：没有"活着但器皿不存在"的孤儿培养物', function () {
      var orphans = M.aliveCultures(S.state).filter(function (c) {
        return !M.container(S.state, c.containerId);
      });
      if (orphans.length) throw new Error(orphans.length + ' 个孤儿培养物，例如 ' +
        orphans[0].id + ' 指向器皿 ' + orphans[0].containerId);
      return '0 个';
    });

    step('★ 孔位校验：6 孔板里塞不进 C2（曾经会留下一个空板）', function () {
      var before = S.state.containers.length;
      var r = CC.Actions.addToPlate({ typeId: 'plate-6', lineId: 'hela', wells: ['C2'], mediumId: 'emem' });
      if (r.ok) throw new Error('C2 竟然被接受了');
      if (S.state.containers.length !== before) throw new Error('失败后仍多出一个器皿（孤儿孔板）');
      var r2 = CC.Actions.addToPlate({ typeId: 'plate-6', lineId: 'hela', wells: ['A1', 'A1'], mediumId: 'emem' });
      if (r2.ok) throw new Error('同一个孔选两次竟然被接受了');
      return '非法孔位被拒且没留下空板';
    });

    step('★ 界面文字里不出现 undefined / NaN', function () {
      var bad = [];
      ['#screen', '#modal-root'].forEach(function (sel) {
        var el = q(sel);
        if (!el) return;
        var t = el.textContent || '';
        if (/undefined/.test(t)) bad.push(sel + ' 出现 undefined');
        if (/NaN/.test(t)) bad.push(sel + ' 出现 NaN');
      });
      if (bad.length) throw new Error(bad.join('；'));
      return '干净';
    });

    step('★ 器皿编号不会出现"6 孔 · 2孔"这种误读的标签', function () {
      var plates = S.state.containers.filter(function (c) {
        return CC.Data.vesselById(c.typeId).kind === 'plate';
      });
      plates.forEach(function (c) {
        if (/孔\s*·\s*\d+孔/.test(c.label)) throw new Error('标签会误读: ' + c.label);
      });
      return plates.length + ' 块板标签正常';
    });

    step('★ 每个弹窗的底部按钮都在弹窗里（不会被正文挤出去）', function () {
      var bad = [];
      CC.UI.openDetail(S.state.containers[0].id);
      var m = modal();
      if (m) {
        var f = m.querySelector(':scope > .modal-f');
        if (!f) bad.push('器皿详情：底部按钮不在弹窗内（正文有未闭合标签？）');
        else {
          var rf = f.getBoundingClientRect(), rm = m.getBoundingClientRect();
          if (rf.bottom > rm.bottom + 1) bad.push('器皿详情：底部按钮掉到弹窗外面 ' + Math.round(rf.bottom - rm.bottom) + 'px');
        }
        if (!m.querySelector(':scope > .modal-b')) bad.push('器皿详情：正文容器不是弹窗的直接子元素');
      } else bad.push('器皿详情没打开');
      closeModal();
      if (bad.length) throw new Error(bad.join('；'));
      return '详情弹窗底部按钮位置正常';
    });

    step('★ 试剂目录给出厂商产品页链接（联网入口）', function () {
      CC.Wizards.reagentBrowser();
      var m = modal();
      var links = qa('a[href^="https://"]', m).filter(function (a) { return a.getAttribute('target') === '_blank'; });
      if (!links.length) throw new Error('一个外链都没有');
      var bad = links.filter(function (a) { return !/^https:\/\/[a-z0-9.-]+\//i.test(a.getAttribute('href')); });
      if (bad.length) throw new Error('链接格式不对: ' + bad[0].getAttribute('href'));
      var n = links.length;
      closeModal();
      return n + ' 个外链，域名合法';
    });

    step('全程没有未捕获的 JS 错误', function () {
      if (ERRORS.length) throw new Error(ERRORS.length + ' 个: ' + ERRORS.slice(0, 4).join(' | '));
      return '0 个';
    });

    var pass = LOG.filter(function (l) { return l.indexOf('PASS') === 0; }).length;
    var fail = LOG.filter(function (l) { return l.indexOf('FAIL') === 0; }).length;
    var pre = document.createElement('pre');
    pre.id = 'e2e-result';
    pre.textContent = '===E2E===' + NL + LOG.join(NL) + NL + '===E2E_SUMMARY=== ' + pass + ' passed, ' + fail + ' failed';
    document.body.appendChild(pre);
  }
})();
