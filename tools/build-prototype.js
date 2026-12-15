/* 把 cell-cottage 打包成一个可双击打开的单文件交互原型。
 * 用法：node tools/build-prototype.js
 * 输出：项目根/细胞小屋-交互原型.html 与外层根同名文件。
 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const outer = path.resolve(root, '..');
const outName = '细胞小屋-交互原型.html';

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

let html = read('index.html');

/* 1) 去掉 manifest，占位插入三段样式（含桌面布局） */
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
const styles = ['css/notebook.css', 'css/room.css', 'css/desktop.css']
  .map(function (rel, i) {
    return '<style data-source="' + rel + '">\n' + read(rel).replace(/<\/style/gi, '<\\/style') + '\n</style>';
  }).join('\n');
html = html.replace(/\s*<link rel="stylesheet" href="css\/notebook\.css">\s*<link rel="stylesheet" href="css\/room\.css">/, '\n' + styles);

/* 2) 所有本地 script 内联，顺序保持不变 */
html = html.replace(/<script src="([^"]+)"><\/script>/g, function (_m, src) {
  const code = read(src).replace(/<\/script/gi, '<\\/script');
  return '<script data-source="' + src + '">\n' + code + '\n</script>';
});

/* 3) 移除原来的启动脚本，换成原型引导 */
html = html.replace(/\s*<script>\s*\(function \(\) \{\s*function boot\(\)[\s\S]*?<\/script>\s*<\/body>/, '\n</body>');

const boot = `
<script>
/* ── 单文件原型引导 ── */
(function () {
  var KEY = 'cell-cottage.prototype.v1';
  try {
    /* 用独立存档，不碰正式版数据 */
    NB.Store.KEY = KEY;
    NB.Store.BACKUP_KEY = KEY + '.bak';

    var realInit = NB.Store.init;
    NB.Store.init = function (adapter) {
      var seed = JSON.stringify(NB.Data.demoState());
      return realInit.call(NB.Store, {
        get: function (k) {
          var v = null;
          try { v = adapter.get(k); } catch (e) {}
          return v || (k === NB.Store.KEY ? seed : null);
        },
        set: function (k, v) {
          try { adapter.set(k, v); } catch (e) {}
        }
      });
    };

    /* 宽屏时左侧导航带品牌与原型重置入口 */
    var origTabbar = NB.UI.tabbar;
    NB.UI.tabbar = function (active) {
      var out = origTabbar(active);
      var brand = '<div class="proto-brand"><span class="proto-mark">' +
        NB.UI.icon('flask', 22) + '</span><div><b>细胞小屋</b><small>细胞培养手账 · 桌面原型</small></div></div>';
      out = out.replace('<nav class="tabbar"', '<nav class="tabbar" data-proto="1"');
      out = out.replace(/(<nav[^>]*>)/, '$1' + brand);
      out = out.replace('</nav>', '<button type="button" class="proto-reset" id="proto-reset">' +
        NB.UI.icon('refresh', 16) + '重置示例数据</button>' +
        '<div class="proto-foot">离线单文件 · 示例数据<br>操作会保存在这个浏览器里</div></nav>');
      return out;
    };

    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('#proto-reset') : null;
      if (!btn) return;
      if (!confirm('重置为示例数据？你在原型里新增或修改的记录会被替换。')) return;
      NB.Store.state = NB.Data.demoState();
      NB.Store.save();
      if (location.hash !== '#/today') location.hash = '#/today';
      NB.App.render();
      NB.U.toast('已重置为示例数据');
    });
  } catch (e) {
    console.error(e);
  }

  function boot() {
    try {
      NB.App.init();
    } catch (err) {
      console.error(err);
      document.getElementById('app').innerHTML =
        '<div class="page"><div class="empty empty--tall"><h3>没能打开原型</h3><p>' +
        String(err && err.message || err).replace(/</g, '&lt;') +
        '</p><button class="btn btn--primary" onclick="location.reload()">重试</button></div></div>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
</script>
`;

html = html.replace('</body>', boot + '</body>');
html = html.replace(/<title>[^<]*<\/title>/, '<title>细胞小屋 · 桌面交互原型</title>');
html = html.replace(/<meta name="description"[^>]*>/, '<meta name="description" content="细胞小屋 · 离线单文件交互原型：记录你做过什么，按自己的节奏提醒，看看真实数据。">');

const outPath = path.join(root, outName);
const outerPath = path.join(outer, outName);
fs.writeFileSync(outPath, html, 'utf8');
try { fs.writeFileSync(outerPath, html, 'utf8'); } catch (e) { console.warn('没有写成外层副本：' + e.message); }

console.log('已生成 ' + outPath + '（' + Buffer.byteLength(html, 'utf8') + ' 字节）');
console.log('兼容副本 ' + outerPath);
