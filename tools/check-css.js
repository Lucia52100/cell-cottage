/* 粗略检查 JS 模板里的 class 是否在 notebook.css 中有定义 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'js', 'nb');
const css = fs.readFileSync(path.join(root, 'css', 'notebook.css'), 'utf8');
const map = {};
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js')) continue;
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of s.matchAll(/class="([^"]+)"/g)) {
    for (const raw of m[1].split(/\s+/)) {
      const t = raw.trim();
      if (!t || /[{}+'$]/.test(t)) continue;
      map[t] = (map[t] || 0) + 1;
    }
  }
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const missing = Object.keys(map)
  .filter(t => !new RegExp('\\.' + esc(t) + '(?![\\w-])').test(css))
  .sort((a, b) => map[b] - map[a]);
console.log(missing.map(t => t + ' x' + map[t]).join('\n'));
console.log('\nmissing:', missing.length, '/', Object.keys(map).length);
