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
      return rec.name + ' ｜ ' + med.composition + ' ｜ $' + CC.Util.round(med.costPerMl, 4) + '/mL';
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
