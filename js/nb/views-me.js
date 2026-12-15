/* 细胞小屋 · 手账版 — 我的 / 设置 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views = NB.Views || {};

  Views.me = function () {
    var p = S.state.profile;
    var b = U.bridge();
    var notif = '网页版：提醒显示在页面顶部';
    if (U.isApp()) notif = 'App：每天 ' + S.state.settings.dailyReminder.time + ' 推送一次摘要';
    var counts = {
      cultures: S.state.cultures.filter(function (c) { return c.status === 'active'; }).length,
      entries: S.state.entries.length,
      days: Object.keys(S.state.summaries).length,
      lines: 0
    };

    var html = '<div class="page page--me">' +
      '<div class="me-head"><span class="me-ava">' + U.esc(U.initial(p.name || '我')) + '</span>' +
      '<div class="me-info"><h1>' + U.esc(p.name || '还没有署名') + '</h1>' +
      '<p>' + U.esc([p.role, p.lab].filter(Boolean).join(' · ') || '细胞小屋') + '</p>' +
      '<div class="me-fields">' + ((p.fields && p.fields.length) ? p.fields.map(function (f) { return '<span class="tag">' + U.esc(f) + '</span>'; }).join('') : '<span class="tag">研究方向未填</span>') + '</div></div>' +
      '<button class="icon-btn" data-edit-profile>' + UI.icon('edit', 19) + '</button></div>' +
      '<div class="me-counts"><div><b>' + counts.cultures + '</b><span>在养</span></div><div><b>' + counts.entries + '</b><span>记录</span></div><div><b>' + counts.days + '</b><span>天手记</span></div></div>' +

      '<section class="menu-group"><h3>提醒</h3>' +
      '<button class="menu-row" data-daily>' + UI.icon('sun', 19) + '<span><b>每日提醒</b><small>' + notif + '</small></span>' +
      '<span class="menu-val">' + (S.state.settings.dailyReminder.enabled ? S.state.settings.dailyReminder.time : '关闭') + '</span>' + UI.icon('chevron-right', 17) + '</button>' +
      '<button class="menu-row" data-notif-perm>' + UI.icon('alert', 19) + '<span><b>通知权限</b><small>安卓端需要允许通知，提醒才会出现</small></span>' + UI.icon('chevron-right', 17) + '</button>' +
      '</section>' +

      '<section class="menu-group"><h3>实验管理</h3>' +
      '<button class="menu-row" data-projects>' + UI.icon('book', 19) + '<span><b>课题 / 项目</b><small>不同方向分开记；培养物可以挂在课题下</small></span>' +
      '<span class="menu-val">' + Data.projects().length + ' 个</span>' + UI.icon('chevron-right', 17) + '</button>' +
      '<a class="menu-row" href="#/library/vials">' + UI.icon('snowflake', 19) + '<span><b>液氮冻存管</b><small>库存、位置与复苏扣减</small></span>' +
      '<span class="menu-val">' + Data.availableVials().reduce(function (n, v) { return n + (Number(v.count) || 0); }, 0) + ' 管</span>' + UI.icon('chevron-right', 17) + '</a>' +
      '</section>' +

      '<section class="menu-group"><h3>看一看</h3>' +
      '<a class="menu-row" href="#/library/lines">' + UI.icon('dna', 19) + '<span><b>细胞系图鉴</b><small>39 个常用系，按组织与生长方式分</small></span>' + UI.icon('chevron-right', 17) + '</a>' +
      '<a class="menu-row" href="#/library/protocols">' + UI.icon('book', 19) + '<span><b>实验流程</b><small>传代、换液、冻存、复苏、计数、支原体</small></span>' + UI.icon('chevron-right', 17) + '</a>' +
      '<a class="menu-row" href="#/library/reagents">' + UI.icon('flask', 19) + '<span><b>试剂速查</b><small>154 个常用产品与货号</small></span>' + UI.icon('chevron-right', 17) + '</a>' +
      '</section>' +

      '<section class="menu-group"><h3>数据</h3>' +
      '<button class="menu-row" data-export>' + UI.icon('download', 19) + '<span><b>导出备份</b><small>一个 JSON 文件，包含全部记录</small></span>' + UI.icon('chevron-right', 17) + '</button>' +
      '<button class="menu-row" data-import>' + UI.icon('upload', 19) + '<span><b>导入 / 恢复</b><small>支持从旧版或别的手账导入</small></span>' + UI.icon('chevron-right', 17) + '</button>' +
      '<button class="menu-row" data-demo>' + UI.icon('star', 19) + '<span><b>示例手账</b><small>看看完整的样子，可随时清掉</small></span>' + UI.icon('chevron-right', 17) + '</button>' +
      '<button class="menu-row menu-row--danger" data-reset>' + UI.icon('trash', 19) + '<span><b>清空全部</b><small>会删除所有培养物与记录</small></span>' + UI.icon('chevron-right', 17) + '</button>' +
      '</section>' +

      '<section class="menu-group"><h3>关于</h3>' +
      '<div class="about-card">' +
      '<div class="about-brand">' + UI.icon('flask', 22) + '<b>细胞小屋</b><span>手账版 v4.0</span></div>' +
      '<p>做给每天要养细胞的人。记录只保存在这台设备上，不上传、不联网、不预测细胞状态。提醒只是根据你上次做的事和设定的间隔来排，不替代你的判断。</p>' +
      '<p class="muted">换液、传代、观察、计数、冻存、复苏、加药、转染、染色、收样、支原体检测——不同方向的人可以用同一本手账，各记各的。</p>' +
      '</div></section>' +
      '<div class="page-end">— 细胞小屋 · 手账版 —</div></div>';

    return {
      html: html,
      mount: function (root) {
        U.on(root, 'click', function (e) {
          if (e.target.closest('[data-edit-profile]')) { editProfile(); return; }
          if (e.target.closest('[data-daily]')) { editDaily(); return; }
          if (e.target.closest('[data-notif-perm]')) { requestNotif(); return; }
          if (e.target.closest('[data-projects]')) { openProjects(); return; }
          if (e.target.closest('[data-export]')) { doExport(); return; }
          if (e.target.closest('[data-import]')) { doImport(); return; }
          if (e.target.closest('[data-demo]')) { demoMenu(); return; }
          if (e.target.closest('[data-reset]')) {
            UI.confirm({ title: '清空全部数据？', text: '所有培养物、记录和提醒都会被删除，无法撤销。建议先导出备份。', ok: '清空', danger: true })
              .then(function (yes) {
                if (!yes) return;
                S.reset();
                U.toast('已清空');
                NB.App.onboard(true);
              });
          }
        });
      }
    };
  };

  function openProjects() {
    var list = Data.projects();
    var body = (list.length ? '<div class="project-list">' + list.map(function (p) {
      var n = Data.activeCultures().filter(function (c) { return c.projectId === p.id; }).length;
      return '<button class="picker-row" data-edit-project="' + p.id + '">' +
        '<span class="proj-dot" style="background:' + (p.color || '#2F8F83') + '"></span>' +
        '<span class="picker-main"><b>' + U.esc(p.name) + '</b><small>' + n + ' 个在养' + (p.note ? ' · ' + U.esc(U.trunc(p.note, 26)) : '') + '</small></span>' +
        UI.icon('chevron-right', 16) + '</button>';
    }).join('') + '</div>' : '<div class="picker-empty">还没有课题。<br>给这一批实验起个名字，之后就能分开看。</div>') +
      '<button class="btn btn--primary btn--block" data-new-project style="margin-top:12px">+ 新建课题</button>';
    var s = UI.sheet({ title: '课题 / 项目', sub: '培养物可以挂在课题下，也可以留空', body: body, tall: true });
    U.on(s.root, 'click', function (e) {
      var row = e.target.closest('[data-edit-project]');
      if (row) {
        var p = Data.project(row.getAttribute('data-edit-project'));
        s.close();
        setTimeout(function () { F.openProject({ project: p }); }, 180);
        return;
      }
      if (e.target.closest('[data-new-project]')) {
        s.close();
        setTimeout(function () { F.openProject({}); }, 180);
      }
    });
  }

  function editProfile() {
    var p = S.state.profile;
    var body = '<div class="profile-form">' +
      UI.field({ label: '怎么称呼', name: 'name', value: p.name, placeholder: '比如 林知遥' }) +
      UI.field({ label: '实验室 / 课题组（可选）', name: 'lab', value: p.lab, placeholder: '比如 细胞信号实验室' }) +
      UI.field({ label: '身份', name: 'role', type: 'select', options: ['博士生', '硕士生', '博后', '技术员', 'PI', '其他'].map(function (x) { return '<option' + (p.role === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') }) +
      UI.field({ label: '研究方向', name: 'fields', value: (p.fields || []).join('、'), placeholder: '如：肿瘤、神经、类器官（用顿号分隔）', hint: '方向不同也能共用：手账只记你做过什么，不规定你该做什么。' }) +
      UI.field({ label: '默认器皿', name: 'defaultVessel', type: 'select', options: Data.vessels().map(function (v) { return '<option value="' + v.id + '"' + (S.state.settings.defaultVessel === v.id ? ' selected' : '') + '>' + U.esc(v.name) + '</option>'; }).join('') }) +
      '</div>';
    F.formSheet({
      title: '我的档案',
      body: body,
      submitLabel: '保存',
      onSubmit: function (form) {
        var v = F.data(form);
        p.name = (v.name || '').trim();
        p.lab = (v.lab || '').trim();
        p.role = v.role || '博士生';
        p.fields = String(v.fields || '').split(/[、,，\s]+/).filter(Boolean);
        S.state.settings.defaultVessel = v.defaultVessel || 'flask-t25';
        S.save();
        NB.App.render();
        U.toast('已保存', { kind: 'ok' });
      }
    });
  }

  function editDaily() {
    var d = S.state.settings.dailyReminder;
    var body = '<div class="daily-form">' +
      UI.switchRow({ label: '每天提醒我看一眼', name: 'enabled', hint: '只推送一句摘要，不预测细胞状态', checked: d.enabled }) +
      UI.field({ label: '提醒时间', name: 'time', type: 'time', value: d.time || '09:30' }) +
      '<p class="muted">App 会在这个时候发一条通知，例如「今天 2 件该做：A549 换液、HeLa 观察」。网页版打开时会在顶部显示。</p>' +
      '</div>';
    F.formSheet({
      title: '每日提醒',
      body: body,
      submitLabel: '保存',
      onSubmit: function (form) {
        var v = F.data(form);
        d.enabled = v.enabled === 'on';
        d.time = v.time || '09:30';
        S.save();
        NB.App.syncReminder();
        NB.App.render();
        U.toast(d.enabled ? '每天 ' + d.time + ' 见' : '已关闭每日提醒', { kind: 'ok' });
      }
    });
  }

  function requestNotif() {
    var b = U.bridge();
    if (b && b.requestNotificationPermission) {
      try { b.requestNotificationPermission(); } catch (e) {}
      U.toast('已请求通知权限');
    } else if (window.Notification && Notification.requestPermission) {
      Notification.requestPermission().then(function (r) { U.toast('通知权限：' + r); });
    } else {
      U.toast('浏览器不支持系统通知，App 版可在系统设置里开启', { kind: 'bad' });
    }
  }

  function doExport() {
    var f = S.exportFile();
    if (U.saveFile(f.name, f.text, 'application/json')) U.toast('备份已导出', { kind: 'ok' });
    else U.toast('导出失败，试试复制备份', { kind: 'bad' });
  }

  function doImport() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) { input.remove(); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        var parsed = null;
        try { parsed = JSON.parse(text); } catch (e) {}
        var n = parsed && parsed.data ? parsed.data : parsed;
        var summary = n && n.cultures ? ('包含 ' + (n.cultures.length || 0) + ' 个培养物、' + ((n.entries || []).length || 0) + ' 条记录。') : '文件已读取。';
        UI.confirm({ title: '导入这份备份？', text: summary + ' 导入会覆盖当前数据；覆盖前会先留一份本机备份。', ok: '覆盖导入', danger: true }).then(function (yes) {
          if (!yes) return;
          if (S.preview) S.preview = false;
          var r = S.importText(text, { mode: 'replace' });
          input.remove();
          if (!r.ok) { U.toast(r.error || '导入失败', { kind: 'bad' }); return; }
          U.toast('已导入', { kind: 'ok' });
          NB.App.render();
        });
      };
      reader.readAsText(file);
    });
    input.click();
  }

  function demoMenu() {
    var hasDemo = !!Data.demoState && S.state.cultures.some(function (c) { return c.demo; });
    UI.actions('示例手账', [
      { label: hasDemo ? '清除示例数据' : '载入示例手账', value: 'toggle', icon: hasDemo ? 'trash' : 'star' }
    ]).then(function (v) {
      if (v !== 'toggle') return;
      if (hasDemo) {
        UI.confirm({ title: '清除示例数据？', text: '只会删除带「示例」标记的培养物、记录、冻存管和提醒，你自己记的内容不会动。', ok: '清除示例' }).then(function (yes) {
          if (!yes) return;
          Data.clearDemo();
          U.toast('示例已清除');
          NB.App.render();
        });
      } else {
        UI.confirm({ title: '载入示例手账？', text: '示例会替换当前全部手账数据（不是追加）。载入前会先留一份本机备份；重要数据建议先导出。', ok: '替换并载入', danger: true }).then(function (yes) {
          if (!yes) return;
          Data.loadDemo();
          U.toast('示例已载入', { kind: 'ok' });
          NB.App.render();
        });
      }
    });
  }
})();
