/* =============================================================================
 * js/data/celllines.js — 细胞系图鉴（内建 23 系）
 * 数据来源：docs/domain-spec.md §3（常用细胞系总表）、§10.2（按系默认值）、
 *           §10.1（全局默认：Td 24 h、ρ_max 1.0×10⁵、铺板 1.5×10⁴、冻存 2×10⁶/mL、
 *                  复苏活力默认 80%、传代上限 20–30）。
 * 约定：
 *   - rhoMax：100% 汇合时的 cells/cm²；纯悬浮系为 null。
 *   - maxDensityPerMl：悬浮系密度上限（cells/mL）；贴壁系为 null。
 *   - seedDensity 单位由 seedDensityUnit 指明：贴壁 'cells/cm2'，悬浮 'cells/mL'。
 *   - serumType：FBS / HI-FBS（热灭活）/ horse（马血清）/ bovine（牛血清）/ serum-free。
 *   - detachBy：'trypsin' | 'scrape' | 'edta' | 'accutase'；纯悬浮系用 'none'
 *     （无消化步骤，直接稀释传代——这是对悬浮系的显式扩展值）。
 *   - maxPassage：本系传代上限（领域表 §5.4「20–30 代后重新复苏」；HeLa 30、HEK293 50）。
 *   - personality：拟人化一句（12–24 字，动森岛民简介口吻）。
 *   - color/accent：取自 animal-island-ui 13 色马卡龙色板；accessory 为角色配饰。
 * 传统 <script> 标签加载，无 ES module；全部挂在 window.CC.Data 下。
 * 依赖：media.js（mediumId / supplements 校验）；未加载时自检静默跳过。
 * ========================================================================== */
'use strict';

(function () {
  var W = (typeof window !== 'undefined') ? window : globalThis;
  W.CC = W.CC || {};
  var D = (W.CC.Data = W.CC.Data || {});

  /* 允许的枚举值（供自检与 UI 使用） */
  D.LINE_MORPHOLOGIES = ['epithelial', 'fibroblast', 'lymphoblast', 'monocyte', 'neuron', 'colony', 'spindle'];
  D.LINE_GROWTH_MODES = ['adherent', 'suspension', 'mixed'];
  D.LINE_ACCESSORIES = ['none', 'bow', 'glasses', 'cap', 'headphones', 'crown', 'leaf', 'flask', 'star', 'bandage', 'scarf', 'goggles'];
  D.LINE_COLORS = [
    '#19c8b9', '#6fba2c', '#f5c31c', '#e05a5a', '#f28ba8', '#a98cf0', '#7ec8f2',
    '#ffb56b', '#b7e07a', '#f2d16b', '#8fe3d8', '#d7a3e0', '#ffd6a5'
  ];

  /* accent = color 的浅色同胞（同一色相提亮） */
  var ACCENT_OF = {
    '#19c8b9': '#8fe3d8',
    '#6fba2c': '#a8d97a',
    '#f5c31c': '#f9dc72',
    '#e05a5a': '#ef9a9a',
    '#f28ba8': '#f8bccd',
    '#a98cf0': '#cbb8f7',
    '#7ec8f2': '#b9e2f8',
    '#ffb56b': '#ffd3a3',
    '#b7e07a': '#d5eeb0',
    '#f2d16b': '#f7e5a6',
    '#8fe3d8': '#c2f0ea',
    '#d7a3e0': '#e8c9ef',
    '#ffd6a5': '#ffe9c9'
  };
  D.LINE_ACCENT_OF = ACCENT_OF;

  D.LINES = {

    /* ------------------------------ 常用贴壁系 ------------------------------ */

    'hela': {
      id: 'hela', name: 'HeLa', alias: '海拉', species: '人', tissue: '宫颈腺癌',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 24, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 5, splitMax: 10, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '极皮实，历史交叉污染王；80–90% 汇合时传代；T-75 用 2–3 mL 胰酶',
      personality: '实验室里最皮实的老前辈，什么都能忍，但请别让它长过头',
      color: '#19c8b9', accent: '#8fe3d8', accessory: 'bow'
    },
    'hek293': {
      id: 'hek293', name: 'HEK293', alias: '人胚肾 293', species: '人', tissue: '胚胎肾',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 28, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 6, splitMax: 10, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 50, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '6–7×10⁴/cm² 时传代；室温不贴壁；会聚团',
      personality: '转染小能手，一受凉就闹脾气，喜欢贴着瓶底发呆',
      color: '#7ec8f2', accent: '#b9e2f8', accessory: 'glasses'
    },
    'hek293t': {
      id: 'hek293t', name: 'HEK293T', alias: '293T', species: '人', tissue: '胚胎肾（SV40 large T）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 26, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'HI-FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 5, splitMax: 8, seedDensity: 2.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 50, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '贴壁松；消化时不要摇晃（会成团）；别养过头；转染之王',
      personality: '转染之王，手要轻一点，摇一摇它就抱成一团',
      color: '#a98cf0', accent: '#cbb8f7', accessory: 'headphones'
    },
    'a549': {
      id: 'a549', name: 'A549', alias: '肺腺癌', species: '人', tissue: '肺癌（肺腺癌）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 22, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'f12k', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 8, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '维持 6×10³–6×10⁴/cm²；Td 约 22 h，长得稳',
      personality: '从肺泡来的乖孩子，喜欢安静，不吵不闹',
      color: '#6fba2c', accent: '#a8d97a', accessory: 'cap'
    },
    'mcf7': {
      id: 'mcf7', name: 'MCF-7', alias: '乳腺癌 MCF-7', species: '人', tissue: '乳腺腺癌（胸腔积液）',
      morphology: 'epithelial', growthMode: 'mixed',
      doublingTimeH: 29, rhoMax: 8.0e4, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine', 'insulin'],
      splitMin: 3, splitMax: 6, seedDensity: 2.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '慢：6–12 d 才到 80%；成 3D 团/穹顶；有漂浮活细胞；激素实验用无酚红',
      personality: '慢性子的贵妇人，喜欢抱成团，还会飘起几朵小云',
      color: '#f28ba8', accent: '#f8bccd', accessory: 'scarf'
    },
    'hepg2': {
      id: 'hepg2', name: 'HepG2', alias: '肝癌 HepG2', species: '人', tissue: '肝细胞癌',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 36, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 6, seedDensity: 3.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 2,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ATCC 警告别用其他 MEM；铺 2–6×10⁴/cm²；每周换液 2 次；别摇防成团',
      personality: '爱干净的小肝脏，两天就要换一次水，最讨厌被摇晃',
      color: '#f5c31c', accent: '#f9dc72', accessory: 'crown'
    },
    'huh7': {
      id: 'huh7', name: 'Huh-7', alias: '肝癌 Huh-7', species: '人', tissue: '肝细胞癌',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 36, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 5, seedDensity: 4.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 2,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ECACC 铺 3–5×10⁴/cm²；70–80% 时 1:3–1:5 传代',
      personality: '病毒学家的老朋友，七分饱的时候就该搬家了',
      color: '#ffb56b', accent: '#ffd3a3', accessory: 'bandage'
    },
    'nih3t3': {
      id: 'nih3t3', name: 'NIH/3T3', alias: '3T3', species: '小鼠', tissue: '胚胎成纤维细胞',
      morphology: 'fibroblast', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 5.0e4, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 10, seedDensity: 4.0e3, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '强接触抑制，绝不能长满；每周 ≥2 次、<80% 传代；接种 3–5×10³/cm²',
      personality: '有洁癖的小刺猬，一挤就生气，绝不能让它长满',
      color: '#e05a5a', accent: '#ef9a9a', accessory: 'none'
    },
    'chok1': {
      id: 'chok1', name: 'CHO-K1', alias: '中国仓鼠卵巢', species: '仓鼠', tissue: '卵巢',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'f12k', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 8, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '脯氨酸缺陷型；可驯化悬浮无血清',
      personality: '工厂里最能干的小工匠，缺脯氨酸就罢工',
      color: '#b7e07a', accent: '#d5eeb0', accessory: 'leaf'
    },
    'cos7': {
      id: 'cos7', name: 'COS-7', alias: '非洲绿猴肾', species: '非洲绿猴', tissue: '肾（SV40 转化）',
      morphology: 'fibroblast', growthMode: 'adherent',
      doublingTimeH: 22, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 8, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'SV40 T 抗原；因 SV40 序列按 BSL-2',
      personality: '戴着小猴面具的演员，身上带着 SV40 的旧剧本',
      color: '#8fe3d8', accent: '#c2f0ea', accessory: 'goggles'
    },
    'u2os': {
      id: 'u2os', name: 'U2OS', alias: '骨肉瘤 U2OS', species: '人', tissue: '骨肉瘤',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 26, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'mccoy5a', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '皮实，适合成像',
      personality: '爱照镜子的骨肉瘤小姐，怎么拍都好看',
      color: '#19c8b9', accent: '#8fe3d8', accessory: 'star'
    },
    'shsy5y': {
      id: 'shsy5y', name: 'SH-SY5Y', alias: '神经母细胞瘤', species: '人', tissue: '神经母细胞瘤（骨髓）',
      morphology: 'neuron', growthMode: 'mixed',
      doublingTimeH: 48, rhoMax: 8.0e4, maxDensityPerMl: null,
      mediumId: 'dmemf12', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 2,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '每 4–7 d 换液；偏酸长得更好；会成团漂浮，传代时回收漂浮细胞',
      personality: '爱做梦的神经细胞，酸一点更开心，还会飘走',
      color: '#d7a3e0', accent: '#e8c9ef', accessory: 'headphones'
    },
    'pc3': {
      id: 'pc3', name: 'PC-3', alias: '前列腺癌 PC-3', species: '人', tissue: '前列腺腺癌（骨转移）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 26, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'f12k', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '成团；消化时别敲别摇',
      personality: '有点黏人的小家伙，别敲别摇，它会更粘人',
      color: '#ffd6a5', accent: '#ffe9c9', accessory: 'bandage'
    },
    'caco2': {
      id: 'caco2', name: 'Caco-2', alias: '结肠癌 Caco-2', species: '人', tissue: '结肠腺癌',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 62, rhoMax: 1.2e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 20, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine', 'neaa'],
      splitMin: 4, splitMax: 6, seedDensity: 4.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 1,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '~80% 时传代；每周只换液 1–2 次；长满后分化成肠上皮（紧密连接、穹顶），渗透实验需 21 d',
      personality: '慢吞吞的肠道小工人，二十一天才盖好城墙',
      color: '#6fba2c', accent: '#a8d97a', accessory: 'flask'
    },

    /* ------------------------------ 悬浮系 ------------------------------ */

    'jurkat': {
      id: 'jurkat', name: 'Jurkat', alias: '急性 T 细胞白血病', species: '人', tissue: 'T 细胞白血病',
      morphology: 'lymphoblast', growthMode: 'suspension',
      doublingTimeH: 48, rhoMax: null, maxDensityPerMl: 3.0e6,
      mediumId: 'rpmi1640', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 5, splitMax: 10, seedDensity: 2.0e5, seedDensityUnit: 'cells/mL',
      maxPassage: 30, bsl: 1, detachBy: 'none', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '会成团（别过度吹打）；密度看不出来，每周至少计数 2 次；绝不超过 3×10⁶/mL；FBS 不热灭活',
      personality: '爱扎堆的话痨，绝不允许自己挤过三百万',
      color: '#7ec8f2', accent: '#b9e2f8', accessory: 'star'
    },
    'k562': {
      id: 'k562', name: 'K562', alias: '慢性髓系白血病', species: '人', tissue: 'CML（胸腔积液）',
      morphology: 'lymphoblast', growthMode: 'suspension',
      doublingTimeH: 24, rhoMax: null, maxDensityPerMl: 1.0e6,
      mediumId: 'imdm', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 5, splitMax: 10, seedDensity: 1.0e5, seedDensityUnit: 'cells/mL',
      maxPassage: 30, bsl: 1, detachBy: 'none', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '每 2–3 d 换液；成团；起始 1×10⁵/mL，1×10⁶/mL 时传代',
      personality: '贫血的小公主，喜欢悬浮着打转，两天换一次水',
      color: '#e05a5a', accent: '#ef9a9a', accessory: 'crown'
    },
    'thp1': {
      id: 'thp1', name: 'THP-1', alias: '急性单核细胞白血病', species: '人', tissue: '单核细胞白血病',
      morphology: 'monocyte', growthMode: 'suspension',
      doublingTimeH: 26, rhoMax: null, maxDensityPerMl: 1.5e6,
      mediumId: 'rpmi1640', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine', '2me'],
      splitMin: 4, splitMax: 6, seedDensity: 3.0e5, seedDensityUnit: 'cells/mL',
      maxPassage: 30, bsl: 1, detachBy: 'none', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '2-ME 必须现加，含 2-ME 的培养基不能存；PMA 10–100 ng/mL 24–48 h 诱导贴壁；接种 2–4×10⁵/mL，8×10⁵/mL 传代',
      personality: '爱变身的小单核，一吃药就贴墙站好',
      color: '#a98cf0', accent: '#cbb8f7', accessory: 'scarf'
    },

    /* --------------------------- 原代/特殊培养 --------------------------- */

    'raw2647': {
      id: 'raw2647', name: 'RAW 264.7', alias: '小鼠巨噬细胞', species: '小鼠', tissue: 'Abelson 白血病病毒转化巨噬细胞',
      morphology: 'monocyte', growthMode: 'adherent',
      doublingTimeH: 16, rhoMax: 8.0e4, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 6.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 2, detachBy: 'scrape', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '用刮刀不用胰酶；贴壁松，长满时堆叠变圆；每 2–3 d 换液',
      personality: '用刮刀请它下床的巨噬细胞，一生气就变圆',
      color: '#ffb56b', accent: '#ffd3a3', accessory: 'none'
    },
    'mdck': {
      id: 'mdck', name: 'MDCK', alias: '犬肾 MDCK', species: '犬', tissue: '肾（Madin-Darby 犬肾）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '胰酶前用 D-PBS 洗 2 次（血清抑制）；形成穹顶',
      personality: '爱盖小圆顶的犬肾细胞，血清得先洗掉才肯松手',
      color: '#8fe3d8', accent: '#c2f0ea', accessory: 'cap'
    },
    'vero': {
      id: 'vero', name: 'Vero', alias: '非洲绿猴肾 Vero', species: '非洲绿猴', tissue: '肾',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 24, rhoMax: 1.0e5, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '干扰素缺陷，病毒复制/疫苗首选；ATCC 列为 BSL-1（许多机构仍按 BSL-2）',
      personality: '不喊累的疫苗工厂，没有干扰素也照样干活',
      color: '#f28ba8', accent: '#f8bccd', accessory: 'goggles'
    },
    'l929': {
      id: 'l929', name: 'L929', alias: '小鼠成纤维 L929', species: '小鼠', tissue: '皮下结缔组织（L 细胞系）',
      morphology: 'fibroblast', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 8.0e4, maxDensityPerMl: null,
      mediumId: 'emem', serumPct: 10, serumType: 'horse',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 8, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '用 10% 马血清；ATCC 复苏离心 150–400 ×g 8–12 min；T-75 用 2–3 mL 胰酶；TNF 细胞毒检测靶细胞',
      personality: '喝马奶长大的老黄牛，离心时请温柔一点',
      color: '#f5c31c', accent: '#f9dc72', accessory: 'bow'
    },
    't3l1': {
      id: 't3l1', name: '3T3-L1', alias: '前脂肪细胞 3T3-L1', species: '小鼠', tissue: '胚胎成纤维（前脂肪细胞）',
      morphology: 'fibroblast', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 5.0e4, maxDensityPerMl: null,
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'bovine',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 8, seedDensity: 2.5e3, seedDensityUnit: 'cells/cm2',
      maxPassage: 20, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '用 10% 牛血清；70–80% 前传代；分化：长满+2 d → IBMX 0.5 mM + 地塞米松 1 µM + 胰岛素 ~1.7 µM 2–3 d → 单用胰岛素；高代次丧失成脂能力',
      personality: '会囤脂肪的小胖墩，长满两天后才肯变身',
      color: '#ffd6a5', accent: '#ffe9c9', accessory: 'leaf'
    },
    'ipsc': {
      id: 'ipsc', name: 'iPSC/hESC', alias: '诱导多能干细胞', species: '人', tissue: '多能干细胞（克隆型）',
      morphology: 'colony', growthMode: 'adherent',
      doublingTimeH: 30,
      rhoMax: 1.0e5, // 克隆型；领域表未给 ρmax，取全局默认 1.0×10⁵ (§10.1)
      maxDensityPerMl: null,
      mediumId: 'mtesr1', serumPct: 0, serumType: 'serum-free',
      supplements: ['pen-strep'],
      splitMin: 6, splitMax: 10,
      seedDensity: 1.5e4, // 领域表未给；取全局默认铺板密度 1.5×10⁴/cm² (§10.1) （典型值）
      seedDensityUnit: 'cells/cm2',
      maxPassage: 20, bsl: 2, detachBy: 'edta', mediumChangePerWeek: 7,
      cryoDensity: 2.0e6, thawViability: 70,
      quirk: '每天换液；ReLeSR 或 0.5 mM EDTA 团块传代；单细胞需 Accutase + 10 µM Y-27632；别长过头（自发分化）；核型/多能性 QC',
      personality: '金枝玉叶的小公主，每天都要换新水，别长过头',
      color: '#f2d16b', accent: '#f7e5a6', accessory: 'crown'
    }
  };

  /* 图鉴展示顺序 */
  D.LINE_LIST = [
    'hela', 'hek293', 'hek293t', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3',
    'chok1', 'cos7', 'u2os', 'shsy5y', 'pc3', 'caco2',
    'jurkat', 'k562', 'thp1',
    'raw2647', 'mdck', 'vero', 'l929', 't3l1', 'ipsc'
  ];

  D.LINE_GROUPS = [
    { id: 'common',     name: '常用',       ids: ['hela', 'hek293', 'hek293t', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3', 'chok1', 'cos7', 'u2os', 'shsy5y', 'pc3', 'caco2'] },
    { id: 'suspension', name: '悬浮系',     ids: ['jurkat', 'k562', 'thp1'] },
    { id: 'primary',    name: '原代/干细胞', ids: ['raw2647', 'mdck', 'vero', 'l929', 't3l1', 'ipsc'] }
  ];

  /* ---------------------------------------------------------------------- */
  /* 安全查找（永不返回 undefined / 永不抛错）                                */
  /* ---------------------------------------------------------------------- */

  var GENERIC_LINE = {
    id: 'unknown', name: '未知细胞系', alias: '未知', species: '—', tissue: '—',
    morphology: 'epithelial', growthMode: 'adherent',
    doublingTimeH: 24, rhoMax: 1.0e5, maxDensityPerMl: null,
    mediumId: 'emem', serumPct: 10, serumType: 'FBS',
    supplements: ['pen-strep', 'glutamine'],
    splitMin: 5, splitMax: 10, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2',
    maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
    cryoDensity: 2.0e6, thawViability: 80,
    quirk: '', personality: '',
    color: '#19c8b9', accent: '#8fe3d8', accessory: 'none', custom: false
  };

  function cloneWithId(base, id) {
    var copy = {};
    for (var k in base) {
      if (!Object.prototype.hasOwnProperty.call(base, k)) continue;
      copy[k] = (base[k] && Object.prototype.toString.call(base[k]) === '[object Array]') ? base[k].slice() : base[k];
    }
    copy.id = (id == null) ? 'unknown' : String(id);
    return copy;
  }

  D.lineById = function (id) {
    if (id != null && Object.prototype.hasOwnProperty.call(D.LINES, id)) return D.LINES[id];
    var copy = cloneWithId(GENERIC_LINE, id);
    copy.name = '未知细胞系（' + copy.id + '）';
    copy.alias = copy.id;
    return copy;
  };

  /* ---------------------------------------------------------------------- */
  /* 自定义细胞系：把用户的部分输入补全成完整记录                              */
  /* ---------------------------------------------------------------------- */

  function slugify(s) {
    var t = String(s == null ? '' : s).toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return t || 'line';
  }

  function pickColor(seed) {
    var s = String(seed == null ? '' : seed);
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003;
    return D.LINE_COLORS[h % D.LINE_COLORS.length];
  }

  // 返回完整记录，并自动登记进 LINES / LINE_LIST（id 形如 custom-<slug>-<n>）。
  D.makeCustomLine = function (opts) {
    var o = opts || {};
    var base = cloneWithId(GENERIC_LINE, null);
    var n = 1;
    var slug = slugify(o.slug || o.name || o.id || 'line');
    while (Object.prototype.hasOwnProperty.call(D.LINES, 'custom-' + slug + '-' + n)) n++;
    var id = 'custom-' + slug + '-' + n;

    base.id = id;
    base.name = (o.name != null && String(o.name) !== '') ? String(o.name) : '自定义细胞系';
    base.alias = (o.alias != null) ? String(o.alias) : base.name;
    base.species = (o.species != null && String(o.species) !== '') ? String(o.species) : '—';
    base.tissue = (o.tissue != null && String(o.tissue) !== '') ? String(o.tissue) : '—';
    base.custom = true;

    if (o.morphology && D.LINE_MORPHOLOGIES.indexOf(o.morphology) >= 0) base.morphology = o.morphology;
    if (o.growthMode && D.LINE_GROWTH_MODES.indexOf(o.growthMode) >= 0) base.growthMode = o.growthMode;

    var suspension = (base.growthMode === 'suspension');

    base.doublingTimeH = (o.doublingTimeH > 0) ? Number(o.doublingTimeH) : 24; // §10.1 全局默认
    base.mediumId = (o.mediumId != null && String(o.mediumId) !== '') ? String(o.mediumId) : 'emem';
    base.serumPct = (o.serumPct >= 0) ? Number(o.serumPct) : (suspension ? 10 : 10);
    base.serumType = (o.serumType != null && String(o.serumType) !== '') ? String(o.serumType) : (base.serumPct === 0 ? 'serum-free' : 'FBS');
    base.supplements = (Object.prototype.toString.call(o.supplements) === '[object Array]')
      ? o.supplements.slice()
      : ['pen-strep', 'glutamine'];
    base.splitMin = (o.splitMin > 0) ? Number(o.splitMin) : (suspension ? 5 : 5);
    base.splitMax = (o.splitMax > 0) ? Number(o.splitMax) : (suspension ? 10 : 10);
    if (base.splitMax <= base.splitMin) base.splitMax = base.splitMin + 1;

    if (suspension) {
      base.rhoMax = null;
      base.maxDensityPerMl = (o.maxDensityPerMl > 0) ? Number(o.maxDensityPerMl) : 2.0e6; // §1.3 维持上限 （典型值）
      base.seedDensity = (o.seedDensity > 0) ? Number(o.seedDensity) : 2.0e5; // §2.6 悬浮维持 1–5×10⁵/mL 下限侧 （典型值）
      base.seedDensityUnit = 'cells/mL';
      base.detachBy = 'none';
    } else {
      base.rhoMax = (o.rhoMax > 0) ? Number(o.rhoMax) : 1.0e5; // §10.1 全局默认
      base.maxDensityPerMl = null;
      base.seedDensity = (o.seedDensity > 0) ? Number(o.seedDensity) : 1.5e4; // §10.1 默认铺板密度
      base.seedDensityUnit = 'cells/cm2';
      base.detachBy = (o.detachBy && ['trypsin', 'scrape', 'edta', 'accutase', 'none'].indexOf(o.detachBy) >= 0)
        ? o.detachBy : 'trypsin';
    }

    base.maxPassage = (o.maxPassage > 0) ? Number(o.maxPassage) : 30;
    base.bsl = (o.bsl >= 1 && o.bsl <= 4) ? Number(o.bsl) : 1;
    base.mediumChangePerWeek = (o.mediumChangePerWeek > 0) ? Number(o.mediumChangePerWeek) : 3;
    base.cryoDensity = (o.cryoDensity > 0) ? Number(o.cryoDensity) : 2.0e6; // §6 常用 1–2×10⁶/mL
    base.thawViability = (o.thawViability > 0) ? Number(o.thawViability) : 80; // §10.1 复苏默认 80%
    base.quirk = (o.quirk != null) ? String(o.quirk) : '用户自建细胞系，参数为通用默认值 （典型值）';
    base.personality = (o.personality != null && String(o.personality) !== '')
      ? String(o.personality) : '刚搬进小屋的新住客，还在慢慢认识大家';

    base.color = (o.color && D.LINE_COLORS.indexOf(o.color) >= 0) ? o.color : pickColor(slug);
    base.accent = (o.accent != null && String(o.accent) !== '') ? String(o.accent) : ACCENT_OF[base.color];
    base.accessory = (o.accessory && D.LINE_ACCESSORIES.indexOf(o.accessory) >= 0) ? o.accessory : 'none';

    D.LINES[id] = base;
    D.LINE_LIST.push(id);
    return base;
  };

  /* ---------------------------------------------------------------------- */
  /* 自检（不抛错；仅在 console 存在时输出）                                  */
  /* ---------------------------------------------------------------------- */

  (function selfTest() {
    if (typeof console === 'undefined' || !console || !console.log) return;
    var problems = [];
    var seenPersonality = {};
    var seenColor = {};
    var i, id, L;

    for (i = 0; i < D.LINE_LIST.length; i++) {
      id = D.LINE_LIST[i];
      if (!Object.prototype.hasOwnProperty.call(D.LINES, id)) {
        problems.push('LINE_LIST 中的 ' + id + ' 没有对应记录');
        continue;
      }
      L = D.LINES[id];
      if (L.id !== id) problems.push(id + ' 的 id 字段不一致：' + L.id);

      // 培养基 / 添加剂（依赖 media.js，未加载时静默跳过）
      if (D.MEDIA) {
        if (!Object.prototype.hasOwnProperty.call(D.MEDIA, L.mediumId)) {
          problems.push(id + ' 的 mediumId「' + L.mediumId + '」不在 CC.Data.MEDIA 中');
        }
      }
      if (D.SUPPLEMENTS) {
        for (var s = 0; s < (L.supplements || []).length; s++) {
          if (!Object.prototype.hasOwnProperty.call(D.SUPPLEMENTS, L.supplements[s])) {
            problems.push(id + ' 的添加剂「' + L.supplements[s] + '」不在 CC.Data.SUPPLEMENTS 中');
          }
        }
      }

      if (D.LINE_COLORS.indexOf(L.color) < 0) problems.push(id + ' 的 color「' + L.color + '」不在允许色板内');
      if (D.LINE_MORPHOLOGIES.indexOf(L.morphology) < 0) problems.push(id + ' 的 morphology「' + L.morphology + '」非法');
      if (D.LINE_GROWTH_MODES.indexOf(L.growthMode) < 0) problems.push(id + ' 的 growthMode「' + L.growthMode + '」非法');
      if (D.LINE_ACCESSORIES.indexOf(L.accessory) < 0) problems.push(id + ' 的 accessory「' + L.accessory + '」非法');
      if (!(L.splitMin < L.splitMax)) problems.push(id + ' 的 splitMin 未小于 splitMax');
      if (!(L.seedDensity > 0)) problems.push(id + ' 的 seedDensity 必须大于 0');
      if (!(L.doublingTimeH > 0)) problems.push(id + ' 的 doublingTimeH 必须大于 0');
      if (L.growthMode === 'suspension' && !(L.maxDensityPerMl > 0)) problems.push(id + ' 为悬浮系但缺少 maxDensityPerMl');
      if (L.growthMode !== 'suspension' && !(L.rhoMax > 0)) problems.push(id + ' 为贴壁系但缺少 rhoMax');

      if (!L.personality) problems.push(id + ' 缺少 personality');
      else if (seenPersonality[L.personality]) problems.push(id + ' 的 personality 与 ' + seenPersonality[L.personality] + ' 重复');
      else seenPersonality[L.personality] = id;

      if (seenColor[L.color]) seenColor[L.color].push(id);
      else seenColor[L.color] = [id];
    }

    // 色板使用统计（仅提示，不算错误）
    var colorNote = [];
    for (var c = 0; c < D.LINE_COLORS.length; c++) {
      var col = D.LINE_COLORS[c];
      colorNote.push(col + '×' + ((seenColor[col] || []).length));
    }

    if (problems.length) {
      console.log('[CC.Data.celllines] 发现问题：\n - ' + problems.join('\n - '));
    } else {
      console.log('[CC.Data.celllines] OK（23 系；色板使用 ' + colorNote.join(' ') + '）');
    }
  })();
})();
