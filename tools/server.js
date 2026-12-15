/* 细胞小屋 · 可选的本地静态服务器（零依赖）
   用法： node tools/server.js [端口]
   只有在你想要一个正式的 http:// 源（例如打包成 Electron，或浏览器对 file:// 存储限制太严）时才需要。
   正常情况下直接双击 index.html 就能用。 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT = path.join(__dirname, '..');
const PORT = parseInt(process.argv[2], 10) || 8777;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const server = http.createServer(function (req, res) {
  let p;
  try { p = decodeURIComponent(url.parse(req.url).pathname); }
  catch (e) { p = '/'; }
  if (p === '/' || p === '') p = '/index.html';

  const target = path.join(ROOT, path.normalize(p).replace(/^([/\\])+/, ''));
  /* 目录穿越保护 */
  if (!target.startsWith(ROOT)) {
    res.writeHead(403); res.end('403 Forbidden'); return;
  }

  fs.stat(target, function (err, st) {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 找不到 ' + p);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(target).pipe(res);
  });
});

server.on('error', function (e) {
  if (e.code === 'EADDRINUSE') {
    console.error('\n  端口 ' + PORT + ' 已被占用。换一个端口试试：\n    node tools/server.js 8899\n');
  } else {
    console.error('\n  服务器启动失败：' + e.message + '\n');
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', function () {
  const u = 'http://127.0.0.1:' + PORT + '/';
  console.log('');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │  细胞小屋 · Cell Cottage 已启动              │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log('');
  console.log('  地址： ' + u);
  console.log('  根目录：' + ROOT);
  console.log('');
  console.log('  按 Ctrl+C 停止服务器。');
  console.log('');
  /* 尝试自动打开浏览器 */
  const { exec } = require('child_process');
  const cmd = process.platform === 'win32' ? 'start "" "' + u + '"'
    : process.platform === 'darwin' ? 'open "' + u + '"' : 'xdg-open "' + u + '"';
  exec(cmd, function () { });
});
