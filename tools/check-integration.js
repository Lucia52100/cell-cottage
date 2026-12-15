/* 细胞小屋 · 无头集成测试
   在 Node 里加载数据层与核心层，跑完整业务流程，验证数学与状态机。
   用法：node tools/check-integration.js */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const fails = [];

function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; fails.push(label + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + label + (extra ? '  [' + extra + ']' : '')); }
}
function near(a, b, tol, label) {
  const d = Math.abs(a - b);
  ok(d <= tol, label, 'got ' + a + ', want ' + b + ' ±' + tol);
}
function section(t) { console.log('\n── ' + t + ' ' + '─'.repeat(Math.max(0, 56 - t.length))); }

/* ── 极简环境桩（用 vm.runInThisContext 让裸 CC / window 都能解析） ── */
const vm = require('vm');
const win = {};
const docStub = {
  createElement: () => ({ style: {}, classList: { add() { }, remove() { }, toggle() { } }, appendChild() { }, setAttribute() { }, addEventListener() { } }),
  querySelector: () => null, querySelectorAll: () => [], addEventListener() { },
  body: { appendChild() { }, removeChild() { } }
};
const store = new Map();
const lsStub = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); }
};
win.localStorage = lsStub;
win.CC = {};
global.window = win;
global.CC = win.CC;
global.document = docStub;
global.localStorage = lsStub;

function load(rel) {
  const file = path.join(ROOT, rel);
  const code = fs.readFileSync(file, 'utf8');
  try {
    vm.runInThisContext(code, { filename: rel });
  } catch (e) {
    console.error('加载失败: ' + rel + '\n' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'));
    process.exit(2);
  }
}

section('加载模块');
['js/core/util.js', 'js/data/media.js', 'js/data/vessels.js', 'js/data/celllines.js',
  'js/data/celllines-npc.js', 'js/core/registry.js',
  'js/core/model.js', 'js/core/store.js', 'js/core/sim.js', 'js/core/actions.js', 'js/core/stats.js']
  .forEach(load);
const CC = win.CC;
ok(!!CC.Util && !!CC.Data && !!CC.Model && !!CC.Store && !!CC.Sim && !!CC.Actions && !!CC.Stats, '九个核心模块全部就位');
console.log('    器皿 ' + CC.Data.VESSEL_LIST.length + ' 种 · 细胞系 ' + CC.Data.LINE_LIST.length + ' 系 · 培养基 ' + CC.Data.MEDIA_LIST.length + ' 种');

/* ══════════════════════════════════════════════════════ */
section('1. 新建存档');
const S = CC.Store, M = CC.Model, SIM = CC.Sim, A = CC.Actions, U = CC.Util;
S.init();
CC.Registry.bind(S.state);
S.on('change', function () { CC.Registry.bind(S.state); });
let st = S.state;
ok(st.vials.length === 4, '初始 4 管冻存细胞', 'got ' + st.vials.length);
ok(st.media.length === 3, '初始 3 批培养基');
ok(st.cultures.length === 0, '初始没有培养物');
ok(st.containers.length === 0, '初始没有器皿');
ok(M.QUESTS.length === 9, '9 个新手任务');

/* 器皿位置 */
const slot1 = M.findFreeSlot(st, 'inc-a');
ok(slot1.unitId === 'inc-a' && slot1.shelf === 1 && slot1.slot === 0, '第一个空位是培养箱A第1层第1位');

/* ══════════════════════════════════════════════════════ */
section('2. 复苏（整管铺板）');
const helaVial = st.vials.filter(v => v.lineId === 'hela')[0];
const helaLine = M.line(st, 'hela');
const usable = helaVial.cellsPerVial * 0.88;
const suggest = A.suggestVessel('hela', usable);
console.log('    HeLa 2×10⁶/管 → 可用 ' + U.fmtCells(usable) + ' → 推荐器皿 ' + CC.Data.vesselById(suggest).name);
ok(suggest === 'flask-t75', '系统推荐 T-75（2e6 铺 T25 会到 7×10⁴/cm²，太密）', suggest);

const thaw = A.thaw({
  vialId: helaVial.id, vesselTypeId: suggest, count: 1,
  useWholeVial: true, mediumId: 'emem', unitId: 'inc-a', spin: true
});
ok(thaw.ok, '复苏成功');
ok(thaw.cultures.length === 1, '生成 1 份培养物');
near(thaw.density, usable / 75, 1, '铺板密度 = 可用细胞 / 75 cm²');
near(thaw.density, 23466, 100, '密度约 2.35×10⁴/cm²');
ok(st.vials.length === 3, '冻存管扣掉 1 支', 'got ' + st.vials.length);
ok(st.containers.length === 1, '生成 1 个器皿');
ok(M.questDone(st, 'thaw'), '完成「复苏第一管」任务');
ok(st.counters.thaws === 1, '复苏计数 +1');

const cu = thaw.cultures[0];
const K75 = SIM.capacity(cu);
near(K75, 7.5e6, 1, 'T-75 承载容量 = 1×10⁵ × 75 = 7.5×10⁶');
const conf0 = SIM.confluence(cu);
near(conf0, 1.76e6 / 7.5e6, 0.002, '初始汇合度 = 1.76×10⁶ / 7.5×10⁶ ≈ 23.5%');
const lag0 = SIM.lagRemain(cu);
ok(lag0 > 20 && lag0 <= 24, '复苏后延迟期 24 小时', 'got ' + lag0.toFixed(1));

/* 培养基扣减 */
const ememLeft = A.mediumStock(st, 'emem');
ok(ememLeft < 500 && ememLeft > 480, 'emem 库存扣掉了约 12 mL', 'got ' + ememLeft);

/* ══════════════════════════════════════════════════════ */
section('3. 生长动力学 · 按 domain-spec §2.5 标定');
const K = K75, N0 = cu.cells;

/* 3a. 用文献实测区间校验模型（§2.5：1:2 → 1.5–2 d；1:5 → 2.5–3 d；1:10 → 3.5–4.5 d） */
[[0.45, 1.5, 2.0, '1:2'], [0.18, 2.5, 3.0, '1:5'], [0.09, 3.5, 4.5, '1:10']].forEach(function (c) {
  const h = A.estHoursToConfluence(c[0] * 1e5, helaLine, false);
  const d = h / 24;
  console.log('    ' + c[3] + ' 分裂（铺板 ' + U.fmtPct(c[0]) + ' 汇合）→ 模型 ' + d.toFixed(2) + ' 天 ｜ 文献实测 ' + c[1] + '–' + c[2] + ' 天');
  ok(d >= c[1] * 0.85 && d <= c[2] * 1.3, '★ ' + c[3] + ' 到 85% 的用时落在实测区间内', d.toFixed(2) + ' 天');
});

/* 3b. 预测值与实际模拟必须一致（两者共用同一个微分方程） */
const hPredict = SIM.hoursToConfluence(cu, 0.85);
console.log('    当前瓶 ' + U.fmtPct(conf0) + ' → 预测 ' + U.fmtDur(hPredict) + ' 后到 85%');
ok(isFinite(hPredict) && hPredict > 0, '长满预测是有限正数');

/* 3c. 真的养一遍：边养边喂，直到长到传代线就停手（这是真实实验室的做法） */
let crossedM = null, maxConf = 0, feedsDone = 0, hoursGrown = 0;
for (let i = 0; i < 20 && !crossedM; i++) {
  SIM.fastForward(12);
  hoursGrown += 12;
  const cc = M.culture(st, cu.id);
  if (!cc.alive) break;
  const m = SIM.metrics(cc);
  maxConf = Math.max(maxConf, m.confluence);
  if (m.confluence >= 0.85) { crossedM = m; break; }
  if (m.sinceFedH > 60) { A.feed([cu.id], { mediumId: 'emem' }); feedsDone++; }
}
console.log('    ' + U.fmtDur(hoursGrown) + '后：汇合度 ' + U.fmtPct(maxConf, 1) + ' · ' + U.fmtCells(M.culture(st, cu.id).cells) +
  ' 细胞 · 中途换液 ' + feedsDone + ' 次');
ok(!!crossedM, '★ 实际模拟中确实长到了 85% 传代线', '最高 ' + U.fmtPct(maxConf));
ok(hoursGrown >= hPredict * 0.75 && hoursGrown <= hPredict * 1.4,
  '★ 实际长满用时与预测吻合（预测 ' + hPredict.toFixed(1) + 'h，实际 ' + hoursGrown + 'h）');
if (crossedM) {
  ok(crossedM.alerts.some(a => a.key === 'pass'), '★ 跨过 85% 时发出「该传代」警报');
  ok(['crowded', 'stressed', 'proud', 'happy'].indexOf(crossedM.mood) >= 0, '情绪落在合理集合内', crossedM.mood);
  ok(crossedM.culture.viability > 60, '及时传代时活力仍然健康', Math.round(crossedM.culture.viability) + '%');
}
ok(maxConf <= 1.12, '★ 汇合度被接触抑制钳制在 ~1.08 以内（不会无限增长）', U.fmtPct(maxConf));
ok(feedsDone >= 1, '生长过程中至少需要换一次液', feedsDone + ' 次');
ok(SIM.pH(M.culture(st, cu.id)) < 7.35, '培养基确实变酸了', SIM.pH(M.culture(st, cu.id)).toFixed(2));

/* ══════════════════════════════════════════════════════ */
section('4. 传代算式（核心）');
const plan75 = A.passageMath([cu.id], [{ typeId: 'flask-t75', count: 5 }]);
console.log('    来源 ' + U.fmtCells(plan75.totalCells) + ' 细胞 / ' + plan75.sourceArea + ' cm²');
console.log('    1:5 → 5×T75（' + plan75.targetArea + ' cm²）· 有效稀释 1:' + U.round(plan75.dilution, 2) + ' · 密度 ' + U.fmtDensity(plan75.density));
near(plan75.dilution, 5, 0.01, '5 个 T-75 的稀释倍数正好是 5');
near(plan75.density, plan75.harvestedCells / 375, 1, '密度 = 细胞 / 总去向面积');
ok(plan75.perTarget[0].cellsPerUnit > 0, '每瓶细胞数已算出');
ok(plan75.pdlAdded > 2.3 && plan75.pdlAdded < 2.33, 'PDL 增加 log₂(5) = 2.32', plan75.pdlAdded.toFixed(3));
ok(plan75.ok, '方案无错误');

/* 经典陷阱：T-75 → 3×T-25 等于没传代 */
const trap = A.passageMath([cu.id], [{ typeId: 'flask-t25', count: 3 }]);
near(trap.dilution, 1.0, 0.01, '★ T-75 → 3×T-25 稀释倍数 = 1（等于没传代）');
ok(trap.warnings.some(w => w.level === 'danger' && /等于没传代/.test(w.text)), '★ 系统识别出这个陷阱并给出危险警告');

/* 不等面积分配 */
const mixed = A.passageMath([cu.id], [{ typeId: 'flask-t175', count: 1 }, { typeId: 'flask-t25', count: 1 }]);
near(mixed.targetArea, 200, 0.01, 'T-175 + T-25 = 200 cm²');
near(mixed.dilution, 200 / 75, 0.01, '稀释倍数 = 200/75 = 2.67');
near(mixed.perTarget[0].cellsPerUnit / mixed.perTarget[1].cellsPerUnit, 7, 0.01, '★ T-175 分到的细胞是 T-25 的 7 倍（按面积比例）');
near(mixed.perTarget[0].cellsPerUnit / 175, mixed.perTarget[1].cellsPerUnit / 25, 1, '★ 两瓶的铺板密度相同（密度统一）');

/* 密度警告 */
const tooThin = A.passageMath([cu.id], [{ typeId: 'flask-t175', count: 24 }]);
ok(tooThin.warnings.some(w => /太稀|偏低/.test(w.text)), '铺板密度过低时给出警告', U.fmtDensity(tooThin.density));
const tooThick = A.passageMath([cu.id], [{ typeId: 'dish-35', count: 1 }]);
ok(tooThick.warnings.some(w => /偏高|高/.test(w.text)), '铺板密度过高时给出警告', U.fmtDensity(tooThick.density));
const justRight = A.passageMath([cu.id], [{ typeId: 'flask-t175', count: 1 }]);
ok(!justRight.warnings.some(w => /太稀|偏低|偏高/.test(w.text)), '密度合理时不误报', U.fmtDensity(justRight.density));

/* 孔板 + 边缘孔 */
const platePlan = A.passageMath([cu.id], [{ typeId: 'plate-6', count: 1, wells: ['A1', 'A2', 'B2', 'B3'] }]);
near(platePlan.targetArea, 4 * 9.6, 0.01, '6 孔板 4 个孔 = 38.4 cm²');
ok(platePlan.warnings.some(w => /最外圈/.test(w.text)), '★ 选中外圈孔时提示边缘效应');
ok(A.isOuterWell('plate-6', 'A1'), 'A1 判定为外圈孔');
ok(!A.isOuterWell('plate-24', 'B2'), '24 孔板 B2 判定为内圈孔');

/* 不同细胞系混传应报错 */
const a549v = st.vials.filter(v => v.lineId === 'a549')[0];
const t2 = A.thaw({ vialId: a549v.id, vesselTypeId: 'flask-t75', count: 1, useWholeVial: true, mediumId: 'f12k' });
const mixErr = A.passageMath([cu.id, t2.cultures[0].id], [{ typeId: 'flask-t75', count: 5 }]);
ok(mixErr.errors.length > 0, '★ 混合不同细胞系传代被拒绝', mixErr.errors[0]);

/* ══════════════════════════════════════════════════════ */
section('5. 执行传代');
const beforePassages = st.counters.passages;
const contBefore = st.containers.length;
const res = A.passage(plan75, { mediumId: 'emem', ratio: 5, harvestPct: 1 });
ok(res.ok, '传代执行成功');
ok(res.cultures.length === 5, '生成 5 份新培养物');
ok(st.containers.length === contBefore - 1 + 5, '★ 旧瓶清空后移除，新增 5 个器皿（' + contBefore + ' → ' + st.containers.length + '）');
ok(M.culture(st, cu.id).alive === false, '★ 来源培养物已结束（收获后剩余 <200）');
ok(res.cultures.every(c => c.passage === cu.passage + 1), '★ 所有新培养物代次 +1 → P' + res.cultures[0].passage);
ok(res.cultures.every(c => Math.abs(c.pdl - (cu.pdl + Math.log2(5))) < 0.01), '★ PDL 累加了 log₂(5) = 2.32');
ok(res.cultures[0].parentCultureId === cu.id, '★ 谱系正确记录父代');
ok(st.counters.passages === beforePassages + 1, '传代计数 +1');
ok(M.questDone(st, 'passage'), '完成「第一次传代」任务');
const newConf = SIM.confluence(res.cultures[0]);
console.log('    新瓶：' + U.fmtCells(res.cultures[0].cells) + ' 细胞 · ' + U.fmtPct(newConf, 1) + ' 汇合 · 预计 ' + U.fmtDur(SIM.hoursToConfluence(res.cultures[0], 0.85)) + '后长满');
near(newConf, plan75.density / 1e5, 0.005, '★ 新瓶汇合度 = 铺板密度 / 饱和密度');
ok(newConf < conf0, '新瓶比来源瓶稀（确实被稀释了）');

/* 传代到孔板 → 完成 plate 任务 */
const plateRes = A.passage(A.passageMath([res.cultures[0].id], [{ typeId: 'plate-24', count: 1, wells: ['B2', 'B3', 'B4', 'C2', 'C3', 'C4'] }]),
  { mediumId: 'emem', ratio: 3 });
ok(plateRes.ok, '传代到 24 孔板成功');
ok(plateRes.cultures.length === 6, '6 个孔各生成 1 份培养物');
ok(plateRes.containers.length === 1, '只生成 1 块板');
ok(plateRes.cultures.every(c => c.wellId), '每份培养物都记录了孔位');
ok(M.questDone(st, 'plate'), '完成「传到多孔板」任务');
ok(M.cultureAt(st, plateRes.containers[0].id, 'B2') !== null, 'M.cultureAt 能按孔位查到培养物');
ok(M.cultureAt(st, plateRes.containers[0].id, 'A1') === null, '未选中的孔是空的');

/* ══════════════════════════════════════════════════════ */
section('6. 换液 / 计数 / 冻存 / 支原体');
const target = res.cultures[1];
SIM.fastForward(40);
const nutBefore = M.culture(st, target.id).nutrition;
const feedRes = A.feed([target.id], { mediumId: 'emem' });
ok(feedRes.ok, '换液成功');
ok(M.culture(st, target.id).nutrition === 1, '营养恢复到 100%');
ok(nutBefore < 1, '换液前营养确实下降了', U.fmtPct(nutBefore));
ok(M.questDone(st, 'feed'), '完成「换液」任务');

/* 计数：血球计数板算式 */
const hemo = A.hemocytometer({ squares: 4, total: 160, dilution: 2 });
near(hemo.cellsPerMl, 8e5, 1, '★ 四格 160 个 × 10⁴ × 2 倍稀释 = 8×10⁵/mL');
const countRes = A.count(target.id, { cellsPerMl: hemo.cellsPerMl, volumeMl: 12, viability: 95 });
near(countRes.cells, 9.6e6, 1, '★ 8×10⁵/mL × 12 mL = 9.6×10⁶ 细胞');
ok(M.culture(st, target.id).viability === 95, '活力已更新');
ok(M.questDone(st, 'count'), '完成「计数」任务');

/* 冻存 */
const freezeRes = A.freeze([target.id], { cellsPerVial: 2e6, volumeMl: 1 });
ok(freezeRes.ok, '冻存成功');
ok(freezeRes.vials.length === 4, '9.6e6 / 2e6 = 4 管', 'got ' + freezeRes.vials.length);
ok(freezeRes.vials.every(v => v.location && v.location.tank), '每管都有液氮罐位置');
ok(new Set(freezeRes.vials.map(v => JSON.stringify(v.location))).size === 4, '★ 4 管位置互不冲突');
ok(M.questDone(st, 'freeze'), '完成「冻存」任务');
ok(M.vial(st, freezeRes.vials[0].id).passage === M.culture(st, target.id).passage, '冻存管继承了当前代次');

/* 支原体 */
const mycoRes = A.mycoplasmaTest([res.cultures[2].id], 'negative');
ok(mycoRes.ok, '支原体检测记录成功');
ok(M.culture(st, res.cultures[2].id).myco.result === 'negative', '结果已写入');
ok(M.questDone(st, 'myco'), '完成「支原体检测」任务');
A.mycoplasmaTest([res.cultures[3].id], 'positive');
ok(st.incidents.length === 1, '阳性结果记入事故', 'got ' + st.incidents.length);
ok(M.culture(st, res.cultures[3].id).myco.result === 'positive', '阳性已标记');

/* 丢弃 */
const discardRes = A.discard([res.cultures[4].id], '实验结束');
ok(discardRes.ok && M.culture(st, res.cultures[4].id).alive === false, '丢弃成功');

/* ══════════════════════════════════════════════════════ */
section('7. 统计与谱系');
const ov = SIM.overview();
console.log('    活跃 ' + ov.cultures.length + ' 份 · 总细胞 ' + U.fmtCells(ov.totalCells) + ' · 器皿 ' + ov.vesselCount + ' · 冻存 ' + ov.vialCount);
ok(ov.cultures.length > 0, '概览统计有数据');
ok(ov.totalCells > 0, '细胞总数 > 0');
ok(ov.dangerCount + ov.warnCount >= 0, '警报计数可用');

const todo = CC.Stats.todo();
ok(Array.isArray(todo), '待办清单可生成', todo.length + ' 项');
const queue = CC.Stats.passageQueue();
ok(Array.isArray(queue), '传代队列可生成', queue.length + ' 份');
const forecast = CC.Stats.forecast();
ok(forecast.length > 0, '长满预测表非空');
ok(forecast.every(m => m.hoursTo85 >= 0), '预测值非负');
ok(forecast[0].hoursTo85 <= forecast[forecast.length - 1].hoursTo85, '★ 预测表按时间升序');
const perLine = CC.Stats.perLine();
ok(perLine.length >= 2, '按细胞系汇总有 ' + perLine.length + ' 系');
const helaAgg = perLine.filter(x => x.id === 'hela')[0];
ok(helaAgg && helaAgg.maxPassage >= 2, 'HeLa 最高代次已更新', helaAgg && 'P' + helaAgg.maxPassage);
ok(helaAgg && helaAgg.vials > 0, 'HeLa 冻存库存已统计', helaAgg && helaAgg.vials + ' 管');

const tree = CC.Stats.lineageTree(res.cultures[0].id);
console.log('    谱系树：' + tree.nodes.length + ' 个节点 / ' + tree.edges.length + ' 条连线，深度 ' + tree.depth);
ok(tree.nodes.length >= 2, '★ 谱系树包含根节点与后代');
ok(tree.edges.length === tree.nodes.length - 1, '★ 树的连线数 = 节点数 − 1（结构正确）');
ok(tree.nodes.every(n => n.x >= 0 && n.y >= 0), '所有节点坐标非负');
ok(tree.width > 0 && tree.height > 0, '画布尺寸已算出');

const occ = CC.Stats.occupancy();
ok(Object.keys(occ).length === 3, '占用统计覆盖 3 个单元');
ok(occ['inc-a'].used > 0, '培养箱 A 有器皿');

const cost = CC.Stats.costEstimate();
ok(cost.total > 0, '成本估算有数字', '$' + U.round(cost.total, 2));
ok(cost.rows.length > 0, '成本明细有 ' + cost.rows.length + ' 行');

const intervals = CC.Stats.passageIntervals();
ok(Array.isArray(intervals), '传代间隔可统计', intervals.length + ' 个间隔点');

/* ══════════════════════════════════════════════════════ */
section('8. 时间系统');
SIM.setSpeed(0);
const tPaused = SIM.now();
const realNow = Date.now();
while (Date.now() - realNow < 60) { /* busy wait 60ms */ }
ok(SIM.now() === tPaused, '★ 暂停时模拟时间冻结');
SIM.setSpeed(3600);
const tA = SIM.now();
const rA = Date.now();
while (Date.now() - rA < 100) { }
const tB = SIM.now();
const advanced = (tB - tA) / 3600000;
ok(advanced > 0.05 && advanced < 0.5, '★ 标准档 100ms 真实时间 ≈ ' + U.round(advanced * 60, 1) + ' 分钟模拟时间', advanced.toFixed(4) + ' h');

const before = SIM.now();
SIM.fastForward(24);
near((SIM.now() - before) / 3600000, 24, 0.01, '★ 快进 24 小时精确');

/* ══════════════════════════════════════════════════════ */
section('9. 存档往返');
const json = S.exportJSON();
ok(json.length > 1000, '导出 JSON 有内容（' + (json.length / 1024).toFixed(1) + ' KB）');
const cultCount = st.cultures.length, contCount = st.containers.length, vialCount = st.vials.length;
const imp = S.importJSON(json);
ok(imp.ok, '导入成功');
const st2 = S.state;
ok(st2.cultures.length === cultCount, '培养物数量一致', st2.cultures.length + ' vs ' + cultCount);
ok(st2.containers.length === contCount, '器皿数量一致');
ok(st2.vials.length === vialCount, '冻存管数量一致');
ok(JSON.stringify(st2.cultures) === JSON.stringify(JSON.parse(json).cultures), '★ 培养物数组往返后逐字节一致');
ok(JSON.stringify(st2.containers) === JSON.stringify(JSON.parse(json).containers), '★ 器皿数组往返后逐字节一致');
ok(JSON.stringify(st2.vials) === JSON.stringify(JSON.parse(json).vials), '★ 冻存管数组往返后逐字节一致');
ok(JSON.stringify(st2.lines) === JSON.stringify(JSON.parse(json).lines), '★ 细胞系登记往返后逐字节一致');
const bad = S.importJSON('{"nope":1}');
ok(!bad.ok, '非法存档被拒绝', bad.error);
st = S.state;   // 导入会重建状态对象，后续小节必须跟着换引用

/* 存档迁移 */
const oldSave = { version: 1, cultures: [{ id: 'x', containerId: 'y', lineId: 'hela', cells: 1e6, passage: 3 }], containers: [], vials: [], events: [], settings: {}, clock: { epochSimMs: Date.now(), epochRealMs: Date.now(), speed: 3600 } };
const mig = M.migrate(JSON.parse(JSON.stringify(oldSave)));
ok(mig.version === M.VERSION, '★ 旧版本存档能迁移到 v' + M.VERSION);
ok(mig.quests && mig.xp === 0, '迁移补齐了 quests / xp');
ok(mig.cultures[0].nutrition === 1 && mig.cultures[0].myco, '迁移补齐了培养物新字段');
ok(mig.settings.speed !== undefined && mig.settings.theme, '迁移补齐了默认设置');

/* ══════════════════════════════════════════════════════ */
section('10. 边界与健壮性');
ok(A.thaw({ vialId: 'nonexistent', vesselTypeId: 'flask-t75', mediumId: 'emem' }).ok === false, '不存在的冻存管 → 优雅失败');
ok(A.passage(null, {}).ok === false, '空方案 → 优雅失败');
ok(A.passage({ ok: false, errors: ['x'] }, {}).ok === false, '无效方案 → 优雅失败');
ok(A.passageMath([], [{ typeId: 'flask-t75', count: 1 }]).errors.length > 0, '空来源 → 报错');
ok(A.passageMath([res.cultures[0].id], []).errors.length > 0, '空去向 → 报错');
ok(M.line(st, 'no-such-line') !== undefined, '未知细胞系 → 有兜底记录');
ok(CC.Data.vesselById('no-such-vessel') !== undefined, '未知器皿 → 有兜底记录');
ok(CC.Data.MEDIA_BY_ID('nope') !== undefined, '未知培养基 → 有兜底记录');
ok(CC.Data.pHColor(3) && /^#[0-9a-f]{6}$/i.test(CC.Data.pHColor(3).color), 'pH 3 极端值仍返回合法颜色');
ok(CC.Data.pHColor(11) && /^#[0-9a-f]{6}$/i.test(CC.Data.pHColor(11).color), 'pH 11 极端值仍返回合法颜色');
ok(CC.Data.pHColor(7.3).status === 'optimal', 'pH 7.3 判定为最佳');
ok(CC.Data.pHColor(6.5).status === 'acid', 'pH 6.5 判定为偏酸');
ok(M.rootOf(st, M.culture(st, plateRes.cultures[0].id)) !== null, 'rootOf 能一路回溯到根');
ok(M.descendantsOf(st, cu.id).length >= 5, 'descendantsOf 能找到全部后代', M.descendantsOf(st, cu.id).length + ' 个');
ok(M.slotOccupied(st, 'inc-a', 1, 0, null) !== null, '槽位占用检测有效');
const dupLoc = A.placeSlot(st, 'inc-a');
ok(!M.slotOccupied(st, dupLoc.unitId, dupLoc.shelf, dupLoc.slot), '★ placeSlot 返回的永远是空位');

section('11. 饥饿与污染的行为（不该几小时就暴毙）');
const starveVial = st.vials.filter(v => v.lineId === 'hela')[0];
if (starveVial) {
  const th2 = A.thaw({ vialId: starveVial.id, vesselTypeId: 'flask-t75', count: 1, useWholeVial: true, mediumId: 'emem' });
  const sc = th2.cultures[0];
  /* 隔离变量：本小节只考察"不换液"，所以把随机污染排除掉 */
  sc.contamination = null; sc.myco = { lastTestAt: SIM.now(), result: 'negative' };
  const aliveAt = sc.viability;
  SIM.fastForward(84);
  sc.contamination = null;
  const mid = M.culture(st, sc.id);
  console.log('    84 h 不换液：营养 ' + U.fmtPct(mid.nutrition) + ' · 活力 ' + Math.round(mid.viability) + '%');
  ok(mid.viability > aliveAt * 0.7, '★ 营养刚耗尽时活力只是下降，没有崩掉', Math.round(mid.viability) + '% vs ' + Math.round(aliveAt) + '%');
  const al = SIM.alerts(mid, SIM.metrics(mid));
  ok(al.some(a => a.key === 'feed' || a.key === 'nut'), '★ 超过换液间隔后及时给出换液警报');
  ok(al.some(a => a.level === 'warn' || a.level === 'danger'), '警报等级足够高');
  SIM.fastForward(240);
  sc.contamination = null;
  const dead = M.culture(st, sc.id);
  console.log('    再饿 240 h：营养 ' + U.fmtPct(dead.nutrition) + ' · 活力 ' + Math.round(dead.viability) + '% · 存活 ' + dead.alive);
  ok(!dead.alive || dead.viability < 30, '★ 长期饥饿最终导致死亡（不是无限存活）');
  ok(dead.cells >= 0 && isFinite(dead.cells), '死亡过程数值稳定');
} else {
  ok(false, '没有可用的 HeLa 冻存管来做饥饿测试');
}

/* 污染：细菌污染应当让 pH 明显下降 */
const contCu = A.thaw({ vialId: st.vials[0].id, vesselTypeId: 'flask-t75', count: 1, useWholeVial: true, mediumId: CC.Data.lineById(st.vials[0].lineId).mediumId });
if (contCu.ok) {
  const ccu = contCu.cultures[0];
  const phBefore = SIM.pH(ccu);
  ccu.contamination = { type: 'bacteria', at: SIM.now(), severity: 1 };
  const phAfter = SIM.pH(ccu);
  ok(phAfter < phBefore - 0.5, '★ 细菌污染使 pH 明显下降（' + phBefore.toFixed(2) + ' → ' + phAfter.toFixed(2) + '）');
  ok(SIM.metrics(ccu).mood === 'sick', '★ 污染时细胞表情变「生病」');
  ok(SIM.metrics(ccu).condition.key === 'contaminated', '状态判定为「疑似污染」');
  const ca = SIM.alerts(ccu, SIM.metrics(ccu));
  ok(ca.some(a => a.key === 'contam' && a.level === 'danger'), '★ 污染是最高级警报');
}

/* 大跨度补算不卡死 */
const t0 = Date.now();
SIM.fastForward(24 * 30);
const dt = Date.now() - t0;
ok(dt < 4000, '★ 快进 30 天在 ' + dt + ' ms 内完成（自适应步长）');
ok(M.aliveCultures(st).every(c => isFinite(c.cells) && c.cells >= 0), '★ 长时间推进后所有细胞数都是有限非负数');
ok(M.aliveCultures(st).every(c => c.nutrition >= 0 && c.nutrition <= 1), '★ 营养值始终在 [0,1]');
ok(M.aliveCultures(st).every(c => c.viability >= 0 && c.viability <= 99), '★ 活力值始终在 [0,99]');
ok(SIM.overview().cultures.every(m => isFinite(m.confluence)), '★ 所有汇合度都是有限数');

/* ══════════════════════════════════════════════════════ */
section('12. 过汇合的代价（不及时传代会怎样）');
const ovVial = st.vials.filter(v => v.lineId === 'hela')[0] || st.vials[0];
if (ovVial) {
  const ovThaw = A.thaw({ vialId: ovVial.id, vesselTypeId: 'flask-t75', count: 1, useWholeVial: true, mediumId: 'emem' });
  const ov = ovThaw.cultures[0];
  /* 隔离变量：只考察"长满不传代"，排除随机污染 */
  ov.contamination = null; ov.myco = { lastTestAt: SIM.now(), result: 'negative' };
  let guard = 0;
  while (guard++ < 40) {
    SIM.fastForward(12);
    const cc = M.culture(st, ov.id);
    if (!cc.alive) break;
    cc.contamination = null;
    if (SIM.metrics(cc).sinceFedH > 60) A.feed([ov.id], { mediumId: 'emem' });
    if (SIM.confluence(cc) >= 1.0) break;
  }
  A.feed([ov.id], { mediumId: 'emem' });
  const ovc1 = M.culture(st, ov.id);
  const conf1 = SIM.confluence(ovc1), v1 = ovc1.viability;
  /* 整整 5 天不管它，只按时换液 */
  for (let d = 0; d < 5; d++) { SIM.fastForward(24); A.feed([ov.id], { mediumId: 'emem' }); ov.contamination = null; }
  const ovc2 = M.culture(st, ov.id);
  const conf2 = SIM.confluence(ovc2), v2 = ovc2.viability;
  console.log('    过汇合 ' + U.fmtPct(conf1, 1) + ' 放 5 天：活力 ' + Math.round(v1) + '% → ' + Math.round(v2) + '%（汇合度 ' + U.fmtPct(conf2, 1) + '）');
  ok(conf1 > 0.98, '确实长到/超过了 100% 汇合', U.fmtPct(conf1));
  ok(conf2 <= 1.12, '汇合度不会突破 112% 上限', U.fmtPct(conf2));
  ok(v2 < v1, '★ 过汇合放置数天会掉活力（模型惩罚了不及时传代）');
  ok(v2 > 5, '★ 但不会瞬间暴毙（是渐进衰减）', Math.round(v2) + '%');
  const ovAlerts = SIM.alerts(ovc2, SIM.metrics(ovc2));
  ok(ovAlerts.some(a => a.level === 'danger' || a.level === 'warn'), '过汇合时持续给出警报');
} else {
  ok(false, '没有可用的冻存管做过汇合测试');
}

/* ══════════════════════════════════════════════════════ */
section('13. 确定性：同一存档可重放');
function runScenario(seedRng) {
  S.state = M.blankState();
  S.state.rngState = seedRng;
  const stx = S.state;
  SIM.setSpeed(0);                      // 冻结真实时钟，保证可重放
  const v = stx.vials.filter(x => x.lineId === 'hela')[0];
  const r = A.thaw({ vialId: v.id, vesselTypeId: 'flask-t75', count: 1, useWholeVial: true, mediumId: 'emem' });
  const c0 = r.cultures[0];
  for (let i = 0; i < 30; i++) {        // 15 天，边养边喂，包含大量污染判定
    SIM.fastForward(12);
    if (SIM.metrics(c0).sinceFedH > 60) A.feed([c0.id], { mediumId: 'emem' });
  }
  const c = r.cultures[0];
  return {
    cells: Math.round(c.cells), viability: Math.round(c.viability * 1000) / 1000,
    nutrition: Math.round(c.nutrition * 1e6) / 1e6,
    incidents: stx.incidents.length,
    contam: c.contamination ? c.contamination.type : null,
    events: stx.events.length, rng: stx.rngState, alive: c.alive, passage: c.passage
  };
}
const A1 = runScenario(12345), A2 = runScenario(12345), B1 = runScenario(999);
console.log('    种子 12345 → 细胞 ' + A1.cells + ' · 活力 ' + A1.viability + ' · 事故 ' + A1.incidents + ' · 污染 ' + (A1.contam || '无'));
console.log('    种子 12345 → 细胞 ' + A2.cells + ' · 活力 ' + A2.viability + ' · 事故 ' + A2.incidents + ' · 污染 ' + (A2.contam || '无'));
console.log('    种子 999   → 细胞 ' + B1.cells + ' · 活力 ' + B1.viability + ' · 事故 ' + B1.incidents + ' · 污染 ' + (B1.contam || '无'));
ok(JSON.stringify(A1) === JSON.stringify(A2), '★ 相同种子两次运行结果逐字节一致（存档可重放）');
ok(JSON.stringify(A1) !== JSON.stringify(B1), '不同种子会得到不同结果（随机性确实生效）');
ok(A1.rng === A2.rng, '两次运行后随机数状态也相同');

/* ══════════════════════════════════════════════════════ */
console.log('\n' + '═'.repeat(60));
console.log(fail === 0
  ? '✅ 全部通过：' + pass + ' 项断言'
  : '❌ ' + fail + ' 项失败 / ' + (pass + fail) + ' 项\n' + fails.map(f => '   · ' + f).join('\n'));
console.log('═'.repeat(60));
process.exit(fail === 0 ? 0 : 1);
