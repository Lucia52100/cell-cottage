/* 用 Chrome DevTools Protocol 在真实 390×844 视口截图（headless 最小窗口会截断）。
   用法：node tools/shot.js "<baseUrl>" "<outDir>" today,cultures,culture/demo-hela,journal,stats,me
*/
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const baseUrl = process.argv[2] || 'file:///F:/codexproject/cell-cottage/cell-cottage/index.html?demo=1';
const outDir = process.argv[3] || path.join(__dirname, '..', '..', 'shots');
const pages = (process.argv[4] || 'today').split(',').map(s => s.trim()).filter(Boolean);

fs.mkdirSync(outDir, { recursive: true });

function getJson(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(new Error(data)); } });
    });
    req.on('error', reject);
    req.end();
  });
}

async function waitPort() {
  for (let i = 0; i < 80; i++) {
    try { return await getJson(`http://127.0.0.1:${PORT}/json/version`); }
    catch (e) { await new Promise(r => setTimeout(r, 150)); }
  }
  throw new Error('Chrome 调试端口未就绪');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    let id = 0;
    const listeners = [];
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const mid = ++id;
          pending.set(mid, { res, rej });
          ws.send(JSON.stringify({ id: mid, method, params }));
        });
      },
      on(fn) { listeners.push(fn); },
      close() { try { ws.close(); } catch (e) {} }
    });
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
      } else if (msg.method) {
        listeners.forEach(fn => fn(msg));
      }
    };
    ws.onerror = e => reject(new Error('WebSocket error'));
  });
}

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(outDir, '.chrome-profile')}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--hide-scrollbars', '--allow-file-access-from-files', '--no-sandbox',
    'about:blank'
  ], { stdio: 'ignore' });

  const cleanup = () => { try { chrome.kill(); } catch (e) {} };
  process.on('exit', cleanup);

  try {
    await waitPort();
    const target = await getJson(`http://127.0.0.1:${PORT}/json/new?about:blank`, 'PUT');
    const cdp = await connect(target.webSocketDebuggerUrl);
    const logs = [];
    cdp.on(msg => {
      if (msg.method === 'Runtime.consoleAPICalled') {
        const t = msg.params.type;
        if (t === 'error' || t === 'warning') logs.push(t + ': ' + msg.params.args.map(a => a.value || a.description || '').join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        logs.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') logs.push('LOG: ' + msg.params.entry.text);
    });
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    const mobile = process.env.SHOT_MOBILE !== '0';
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: Number(process.env.SHOT_WIDTH) || 390,
      height: Number(process.env.SHOT_HEIGHT) || 844,
      deviceScaleFactor: 2, mobile: mobile,
      screenWidth: Number(process.env.SHOT_WIDTH) || 390,
      screenHeight: Number(process.env.SHOT_HEIGHT) || 844
    });
    if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

    for (const p of pages) {
      logs.length = 0;
      const url = baseUrl + '#/' + p;
      await cdp.send('Page.navigate', { url });
      await new Promise(r => setTimeout(r, 1100));
      const evalRes = await cdp.send('Runtime.evaluate', {
        expression: `(function(){return {w:innerWidth,h:innerHeight,app:document.querySelector('.app')?.offsetWidth,title:document.title,body:document.body.innerText.slice(0,200)}})()`,
        returnByValue: true
      });
      const info = evalRes.result.value;
      if (process.env.DEBUG_EXPR || process.env.FLOW) {
        const expression = process.env.FLOW ? fs.readFileSync(process.env.FLOW, 'utf8') : process.env.DEBUG_EXPR;
        const dbg = await cdp.send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true
        });
        console.log('[debug]', JSON.stringify(dbg.result.value, null, 1));
        await new Promise(r => setTimeout(r, 650));
      }
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const name = p.replace(/[\/\\?&=]+/g, '-') + '.png';
      fs.writeFileSync(path.join(outDir, name), Buffer.from(shot.data, 'base64'));
      console.log(`[shot] ${name}  ${info.w}x${info.h} app=${info.app}  ${info.title}`);
      if (logs.length) console.log('  ⚠ ' + logs.join('\n  ⚠ '));
    }
    cdp.close();
  } finally {
    cleanup();
  }
})().catch(err => { console.error(err); process.exit(1); });
