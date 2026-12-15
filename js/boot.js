/* 细胞小屋 · 启动流程 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W;

  var STEPS = [
    { p: 8, t: '正在检查设备与试剂…', fn: function () { } },
    { p: 22, t: '正在读取存档…', fn: function () { S.init(); } },
    { p: 32, t: '正在准备示例实验室…', fn: function () {
        var wantDemo = /(^|[?&])demo(=|&|$)/.test(location.search) || /demo/.test(location.hash);
        var hasSave = !!U.storage.get(M.SAVE_KEY);
        if (wantDemo && (!hasSave || /(^|[?&])demo=force/.test(location.search))) {
          try { var r = CC.Demo.build(); isFresh = false; demoBuilt = r; }
          catch (e) { console.error('[demo]', e); }
        }
      } },
    { p: 42, t: '正在打开液氮罐…', fn: function () { } },
    { p: 58, t: '正在恢复培养箱温度…', fn: function () { } },
    { p: 76, t: '正在补算离线期间的生长…', fn: function () { bootReport = SIM.catchUp(); } },
    { p: 90, t: '正在摆放器皿…', fn: function () { CC.Stats.sample(); } },
    { p: 100, t: '准备就绪', fn: function () { } }
  ];
  var bootReport = null;
  var isFresh = false;
  var demoBuilt = null;

  function setProgress(p, t) {
    var bar = U.$('#boot-bar-fill'), st = U.$('#boot-status');
    if (bar) bar.style.width = p + '%';
    if (st && t) st.textContent = t;
  }

  function run() {
    var i = 0;
    var art = U.$('#boot-art');
    if (art && CC.W.art) art.innerHTML = CC.W.art.mascot({ size: 148, mood: 'happy' });

    function next() {
      if (i >= STEPS.length) return finish();
      var s = STEPS[i++];
      setProgress(s.p, s.t);
      try { s.fn(); } catch (e) { console.error('[boot]', s.t, e); }
      setTimeout(next, 130);
    }
    next();
  }

  /** 模块自检：任何一块没加载出来，就在界面上明确报出来，避免"看起来正常但某个功能全废" */
  function selfCheck() {
    var need = [
      ['Util', CC.Util], ['Data', CC.Data], ['Model', CC.Model], ['Store', CC.Store],
      ['Sim', CC.Sim], ['Actions', CC.Actions], ['Stats', CC.Stats],
      ['Art.cells', CC.Art && CC.Art.cells], ['Art.vessels', CC.Art && CC.Art.vessels],
      ['Art.room', CC.Art && CC.Art.room], ['Art.ui', CC.Art && CC.Art.ui],
      ['W', CC.W], ['Shell', CC.Shell], ['Screens', CC.Screens], ['Wizards', CC.Wizards], ['UI', CC.UI]
    ];
    var missing = need.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; });
    if (missing.length) {
      console.error('[自检] 以下模块没有加载成功：' + missing.join(', '));
      var bar = U.$('#boot-status');
      if (bar) bar.textContent = '⚠ 模块加载失败：' + missing.join('、');
      return missing;
    }
    var errs = U.$('#boot-status');
    if (errs) errs.textContent = '一切就绪';
    return [];
  }

  function finish() {
    CC.applyTheme();
    var missing = selfCheck();
    CC.Shell.init();
    setTimeout(function () {
      var veil = U.$('#boot-veil');
      if (veil) { veil.style.transition = 'opacity .45s ease'; veil.style.opacity = '0'; setTimeout(function () { veil.hidden = true; }, 480); }
      var app = U.$('#app');
      if (app) app.hidden = false;
      afterBoot();
    }, 240);
  }

  function afterBoot() {
    var st = S.state;

    /* 离线报告 */
    if (bootReport && bootReport.hours > 0.05) {
      var evs = bootReport.events || [];
      var realH = bootReport.offlineRealH || 0;
      if (realH > 0.02) {
        var body = '<div class="flex center gap8 wrap mb12">' +
          W.pill('离线 ' + U.fmtDur(realH), 'blue', 'clock') +
          W.pill('补算 ' + U.fmtDur(bootReport.offlineSimH), 'teal', 'fast') +
          (bootReport.capped ? W.pill('已封顶 96 小时', 'yellow', 'info') : '') + '</div>';
        body += '<p class="small" style="line-height:1.8">你不在的时候，细胞们自己长了一会儿。</p>';
        if (evs.length) {
          body += '<div class="card flat tight mt10"><div class="col gap4">' + evs.slice(0, 10).map(function (e) {
            return '<div class="small" style="font-weight:600">' + (e.level === 'danger' ? '⚠ ' : e.level === 'warn' ? '! ' : '· ') + U.esc(e.text) + '</div>';
          }).join('') + '</div>' +
          (evs.length > 10 ? '<p class="small muted mt6">还有 ' + (evs.length - 10) + ' 条，见日志页。</p>' : '') + '</div>';
        } else {
          body += '<p class="small muted mt8">一切正常，没有需要特别注意的事。</p>';
        }
        W.modal({
          title: '欢迎回来', ico: 'clock', body: body, narrow: true,
          footer: '<button class="btn ghost" data-close="1" type="button">知道了</button>' +
            '<button class="btn" data-bell type="button">看待办</button>',
          onMount: function (a) { U.on(a.el, 'click', '[data-bell]', function () { a.close(); CC.Shell.bell(); }); }
        });
      }
    }

    /* 示例实验室 */
    if (demoBuilt) {
      W.toast('已载入示例实验室：' + demoBuilt.cultures + ' 份培养物 / ' + demoBuilt.vessels + ' 个器皿', 'good', 5200);
      setTimeout(function () {
        W.toast('时间按<b>实时</b>走（与现实同步）。想看生长过程，用顶栏把速度调到「快」或「很快」。', 'info', 7000);
      }, 1200);
    }

    /* 首次使用 */
    if (isFresh) {
      setTimeout(function () {
        W.modal({
          title: '欢迎来到细胞小屋', ico: 'heart', wide: true,
          body: '<div class="flex gap16 wrap center">' +
            '<div style="flex:0 0 170px" class="anim-bob">' + W.art.mascot({ size: 170, mood: 'wave' }) + '</div>' +
            '<div class="f1" style="min-width:260px">' +
            '<h3 style="font-size:20px">你的培养箱已经准备好了</h3>' +
            '<p class="small mt8" style="line-height:1.85">液氮罐里躺着 4 管细胞：<b>HeLa</b>、<b>A549</b>（贴壁）和 <b>Jurkat</b>（悬浮）。' +
            '先从复苏一管开始 —— 点下面的按钮，或者点房间里的液氮罐。</p>' +
            '<p class="small mt8" style="line-height:1.85">默认速度是 <b>1 秒 = 1 小时</b>。铺一块 T-25，大约 55 秒后它就会长到该传代的汇合度。' +
            '关掉窗口时时间会暂停补算，你的细胞不会在你睡觉的时候饿死。</p>' +
            '<div class="btn-row mt14">' +
            '<button class="btn green lg" data-start type="button">' + W.ico('thaw', 20) + '复苏第一管细胞</button>' +
            '<button class="btn ghost" data-help type="button">先看看使用指南</button>' +
            '</div></div></div>',
          footer: null,
          onMount: function (a) {
            U.on(a.el, 'click', '[data-start]', function () { a.close(); CC.Wizards.thaw(); });
            U.on(a.el, 'click', '[data-help]', function () { a.close(); CC.Shell.help(); });
          }
        });
      }, 420);
    }
  }

  /* 记录初次运行 */
  var origInit = S.init;
  S.init = function () {
    var had = !!U.storage.get(M.SAVE_KEY);
    var st = origInit.call(S);
    isFresh = !had;
    return st;
  };

  /* 端到端测试：加 ?e2e=1 时自动挂载 tools/e2e.js（只在测试时生效，正常使用完全不受影响） */
  if (/(^|[?&])e2e(=|&|$)/.test(location.search)) {
    try {
      var _s = document.createElement('script');
      _s.src = 'tools/e2e.js';
      document.body.appendChild(_s);
    } catch (e) { console.error('[e2e] 无法加载测试脚本', e); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  /* 退出前保存 */
  window.addEventListener('beforeunload', function () { try { SIM.touch(); S.save(true); } catch (e) { } });
  window.addEventListener('visibilitychange', function () { if (document.hidden) { try { SIM.touch(); S.save(true); } catch (e) { } } });

  /* 暴露给调试 */
  window.CC_BOOT_REPORT = function () { return bootReport; };
})();
