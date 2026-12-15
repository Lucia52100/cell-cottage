/* 检查每个界面文件里的 <div> / <span> 是否配平。
   历史教训：js/ui/lab.js 的器皿详情少写一个 </div>，把标题栏之后的全部内容
   （包括底部"关闭 / 传代"按钮）都吞进了正文卡片，界面上按钮直接消失。 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = ['js/ui/lab.js', 'js/ui/wizards.js', 'js/ui/lines.js', 'js/ui/statsview.js',
  'js/ui/misc.js', 'js/ui/shell.js', 'js/ui/widgets.js', 'js/ui/lineeditor.js'];

const NL = String.fromCharCode(10);
let fails = 0;

FILES.forEach(function (rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = src.split(NL);
  let bal = 0, worst = 0, worstLine = 0;
  lines.forEach(function (l, i) {
    bal += (l.match(/<div\b/g) || []).length - (l.match(/<\/div>/g) || []).length;
    if (Math.abs(bal) > Math.abs(worst)) { worst = bal; worstLine = i + 1; }
  });
  const spanO = (src.match(/<span\b/g) || []).length;
  const spanC = (src.match(/<\/span>/g) || []).length;
  const bad = [];
  if (bal !== 0) bad.push('div 余额 ' + bal + '（偏离最大在第 ' + worstLine + ' 行）');
  if (spanO !== spanC) bad.push('span ' + spanO + ' 开 / ' + spanC + ' 闭');
  if (bad.length) { fails++; console.log('  x ' + rel + ' :: ' + bad.join('；')); }
  else console.log('  v ' + rel);
});

console.log(NL + (fails ? 'FAIL — ' + fails + ' 个界面文件标签不配平' : 'PASS — 全部界面文件标签配平'));
process.exit(fails ? 1 : 0);
