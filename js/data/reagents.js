/* =============================================================================
 * js/data/reagents.js — 真实试剂目录（厂商货号 + 用途）
 * 数据来源：各厂商官方目录（STEMCELL / Thermo Fisher-Gibco / ScienCell / Corning /
 *           Sigma-Aldrich / Lonza / PeproTech）；培养基与添加剂配方参见
 *           docs/domain-spec.md §4.1（基础培养基）、§4.2（添加剂标准浓度）、
 *           §1（器皿规格）。
 * 约定：
 *   - cat 为厂商目录号（catalogue number），尽量取真实货号；
 *     凡未经在线核实的条目，cat 置空并标注 // (货号待核实)，
 *     绝不臆造看起来像货号的字符串。
 *   - priceUsd 为 （典型值） 目录价（美元），量级仅供游戏内成本估算，需按实际采购核实。
 *   - size 为该货号对应的规格；usedFor 为适用细胞系 id（见 js/data/celllines.js LINE_LIST）。
 *   - url 为产品页（可选）。
 * 传统 <script> 标签加载，无 ES module；全部挂在 window.CC.Data 下。
 * ========================================================================== */
'use strict';

(function () {
  var W = (typeof window !== 'undefined') ? window : globalThis;
  W.CC = W.CC || {};
  var D = (W.CC.Data = W.CC.Data || {});

  /* ---------------------------------------------------------------------- */
  /* 厂商与分类                                                              */
  /* ---------------------------------------------------------------------- */

  D.REAGENT_VENDORS = [
    'STEMCELL', 'Thermo Fisher', 'ScienCell', 'Corning',
    'Sigma-Aldrich', 'Lonza', 'PeproTech', 'Gibco'
  ];

  D.REAGENT_CATEGORIES = [
    { id: 'basal-medium', name: '基础培养基' },
    { id: 'complete-medium', name: '完全/专用培养基' },
    { id: 'serum', name: '血清' },
    { id: 'supplement', name: '添加剂' },
    { id: 'dissociation', name: '消化/解离试剂' },
    { id: 'matrix', name: '基质/包被' },
    { id: 'cytokine', name: '细胞因子' },
    { id: 'antibiotic', name: '抗生素' },
    { id: 'cryo', name: '冻存' },
    { id: 'plastic', name: '耗材' },
    { id: 'other', name: '其它' }
  ];

  /* ---------------------------------------------------------------------- */
  /* 试剂目录                                                                */
  /* ---------------------------------------------------------------------- */

  D.REAGENTS = [

    /* ==================== STEMCELL Technologies ==================== */

    {
      id: 'stemcell-85850', name: 'mTeSR1 完全培养基', nameEn: 'mTeSR1 Complete Kit',
      vendor: 'STEMCELL', cat: '85850', size: '500 mL', category: 'complete-medium',
      priceUsd: 350, // （典型值）
      note: '无血清、无饲养层的人 ES/iPS 培养基（400 mL 基础液 + 100 mL 5X 添加剂）；需配合 Matrigel 或 Vitronectin 使用，每天换液',
      usedFor: ['ipsc'], aliases: ['mTeSR', 'mtesr1', 'mtesr 1'],
      url: 'https://www.stemcell.com/mtesr1.html'
    },
    {
      id: 'stemcell-100-0276', name: 'mTeSR Plus 完全培养基', nameEn: 'mTeSR Plus',
      vendor: 'STEMCELL', cat: '100-0276', size: '500 mL', category: 'complete-medium',
      priceUsd: 380, // （典型值）
      note: 'mTeSR1 的稳定型改良配方，允许隔天换液；无血清、无饲养层，需配合 Matrigel/Vitronectin',
      usedFor: ['ipsc'], aliases: ['mtesr plus', 'mtesr+'],
      url: 'https://www.stemcell.com/mtesr-plus.html'
    },
    {
      id: 'stemcell-05990', name: 'TeSR-E8 完全培养基', nameEn: 'TeSR-E8 Kit',
      vendor: 'STEMCELL', cat: '05990', size: '1 Kit (500 mL)', category: 'complete-medium',
      priceUsd: 300, // （典型值）
      note: '仅含 8 种成分的无血清 iPSC 培养基（480 mL 基础液 + 20 mL 25X 添加剂）；需每天换液',
      usedFor: ['ipsc'], aliases: ['TeSR E8', 'E8', 'tesr-e8'],
      url: 'https://www.stemcell.com/tesr-e8.html'
    },
    {
      id: 'stemcell-07920', name: 'Accutase 细胞解离液', nameEn: 'Accutase Cell Dissociation Reagent',
      vendor: 'STEMCELL', cat: '07920', size: '100 mL', category: 'dissociation',
      priceUsd: 95, // （典型值）
      note: '温和的酶解离试剂，适合 iPSC 单细胞传代；单细胞传代时建议配合 10 µM Y-27632',
      usedFor: ['ipsc'], aliases: ['accutase'],
      url: 'https://www.stemcell.com/accutase.html'
    },
    {
      id: 'stemcell-100-0483', name: 'ReLeSR 无酶传代试剂', nameEn: 'ReLeSR',
      vendor: 'STEMCELL', cat: '100-0483', size: '100 mL', category: 'dissociation',
      priceUsd: 150, // （典型值）
      note: '无酶、无 Ca/Mg 的 iPSC 团块传代试剂；选择性地把克隆从基质上剥离，保留团块',
      usedFor: ['ipsc'], aliases: ['relesr', 'ReLeSR'],
      url: 'https://www.stemcell.com/relesr.html'
    },
    {
      id: 'stemcell-100-0485', name: '温和细胞解离试剂', nameEn: 'Gentle Cell Dissociation Reagent',
      vendor: 'STEMCELL', cat: '100-0485', size: '100 mL', category: 'dissociation',
      priceUsd: 120, // （典型值）
      note: '无酶解离试剂，用于 iPSC/hESC 团块传代；比 EDTA 更温和，可保留克隆形态',
      usedFor: ['ipsc'], aliases: ['gentle cell dissociation', 'gcdr'],
      url: 'https://www.stemcell.com/gentle-cell-dissociation-reagent.html'
    },
    {
      id: 'stemcell-72304', name: 'Y-27632 二盐酸盐（ROCK 抑制剂）', nameEn: 'Y-27632 (Dihydrochloride)',
      vendor: 'STEMCELL', cat: '72304', size: '5 mg', category: 'supplement',
      priceUsd: 180, // （典型值）
      note: 'ROCK 抑制剂；iPSC 单细胞传代/复苏时常用 10 µM 提高存活率，2D 培养可长期使用',
      usedFor: ['ipsc'], aliases: ['rock inhibitor', 'y27632', 'y-27632'],
      url: 'https://www.stemcell.com/y-27632.html'
    },
    {
      id: 'stemcell-07930', name: 'CryoStor CS10 冻存液', nameEn: 'CryoStor CS10',
      vendor: 'STEMCELL', cat: '07930', size: '100 mL', category: 'cryo',
      priceUsd: 130, // （典型值）
      note: '含 10% DMSO 的无血清冻存液，适合干细胞与免疫细胞；无需程序降温盒也可提高存活率',
      usedFor: [], aliases: ['cryostor', 'cs10'],
      url: 'https://www.stemcell.com/cryostor-cs10.html'
    },
    {
      id: 'stemcell-09605', name: 'StemSpan SFEM II 培养基', nameEn: 'StemSpan SFEM II',
      vendor: 'STEMCELL', cat: '09605', size: '100 mL', category: 'basal-medium',
      priceUsd: 180, // （典型值）
      note: '无血清造血干/祖细胞扩增基础培养基；配合 StemSpan 扩增添加剂使用',
      usedFor: [], aliases: ['sfem ii', 'stemspan sfem ii'],
      url: 'https://www.stemcell.com/stemspan-sfem-ii.html'
    },
    {
      id: 'stemcell-09600', name: 'StemSpan SFEM 培养基', nameEn: 'StemSpan SFEM',
      vendor: 'STEMCELL', cat: '09600', size: '100 mL', category: 'basal-medium',
      priceUsd: 160, // （典型值）
      note: '无血清造血细胞扩增基础培养基（SFEM = Serum-Free Expansion Medium）',
      usedFor: [], aliases: ['sfem', 'stemspan'],
      url: 'https://www.stemcell.com/stemspan-sfem.html'
    },
    {
      id: 'stemcell-02691', name: 'StemSpan CD34+ 扩增添加剂', nameEn: 'StemSpan CD34+ Expansion Supplement',
      vendor: 'STEMCELL', cat: '02691', size: '10 mL', category: 'supplement',
      priceUsd: 250, // （典型值）
      note: '含 SCF、TPO、Flt3L 等重组因子的 100X 添加剂，配合 StemSpan 培养基扩增 CD34+ 细胞',
      usedFor: [], aliases: ['cd34 expansion supplement'],
      url: 'https://www.stemcell.com/stemspan-cd34-expansion-supplement.html'
    },
    {
      id: 'stemcell-04434', name: 'MethoCult GF H4434 甲基纤维素培养基', nameEn: 'MethoCult GF H4434',
      vendor: 'STEMCELL', cat: '04434', size: '100 mL', category: 'complete-medium',
      priceUsd: 320, // （典型值）
      note: '含重组生长因子的甲基纤维素培养基，用于人造血祖细胞 CFU 集落形成实验',
      usedFor: [], aliases: ['methocult', 'h4434'],
      url: 'https://www.stemcell.com/methocult-gf-h4434.html'
    },
    {
      id: 'stemcell-05751', name: 'NeuroCult NS-A 增殖培养基（人）', nameEn: 'NeuroCult NS-A Proliferation Kit (Human)',
      vendor: 'STEMCELL', cat: '05751', size: '1 Kit', category: 'complete-medium',
      priceUsd: 300, // （典型值）
      note: '人神经干细胞/祖细胞无血清悬浮（神经球）增殖培养基，含 EGF 与 bFGF',
      usedFor: [], aliases: ['neurocult', 'ns-a'],
      url: 'https://www.stemcell.com/neurocult-ns-a-proliferation-kit-human.html'
    },
    {
      id: 'stemcell-08581', name: 'STEMdiff SMADi 神经诱导试剂盒', nameEn: 'STEMdiff SMADi Neural Induction Kit',
      vendor: 'STEMCELL', cat: '08581', size: '1 Kit', category: 'complete-medium',
      priceUsd: 450, // （典型值）
      note: 'iPSC/hESC 单层神经诱导试剂盒（SMAD 抑制法），用于生成神经祖细胞',
      usedFor: ['ipsc'], aliases: ['smadi', 'stemdiff'],
      url: 'https://www.stemcell.com/stemdiff-smadi-neural-induction-kit.html'
    },
    {
      id: 'stemcell-100-0013', name: 'STEMdiff 星形胶质细胞诱导试剂盒', nameEn: 'STEMdiff Astrocyte Differentiation Kit',
      vendor: 'STEMCELL', cat: '100-0013', size: '1 Kit', category: 'complete-medium',
      priceUsd: 600, // （典型值）
      note: '由 iPSC/hESC 诱导分化为人星形胶质细胞的试剂盒（注意：此货号并非 mTeSR1）',
      usedFor: ['ipsc'], aliases: ['stemdiff astrocyte'],
      url: 'https://www.stemcell.com/stemdiff-astrocyte-differentiation-kit.html'
    },
    {
      id: 'stemcell-05790', name: 'BrainPhys 神经元培养基', nameEn: 'BrainPhys Neuronal Medium',
      vendor: 'STEMCELL', cat: '05790', size: '500 mL', category: 'basal-medium',
      priceUsd: 250, // （典型值）
      note: '支持神经元长期成熟与电生理活性的生理性基础培养基；常配合 B-27/N-2 使用',
      usedFor: ['shsy5y'], aliases: ['brainphys'],
      url: 'https://www.stemcell.com/brainphys.html'
    },
    {
      id: 'stemcell-17856', name: 'EasySep 人 CD34 正选试剂盒 II', nameEn: 'EasySep Human CD34 Positive Selection Kit II',
      vendor: 'STEMCELL', cat: '17856', size: '1 x 10^10 cells', category: 'other',
      priceUsd: 900, // （典型值）
      note: '免疫磁珠法从人样本中正选 CD34+ 造血干/祖细胞；无需分离柱',
      usedFor: [], aliases: ['easysep', 'cd34 selection'],
      url: 'https://www.stemcell.com/easysep-human-cd34-positive-selection-kit-ii.html'
    },
    {
      id: 'stemcell-18000', name: 'EasySep 磁极', nameEn: 'EasySep Magnet',
      vendor: 'STEMCELL', cat: '18000', size: '1 each', category: 'other',
      priceUsd: 700, // （典型值）
      note: '配合 EasySep 免疫磁珠试剂盒使用的磁力架，可容纳 5 mL 圆底管',
      usedFor: [], aliases: ['easysep magnet', '磁极'],
      url: 'https://www.stemcell.com/easysep-magnet.html'
    },
    {
      id: 'stemcell-07811', name: 'Lymphoprep 密度梯度分离液', nameEn: 'Lymphoprep',
      vendor: 'STEMCELL', cat: '07811', size: '500 mL', category: 'other',
      priceUsd: 90, // （典型值）
      note: '1.077 g/mL 密度梯度介质，用于从血液/骨髓中分离 PBMC；货号存在，规格映射待核实',
      usedFor: [], aliases: ['lymphoprep', 'ficoll', '密度梯度'],
      url: 'https://www.stemcell.com/lymphoprep.html'
    },

    /* ==================== Thermo Fisher / Gibco ==================== */

    {
      id: 'thermo-11965092', name: 'DMEM 高糖培养基', nameEn: 'DMEM, high glucose, pyruvate',
      vendor: 'Gibco', cat: '11965092', size: '500 mL', category: 'basal-medium',
      priceUsd: 30, // （典型值）
      note: '4.5 g/L 葡萄糖（25 mM）+ 丙酮酸钠；3.7 g/L NaHCO₃（配方按 10% CO₂，实际 5% CO₂ 下 pH 偏高）',
      usedFor: ['hek293', 'hek293t', 'cos7', 'nih3t3', 'raw2647', 't3l1', 'huh7'],
      aliases: ['dmem high glucose', '高糖 dmem'],
      url: 'https://www.thermofisher.com/order/catalog/product/11965092'
    },
    {
      id: 'thermo-11885084', name: 'DMEM 低糖培养基', nameEn: 'DMEM, low glucose',
      vendor: 'Gibco', cat: '11885084', size: '500 mL', category: 'basal-medium',
      priceUsd: 30, // （典型值）
      note: '1 g/L 葡萄糖（5.5 mM）；原代细胞与部分低糖培养常用，缓冲体系同高糖 DMEM',
      usedFor: [], aliases: ['dmem low glucose', '低糖 dmem'],
      url: 'https://www.thermofisher.com/order/catalog/product/11885084'
    },
    {
      id: 'thermo-11330032', name: 'DMEM/F-12 (1:1) 培养基', nameEn: 'DMEM/F-12, HEPES',
      vendor: 'Gibco', cat: '11330032', size: '500 mL', category: 'basal-medium',
      priceUsd: 35, // （典型值）
      note: '3.15 g/L 葡萄糖 + 2.438 g/L NaHCO₃ + 15 mM HEPES；神经细胞与干细胞常用',
      usedFor: ['shsy5y', 'ipsc'], aliases: ['dmem/f12', 'dmem f12', 'df12'],
      url: 'https://www.thermofisher.com/order/catalog/product/11330032'
    },
    {
      id: 'thermo-11875093', name: 'RPMI-1640 培养基', nameEn: 'RPMI 1640 Medium',
      vendor: 'Gibco', cat: '11875093', size: '500 mL', category: 'basal-medium',
      priceUsd: 30, // （典型值）
      note: '2 g/L 葡萄糖 + 2.0 g/L NaHCO₃ → 5% CO₂；悬浮细胞系常用，THP-1 需现加 0.05 mM 2-ME',
      usedFor: ['jurkat', 'k562', 'thp1'], aliases: ['rpmi', 'rpmi1640'],
      url: 'https://www.thermofisher.com/order/catalog/product/11875093'
    },
    {
      id: 'thermo-11095080', name: 'MEM (EMEM) 培养基', nameEn: 'MEM (Minimum Essential Medium)',
      vendor: 'Gibco', cat: '11095080', size: '500 mL', category: 'basal-medium',
      priceUsd: 28, // （典型值）
      note: '1 g/L 葡萄糖 + 2.2 g/L NaHCO₃ → 5% CO₂；ATCC 特别提醒 HepG2 别用其他 MEM',
      usedFor: ['hela', 'hepg2', 'mcf7', 'vero', 'mdck', 'l929', 'hek293'],
      aliases: ['emem', 'mem'],
      url: 'https://www.thermofisher.com/order/catalog/product/11095080'
    },
    {
      id: 'thermo-12571063', name: 'MEM α（α-MEM）培养基', nameEn: 'MEM α, nucleosides',
      vendor: 'Gibco', cat: '12571063', size: '500 mL', category: 'basal-medium',
      priceUsd: 33, // （典型值）
      note: '含核苷/脱氧核苷的 α-MEM；适合杂交瘤与部分 CHO 及原代培养',
      usedFor: ['chok1'], aliases: ['mem alpha', 'α-mem', 'alpha mem'],
      url: 'https://www.thermofisher.com/order/catalog/product/12571063'
    },
    {
      id: 'thermo-11765054', name: "F-12 (Ham's) 培养基", nameEn: "F-12 Nutrient Mixture (Ham's)",
      vendor: 'Gibco', cat: '11765054', size: '500 mL', category: 'basal-medium',
      priceUsd: 32, // （典型值）
      note: '1.8 g/L 葡萄糖 + 1.176 g/L NaHCO₃ → 5% CO₂；A549/CHO-K1/PC-3 常用',
      usedFor: ['a549', 'chok1', 'pc3'], aliases: ['f-12', 'ham f12', 'f12'],
      url: 'https://www.thermofisher.com/order/catalog/product/11765054'
    },
    {
      id: 'thermo-21127022', name: "F-12K (Kaighn's) 培养基", nameEn: "F-12K (Kaighn's) Medium",
      vendor: 'Gibco', cat: '21127022', size: '500 mL', category: 'basal-medium',
      priceUsd: 40, // （典型值）
      note: 'F-12 的 Kaighn 改良版，氨基酸与丙酮酸含量更高；A549 常用',
      usedFor: ['a549', 'chok1', 'pc3'], aliases: ['f-12k', 'f12k'],
      url: 'https://www.thermofisher.com/order/catalog/product/21127022'
    },
    {
      id: 'thermo-12440053', name: 'IMDM (Iscove) 培养基', nameEn: 'IMDM (Iscove\'s Modified Dulbecco\'s Medium)',
      vendor: 'Gibco', cat: '12440053', size: '500 mL', category: 'basal-medium',
      priceUsd: 35, // （典型值）
      note: '4.5 g/L 葡萄糖 + 3.024 g/L NaHCO₃ + 25 mM HEPES；造血细胞与高密度培养常用',
      usedFor: ['k562'], aliases: ['imdm', 'iscove'],
      url: 'https://www.thermofisher.com/order/catalog/product/12440053'
    },
    {
      id: 'thermo-11415064', name: 'Leibovitz L-15 培养基', nameEn: "Leibovitz's L-15 Medium",
      vendor: 'Gibco', cat: '11415064', size: '500 mL', category: 'basal-medium',
      priceUsd: 32, // （典型值）
      note: '无 NaHCO₃、HEPES 缓冲，不需 CO₂；用于无 CO₂ 培养箱与病毒分离（碳源为半乳糖）',
      usedFor: [], aliases: ['l-15', 'l15', 'leibovitz'],
      url: 'https://www.thermofisher.com/order/catalog/product/11415064'
    },
    {
      id: 'thermo-16600082', name: "McCoy's 5A 培养基", nameEn: "McCoy's 5A (Modified) Medium",
      vendor: 'Gibco', cat: '16600082', size: '500 mL', category: 'basal-medium',
      priceUsd: 30, // （典型值）
      note: '3 g/L 葡萄糖（typical）+ 2.2 g/L NaHCO₃ → 5% CO₂；U2OS 与杂交瘤常用',
      usedFor: ['u2os'], aliases: ['mccoy', "mccoy's 5a"],
      url: 'https://www.thermofisher.com/order/catalog/product/16600082'
    },
    {
      id: 'thermo-31985070', name: 'Opti-MEM I 减血清培养基', nameEn: 'Opti-MEM I Reduced Serum Medium',
      vendor: 'Gibco', cat: '31985070', size: '500 mL', category: 'basal-medium',
      priceUsd: 45, // （典型值）
      note: 'HEPES + 碳酸氢盐缓冲；用于脂质体转染时的稀释与复合，可减少血清需求',
      usedFor: [], aliases: ['opti-mem', 'optimem'],
      url: 'https://www.thermofisher.com/order/catalog/product/31985070'
    },
    {
      id: 'thermo-21103049', name: 'Neurobasal 神经元培养基', nameEn: 'Neurobasal Medium',
      vendor: 'Gibco', cat: '21103049', size: '500 mL', category: 'basal-medium',
      priceUsd: 45, // （典型值）
      note: '面向胚胎/成体神经元长期维持与成熟的基础培养基；常配 B-27 与 GlutaMAX',
      usedFor: ['shsy5y'], aliases: ['neurobasal'],
      url: 'https://www.thermofisher.com/order/catalog/product/21103049'
    },
    {
      id: 'thermo-17504044', name: 'B-27 添加剂 (50X)', nameEn: 'B-27 Supplement (50X), serum-free',
      vendor: 'Gibco', cat: '17504044', size: '10 mL', category: 'supplement',
      priceUsd: 60, // （典型值）
      note: '无血清神经元培养添加剂（含抗氧化剂等）；配合 Neurobasal 使用，终浓度 1X',
      usedFor: ['shsy5y'], aliases: ['b-27', 'b27'],
      url: 'https://www.thermofisher.com/order/catalog/product/17504044'
    },
    {
      id: 'thermo-17502048', name: 'N-2 添加剂 (100X)', nameEn: 'N-2 Supplement (100X)',
      vendor: 'Gibco', cat: '17502048', size: '5 mL', category: 'supplement',
      priceUsd: 50, // （典型值）
      note: '无血清培养添加剂（胰岛素/转铁蛋白/亚硒酸钠/孕酮/腐胺）；用于神经与干细胞培养',
      usedFor: ['shsy5y'], aliases: ['n-2', 'n2 supplement'],
      url: 'https://www.thermofisher.com/order/catalog/product/17502048'
    },
    {
      id: 'thermo-35050061', name: 'GlutaMAX 添加剂 (100X)', nameEn: 'GlutaMAX Supplement',
      vendor: 'Gibco', cat: '35050061', size: '100 mL', category: 'supplement',
      priceUsd: 40, // （典型值）
      note: 'L-谷氨酰胺二肽替代物（200 mM）；更稳定、不降解释放氨，终浓度 2–4 mM',
      usedFor: [], aliases: ['glutamax', 'glutamax i'],
      url: 'https://www.thermofisher.com/order/catalog/product/35050061'
    },
    {
      id: 'thermo-25030081', name: 'L-谷氨酰胺 (200 mM)', nameEn: 'L-Glutamine (200 mM)',
      vendor: 'Gibco', cat: '25030081', size: '100 mL', category: 'supplement',
      priceUsd: 20, // （典型值）
      note: '200 mM 母液，终浓度 2–4 mM；37 °C 下 2–3 天水解损失 10–20%，需补加',
      usedFor: [], aliases: ['glutamine', 'l-glutamine', 'gln'],
      url: 'https://www.thermofisher.com/order/catalog/product/25030081'
    },
    {
      id: 'thermo-11360070', name: '丙酮酸钠 (100 mM)', nameEn: 'Sodium Pyruvate (100 mM)',
      vendor: 'Gibco', cat: '11360070', size: '100 mL', category: 'supplement',
      priceUsd: 20, // （典型值）
      note: '100 mM 母液，终浓度 1 mM；补充碳源，部分克隆培养基配方需要',
      usedFor: [], aliases: ['sodium pyruvate', 'pyruvate', '丙酮酸钠'],
      url: 'https://www.thermofisher.com/order/catalog/product/11360070'
    },
    {
      id: 'thermo-11140050', name: 'MEM 非必需氨基酸 (100X)', nameEn: 'MEM Non-Essential Amino Acids (100X)',
      vendor: 'Gibco', cat: '11140050', size: '100 mL', category: 'supplement',
      priceUsd: 22, // （典型值）
      note: '100X NEAA 母液，终浓度 1X（0.1 mM each）；Caco-2 等常用，MEM 类培养基常规补充',
      usedFor: ['caco2'], aliases: ['neaa', 'non-essential amino acids'],
      url: 'https://www.thermofisher.com/order/catalog/product/11140050'
    },
    {
      id: 'thermo-15630080', name: 'HEPES 缓冲液 (1 M)', nameEn: 'HEPES (1 M)',
      vendor: 'Gibco', cat: '15630080', size: '100 mL', category: 'supplement',
      priceUsd: 25, // （典型值）
      note: '1 M 母液，终浓度 10–25 mM；增加缓冲能力（DMEM/F-12 已含 15 mM、IMDM 已含 25 mM）',
      usedFor: [], aliases: ['hepes'],
      url: 'https://www.thermofisher.com/order/catalog/product/15630080'
    },
    {
      id: 'thermo-21985023', name: '2-巯基乙醇 (55 mM)', nameEn: '2-Mercaptoethanol (55 mM)',
      vendor: 'Gibco', cat: '21985023', size: '50 mL', category: 'supplement',
      priceUsd: 25, // （典型值）
      note: '55 mM 母液（1000X），终浓度 0.05 mM；THP-1 必需且必须现加，含 2-ME 的培养基不能存放',
      usedFor: ['thp1'], aliases: ['2-me', 'beta-mercaptoethanol', '巯基乙醇'],
      url: 'https://www.thermofisher.com/order/catalog/product/21985023'
    },
    {
      id: 'thermo-41400045', name: 'ITS-G 补充剂 (100X)', nameEn: 'ITS-G Supplement (100X)',
      vendor: 'Gibco', cat: '41400045', size: '10 mL', category: 'supplement',
      priceUsd: 70, // （典型值）
      note: '胰岛素 + 转铁蛋白 + 亚硒酸钠（100X）；无血清/低血清培养的通用补充',
      usedFor: [], aliases: ['its', 'its-g'],
      url: 'https://www.thermofisher.com/order/catalog/product/41400045'
    },
    {
      id: 'thermo-10437028', name: '胎牛血清（合格级）', nameEn: 'Fetal Bovine Serum, qualified',
      vendor: 'Gibco', cat: '10437028', size: '500 mL', category: 'serum',
      priceUsd: 250, // （典型值）
      note: '标准 FBS（10% 常规；5% 部分系；20% Caco-2/原代/克隆）；批次差异需做批检',
      usedFor: ['hela', 'hek293', 'hek293t', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3',
        'chok1', 'cos7', 'u2os', 'shsy5y', 'pc3', 'caco2', 'jurkat', 'k562', 'thp1',
        'raw2647', 'mdck', 'vero', 'l929'],
      aliases: ['fbs', 'fetal bovine serum', '血清'],
      url: 'https://www.thermofisher.com/order/catalog/product/10437028'
    },
    {
      id: 'thermo-10082147', name: '热灭活胎牛血清', nameEn: 'Fetal Bovine Serum, Heat Inactivated',
      vendor: 'Gibco', cat: '10082147', size: '500 mL', category: 'serum',
      priceUsd: 280, // （典型值）
      note: '56 °C 灭活补体后的 FBS；用于需要排除补体活性的培养与部分原代细胞',
      usedFor: [], aliases: ['hi fbs', 'heat inactivated fbs', '热灭活血清'],
      url: 'https://www.thermofisher.com/order/catalog/product/10082147'
    },
    {
      id: 'thermo-26140079', name: '胎牛血清（标准级）', nameEn: 'Fetal Bovine Serum, Standard',
      vendor: 'Gibco', cat: '26140079', size: '500 mL', category: 'serum',
      priceUsd: 200, // （典型值）
      note: '标准级 FBS，性价比取向；适合常规细胞系维持培养',
      usedFor: [], aliases: ['fbs standard'],
      url: 'https://www.thermofisher.com/order/catalog/product/26140079'
    },
    {
      id: 'thermo-16050122', name: '马血清（热灭活）', nameEn: 'Horse Serum, heat inactivated',
      vendor: 'Gibco', cat: '16050122', size: '500 mL', category: 'serum',
      priceUsd: 130, // （典型值）
      note: 'L929 等按 ATCC 推荐使用 10% 马血清；亦用于部分神经与杂交瘤培养',
      usedFor: ['l929'], aliases: ['horse serum', '马血清'],
      url: 'https://www.thermofisher.com/order/catalog/product/16050122'
    },
    {
      id: 'thermo-16170078', name: '牛血清（小牛血清）', nameEn: 'Bovine Calf Serum',
      vendor: 'Gibco', cat: '16170078', size: '500 mL', category: 'serum',
      priceUsd: 110, // （典型值）
      note: 'BCS（小牛血清）；3T3-L1 等按 ATCC 推荐使用 10% 牛血清',
      usedFor: ['t3l1'], aliases: ['bcs', 'bovine calf serum', '牛血清'],
      url: 'https://www.thermofisher.com/order/catalog/product/16170078'
    },
    {
      id: 'thermo-25200056', name: '胰蛋白酶-EDTA (0.25%)', nameEn: 'Trypsin-EDTA (0.25%), phenol red',
      vendor: 'Gibco', cat: '25200056', size: '100 mL', category: 'dissociation',
      priceUsd: 25, // （典型值）
      note: '0.25% 胰酶 + 0.02% EDTA；贴壁细胞常规消化，T-75 用 2–3 mL（ATCC）',
      usedFor: ['hela', 'hek293', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3', 'chok1',
        'cos7', 'u2os', 'pc3', 'caco2', 'raw2647', 'mdck', 'vero', 'l929', 't3l1'],
      aliases: ['trypsin', 'trypsin-edta', '胰酶'],
      url: 'https://www.thermofisher.com/order/catalog/product/25200056'
    },
    {
      id: 'thermo-25300054', name: '胰蛋白酶-EDTA (0.05%)', nameEn: 'Trypsin-EDTA (0.05%)',
      vendor: 'Gibco', cat: '25300054', size: '100 mL', category: 'dissociation',
      priceUsd: 25, // （典型值）
      note: '0.05% 胰酶 + 0.53 mM EDTA；更温和，适合原代与敏感细胞消化',
      usedFor: [], aliases: ['trypsin 0.05', '低浓度胰酶'],
      url: 'https://www.thermofisher.com/order/catalog/product/25300054'
    },
    {
      id: 'thermo-12605010', name: 'TrypLE Express 消化酶', nameEn: 'TrypLE Express (1X), phenol red',
      vendor: 'Gibco', cat: '12605010', size: '100 mL', category: 'dissociation',
      priceUsd: 60, // （典型值）
      note: '重组胰酶替代物，室温稳定、对细胞更温和；可用血清或抑制剂终止',
      usedFor: [], aliases: ['tryple', 'tryple express'],
      url: 'https://www.thermofisher.com/order/catalog/product/12605010'
    },
    {
      id: 'thermo-12604013', name: 'TrypLE Select 消化酶', nameEn: 'TrypLE Select (1X)',
      vendor: 'Gibco', cat: '12604013', size: '100 mL', category: 'dissociation',
      priceUsd: 65, // （典型值）
      note: '无动物源（AOF）重组胰酶替代物，适合需要规避动物源成分的培养',
      usedFor: [], aliases: ['tryple select'],
      url: 'https://www.thermofisher.com/order/catalog/product/12604013'
    },
    {
      id: 'thermo-17104019', name: 'IV 型胶原酶', nameEn: 'Collagenase Type IV',
      vendor: 'Gibco', cat: '17104019', size: '1 g', category: 'dissociation',
      priceUsd: 90, // （典型值）
      note: '来源于溶组织梭菌的 IV 型胶原酶；常用于组织解离与胰岛/干细胞处理',
      usedFor: [], aliases: ['collagenase iv', '胶原酶'],
      url: 'https://www.thermofisher.com/order/catalog/product/17104019'
    },
    {
      id: 'thermo-18047019', name: 'DNase I（无 RNase）', nameEn: 'DNase I (RNase-free)',
      vendor: 'Gibco', cat: '18047019', size: '100 mg', category: 'dissociation',
      priceUsd: 70, // （典型值）
      note: '无 RNase 的 DNase I；组织解离时降解游离 DNA、防止细胞成团',
      usedFor: [], aliases: ['dnase', 'dnase i'],
      url: 'https://www.thermofisher.com/order/catalog/product/18047019'
    },
    {
      id: 'thermo-15140122', name: '青霉素-链霉素 (10,000 U/mL)', nameEn: 'Penicillin-Streptomycin (10,000 U/mL)',
      vendor: 'Gibco', cat: '15140122', size: '100 mL', category: 'antibiotic',
      priceUsd: 20, // （典型值）
      note: '青链霉素 100X 母液，终浓度 100 U/mL + 100 µg/mL；会掩盖低水平污染，对支原体/真菌无效',
      usedFor: ['hela', 'hek293', 'hek293t', 'a549', 'mcf7', 'hepg2', 'huh7', 'nih3t3',
        'chok1', 'cos7', 'u2os', 'shsy5y', 'pc3', 'caco2', 'jurkat', 'k562', 'thp1',
        'raw2647', 'mdck', 'vero', 'l929', 't3l1', 'ipsc'],
      aliases: ['pen-strep', 'penicillin streptomycin', '青链霉素', '双抗'],
      url: 'https://www.thermofisher.com/order/catalog/product/15140122'
    },
    {
      id: 'thermo-15240062', name: '抗生素-抗真菌素 (100X)', nameEn: 'Antibiotic-Antimycotic (100X)',
      vendor: 'Gibco', cat: '15240062', size: '100 mL', category: 'antibiotic',
      priceUsd: 35, // （典型值）
      note: '含青霉素 10,000 U/mL + 链霉素 10,000 µg/mL + 两性霉素 B 25 µg/mL；即 Anti-Anti',
      usedFor: [], aliases: ['anti-anti', 'antibiotic antimycotic'],
      url: 'https://www.thermofisher.com/order/catalog/product/15240062'
    },
    {
      id: 'thermo-15290026', name: '两性霉素 B (250 µg/mL)', nameEn: 'Amphotericin B (250 µg/mL)',
      vendor: 'Gibco', cat: '15290026', size: '100 mL', category: 'antibiotic',
      priceUsd: 30, // （典型值）
      note: '抗真菌抗生素；有细胞毒，终浓度 0.25–2.5 µg/mL，真菌污染通常直接丢弃更稳妥',
      usedFor: [], aliases: ['amphotericin', 'fungizone', '两性霉素'],
      url: 'https://www.thermofisher.com/order/catalog/product/15290026'
    },
    {
      id: 'thermo-10131035', name: 'Geneticin (G418 硫酸盐)', nameEn: 'Geneticin (G418 Sulfate), 50 mg/mL',
      vendor: 'Gibco', cat: '10131035', size: '20 mL', category: 'antibiotic',
      priceUsd: 120, // （典型值）
      note: '真核细胞筛选抗生素（新霉素类似物）；稳定转染细胞筛选常用 200–1000 µg/mL',
      usedFor: [], aliases: ['g418', 'geneticin', 'neomycin'],
      url: 'https://www.thermofisher.com/order/catalog/product/10131035'
    },
    {
      id: 'thermo-a1113803', name: '嘌呤霉素 (10 mg/mL)', nameEn: 'Puromycin (10 mg/mL)',
      vendor: 'Gibco', cat: 'A1113803', size: '10 x 1 mL', category: 'antibiotic',
      priceUsd: 120, // （典型值）
      note: '快速起效的蛋白合成抑制剂类筛选抗生素；常用 1–10 µg/mL 筛选稳定转染株',
      usedFor: [], aliases: ['puromycin', 'puro', '嘌呤霉素'],
      url: 'https://www.thermofisher.com/order/catalog/product/A1113803'
    },
    {
      id: 'thermo-a1113903', name: '杀稻瘟菌素 S (10 mg/mL)', nameEn: 'Blasticidin S HCl (10 mg/mL)',
      vendor: 'Gibco', cat: 'A1113903', size: '10 x 1 mL', category: 'antibiotic',
      priceUsd: 130, // （典型值）
      note: '强效筛选抗生素（bsd/bla 标记）；常用 2–10 µg/mL，作用快、需及时换液',
      usedFor: [], aliases: ['blasticidin', 'bsd', '杀稻瘟菌素'],
      url: 'https://www.thermofisher.com/order/catalog/product/A1113903'
    },
    {
      id: 'thermo-10687010', name: '潮霉素 B (50 mg/mL)', nameEn: 'Hygromycin B (50 mg/mL)',
      vendor: 'Gibco', cat: '10687010', size: '20 mL', category: 'antibiotic',
      priceUsd: 110, // （典型值）
      note: '氨基糖苷类筛选抗生素（hph 标记）；真核与原核通用，常用 50–500 µg/mL',
      usedFor: [], aliases: ['hygromycin', 'hygro', '潮霉素'],
      url: 'https://www.thermofisher.com/order/catalog/product/10687010'
    },
    {
      id: 'thermo-cb-40230', name: 'Matrigel 基质胶 (GFR)', nameEn: 'Matrigel Matrix, Growth Factor Reduced',
      vendor: 'Gibco', cat: 'CB-40230', size: '10 mL', category: 'matrix',
      priceUsd: 400, // （典型值）
      note: '生长因子减低的基底膜基质；用于 iPSC 无饲养层培养的铺板包被，需 4 °C 操作防凝固',
      usedFor: ['ipsc'], aliases: ['matrigel', '基质胶'],
      url: 'https://www.thermofisher.com/order/catalog/product/CB-40230'
    },
    {
      id: 'thermo-a14700', name: '重组人 Vitronectin (VTN-N)', nameEn: 'Vitronectin (VTN-N) Recombinant Human Protein, Truncated',
      vendor: 'Gibco', cat: 'A14700', size: '1 mL', category: 'matrix',
      priceUsd: 350, // （典型值）
      note: '截短型重组人玻连蛋白，成分明确；iPSC 无饲养层铺板的 Matrigel 替代方案（该产品已停产）',
      usedFor: ['ipsc'], aliases: ['vitronectin', 'vtn-n', '玻连蛋白'],
      url: 'https://www.thermofisher.com/order/catalog/product/A14700'
    },
    {
      id: 'thermo-33016015', name: '人纤连蛋白', nameEn: 'Fibronectin, Human Plasma',
      vendor: 'Gibco', cat: '33016015', size: '1 mg', category: 'matrix',
      priceUsd: 90, // （典型值）
      note: '人血浆来源纤连蛋白；用于促进贴壁与铺板包被（如原代细胞、干细胞）',
      usedFor: [], aliases: ['fibronectin', '纤连蛋白'],
      url: 'https://www.thermofisher.com/order/catalog/product/33016015'
    },
    {
      id: 'thermo-a3890401', name: '多聚-D-赖氨酸', nameEn: 'Poly-D-Lysine',
      vendor: 'Gibco', cat: 'A3890401', size: '50 mL', category: 'matrix',
      priceUsd: 60, // （典型值）
      note: '合成多肽包被试剂，提高难贴壁细胞（神经元等）的黏附；比多聚-L-赖氨酸更耐降解',
      usedFor: [], aliases: ['poly-d-lysine', 'pdl'],
      url: 'https://www.thermofisher.com/order/catalog/product/A3890401'
    },
    {
      id: 'thermo-23017015', name: '小鼠层粘连蛋白', nameEn: 'Laminin, Mouse',
      vendor: 'Gibco', cat: '23017015', size: '1 mg', category: 'matrix',
      priceUsd: 220, // （典型值）
      note: 'Engelbreth-Holm-Swarm 小鼠肿瘤来源层粘连蛋白；神经与肌肉细胞铺板常用',
      usedFor: [], aliases: ['laminin', '层粘连蛋白'],
      url: 'https://www.thermofisher.com/order/catalog/product/23017015'
    },
    {
      id: 'thermo-l3000015', name: 'Lipofectamine 3000 转染试剂', nameEn: 'Lipofectamine 3000 Transfection Reagent',
      vendor: 'Gibco', cat: 'L3000015', size: '1.5 mL', category: 'other',
      priceUsd: 500, // （典型值）
      note: '脂质体转染试剂，适合质粒 DNA 高效转染多种细胞；配合 Opti-MEM 稀释',
      usedFor: [], aliases: ['lipofectamine 3000', 'lipo3000'],
      url: 'https://www.thermofisher.com/order/catalog/product/L3000015'
    },
    {
      id: 'thermo-13778150', name: 'Lipofectamine RNAiMAX 转染试剂', nameEn: 'Lipofectamine RNAiMAX Transfection Reagent',
      vendor: 'Gibco', cat: '13778150', size: '0.75 mL', category: 'other',
      priceUsd: 400, // （典型值）
      note: '专用于 siRNA/miRNA 的高效低毒转染试剂；配合 Opti-MEM 稀释',
      usedFor: [], aliases: ['rnaiMAX', 'lipofectamine rnaimax'],
      url: 'https://www.thermofisher.com/order/catalog/product/13778150'
    },
    {
      id: 'thermo-h3570', name: 'Hoechst 33342 核染料', nameEn: 'Hoechst 33342',
      vendor: 'Gibco', cat: 'H3570', size: '10 mL', category: 'other',
      priceUsd: 150, // （典型值）
      note: '可透膜的蓝色荧光 DNA 染料；活细胞/固定细胞核染色，激发约 350 nm',
      usedFor: [], aliases: ['hoechst', 'hoechst 33342'],
      url: 'https://www.thermofisher.com/order/catalog/product/H3570'
    },
    {
      id: 'thermo-d1306', name: 'DAPI 核染料', nameEn: 'DAPI',
      vendor: 'Gibco', cat: 'D1306', size: '10 mg', category: 'other',
      priceUsd: 90, // （典型值）
      note: '细胞不可透膜的蓝色荧光 DNA 染料；固定/透化后核染色，激发约 358 nm',
      usedFor: [], aliases: ['dapi'],
      url: 'https://www.thermofisher.com/order/catalog/product/D1306'
    },
    {
      id: 'thermo-15250061', name: '台盼蓝染液 0.4%', nameEn: 'Trypan Blue Stain 0.4%',
      vendor: 'Gibco', cat: '15250061', size: '100 mL', category: 'other',
      priceUsd: 30, // （典型值）
      note: '0.4% 台盼蓝；血球计数板/自动计数仪死活细胞计数，活细胞排斥染料',
      usedFor: [], aliases: ['trypan blue', '台盼蓝'],
      url: 'https://www.thermofisher.com/order/catalog/product/15250061'
    },
    {
      id: 'thermo-dal1100', name: 'alamarBlue 细胞活力试剂', nameEn: 'alamarBlue Cell Viability Reagent',
      vendor: 'Gibco', cat: 'DAL1100', size: '25 mL', category: 'other',
      priceUsd: 200, // （典型值）
      note: '基于刃天青的代谢活力/增殖检测试剂；颜色由蓝变红，可连续监测',
      usedFor: [], aliases: ['alamarblue', 'resazurin'],
      url: 'https://www.thermofisher.com/order/catalog/product/DAL1100'
    },
    {
      id: 'thermo-a13261', name: 'PrestoBlue 细胞活力试剂', nameEn: 'PrestoBlue Cell Viability Reagent',
      vendor: 'Gibco', cat: 'A13261', size: '10 mL', category: 'other',
      priceUsd: 180, // （典型值）
      note: '刃天青类细胞活力检测试剂，比 alamarBlue 更快更灵敏；可连续监测',
      usedFor: [], aliases: ['prestoblue'],
      url: 'https://www.thermofisher.com/order/catalog/product/A13261'
    },
    {
      id: 'thermo-c7025', name: 'CellTracker 绿 CMFDA 荧光探针', nameEn: 'CellTracker Green CMFDA',
      vendor: 'Gibco', cat: 'C7025', size: '1 mg', category: 'other',
      priceUsd: 250, // （典型值）
      note: '可自由穿膜的绿色荧光细胞示踪探针；标记后可在细胞内长期保留，用于追踪/共培养',
      usedFor: [], aliases: ['celltracker', 'cmfda', 'cell tracker green'],
      url: 'https://www.thermofisher.com/order/catalog/product/C7025'
    },
    {
      id: 'thermo-14190144', name: 'D-PBS（无钙镁）', nameEn: 'DPBS, no calcium, no magnesium',
      vendor: 'Gibco', cat: '14190144', size: '500 mL', category: 'other',
      priceUsd: 15, // （典型值）
      note: 'Dulbecco 磷酸缓冲液，无 Ca²⁺/Mg²⁺；洗涤、稀释与消化前冲洗常用',
      usedFor: [], aliases: ['dpbs', 'd-pbs', 'pbs'],
      url: 'https://www.thermofisher.com/order/catalog/product/14190144'
    },
    {
      id: 'thermo-10010023', name: 'PBS 磷酸缓冲液 pH 7.4', nameEn: 'PBS, pH 7.4 (1X)',
      vendor: 'Gibco', cat: '10010023', size: '500 mL', category: 'other',
      priceUsd: 12, // （典型值）
      note: '1X PBS（含 Ca²⁺/Mg²⁺）；免疫染色、洗涤与缓冲用途',
      usedFor: [], aliases: ['pbs', 'phosphate buffered saline'],
      url: 'https://www.thermofisher.com/order/catalog/product/10010023'
    },
    {
      id: 'thermo-156340', name: 'Nunc T-25 培养瓶', nameEn: 'Nunc EasYFlask T-25, vented',
      vendor: 'Thermo Fisher', cat: '156340', size: 'case of 200', category: 'plastic',
      priceUsd: 250, // （典型值）
      note: '25 cm² 通气盖 TC 处理培养瓶；复苏与少量扩增常用（工作体积 4–7.5 mL）',
      usedFor: [], aliases: ['t25', 't-25', '培养瓶'],
      url: 'https://www.thermofisher.com/order/catalog/product/156340'
    },
    {
      id: 'thermo-156499', name: 'Nunc T-75 培养瓶', nameEn: 'Nunc EasYFlask T-75, vented',
      vendor: 'Thermo Fisher', cat: '156499', size: 'case of 100', category: 'plastic',
      priceUsd: 300, // （典型值）
      note: '75 cm² 通气盖 TC 处理培养瓶；常规维持培养主力（工作体积 10–22.5 mL）',
      usedFor: [], aliases: ['t75', 't-75', '培养瓶'],
      url: 'https://www.thermofisher.com/order/catalog/product/156499'
    },
    {
      id: 'thermo-159910', name: 'Nunc T-175 培养瓶', nameEn: 'Nunc EasYFlask T-175, vented',
      vendor: 'Thermo Fisher', cat: '159910', size: 'case of 30', category: 'plastic',
      priceUsd: 350, // （典型值）
      note: '175 cm² 通气盖 TC 处理培养瓶；大批量扩增用（工作体积 25–52.5 mL）',
      usedFor: [], aliases: ['t175', 't-175', '培养瓶'],
      url: 'https://www.thermofisher.com/order/catalog/product/159910'
    },
    {
      id: 'thermo-167008', name: 'Nunc 96 孔板', nameEn: 'Nunc MicroWell 96-well plate, flat bottom',
      vendor: 'Thermo Fisher', cat: '167008', size: 'case of 50', category: 'plastic',
      priceUsd: 200, // （典型值）
      note: '96 孔平底 TC 处理板（每孔 0.32 cm²，0.1–0.2 mL）；检测与筛选常用',
      usedFor: [], aliases: ['96 well', '96孔板'],
      url: 'https://www.thermofisher.com/order/catalog/product/167008'
    },
    {
      id: 'thermo-377267', name: 'Nunc 冻存管 1.8 mL', nameEn: 'Nunc CryoTubes 1.8 mL',
      vendor: 'Thermo Fisher', cat: '377267', size: 'case of 1800', category: 'plastic',
      priceUsd: 500, // （典型值）
      note: '1.8 mL 内旋盖冻存管，适合液氮气相保存；配 CryoStor/FBS+DMSO 使用',
      usedFor: [], aliases: ['cryovial', '冻存管', 'cryotube'],
      url: 'https://www.thermofisher.com/order/catalog/product/377267'
    },
    {
      id: 'thermo-5100-0001', name: 'Mr. Frosty 程序降温盒', nameEn: 'Nalgene Mr. Frosty Freezing Container',
      vendor: 'Thermo Fisher', cat: '5100-0001', size: '1 each', category: 'plastic',
      priceUsd: 60, // （典型值）
      note: '异丙醇程序降温盒，约 -1 °C/min 降温至 -80 °C；冻存时提高存活率',
      usedFor: [], aliases: ['mr frosty', '程序降温盒'],
      url: 'https://www.thermofisher.com/order/catalog/product/5100-0001'
    },

    /* ==================== ScienCell ==================== */

    {
      id: 'sciencell-1801', name: '人星形胶质细胞培养基', nameEn: 'Astrocyte Medium',
      vendor: 'ScienCell', cat: '1801', size: '500 mL', category: 'complete-medium',
      priceUsd: 200, // （典型值）
      note: 'ScienCell 人星形胶质细胞专用完全培养基；含基础液、FBS 与星形胶质细胞生长添加剂',
      usedFor: [], aliases: ['astrocyte medium', '星形胶质细胞培养基'],
      url: 'https://sciencellonline.com/en/astrocyte-medium/'
    },
    {
      id: 'sciencell-1852', name: '星形胶质细胞生长添加剂', nameEn: 'Astrocyte Growth Supplement',
      vendor: 'ScienCell', cat: '1852', size: '5 mL', category: 'supplement',
      priceUsd: 120, // （典型值）
      note: '星形胶质细胞培养基的 100X 生长添加剂组分（可单独补货）',
      usedFor: [], aliases: ['ags', 'astrocyte growth supplement'],
      url: 'https://sciencellonline.com/en/astrocyte-growth-supplement/'
    },
    {
      id: 'sciencell-0403', name: '多聚-L-赖氨酸溶液 (1 mg/mL)', nameEn: 'Poly-L-Lysine Solution',
      vendor: 'ScienCell', cat: '0403', size: '100 mL', category: 'matrix',
      priceUsd: 70, // （典型值）
      note: '1 mg/mL 多聚-L-赖氨酸溶液；用于改善神经元等难贴壁细胞的黏附（注意：非 0413）',
      usedFor: [], aliases: ['poly-l-lysine', 'pll', '多聚赖氨酸'],
      url: 'https://sciencellonline.com/en/poly-l-lysine/'
    },
    {
      id: 'sciencell-8248', name: '人纤连蛋白', nameEn: 'Fibronectin, Human',
      vendor: 'ScienCell', cat: '8248', size: '1 mg', category: 'matrix',
      priceUsd: 90, // （典型值）
      note: '人纤连蛋白；铺板包被以促进贴壁（货号待核实）',
      usedFor: [], aliases: ['fibronectin', '纤连蛋白'],
      url: 'https://sciencellonline.com/en/fibronectin/'
    },
    {
      id: 'sciencell-1001', name: '内皮细胞培养基 ECM', nameEn: 'Endothelial Cell Medium',
      vendor: 'ScienCell', cat: '1001', size: '500 mL', category: 'complete-medium',
      priceUsd: 250, // （典型值）
      note: 'ScienCell 内皮细胞专用完全培养基（ECM）；含 ECGS 与 FBS',
      usedFor: [], aliases: ['ecm', 'endothelial cell medium', '内皮细胞培养基'],
      url: 'https://sciencellonline.com/en/endothelial-cell-medium/'
    },
    {
      id: 'sciencell-0010', name: '胎牛血清（ScienCell）', nameEn: 'Fetal Bovine Serum',
      vendor: 'ScienCell', cat: '0010', size: '500 mL', category: 'serum',
      priceUsd: 150, // （典型值）
      note: 'ScienCell 配套 FBS；与其专用培养基搭配使用',
      usedFor: [], aliases: ['fbs', 'fetal bovine serum'],
      url: 'https://sciencellonline.com/en/fetal-bovine-serum/'
    },
    {
      id: 'sciencell-0503', name: '青链霉素溶液（ScienCell）', nameEn: 'Penicillin-Streptomycin Solution',
      vendor: 'ScienCell', cat: '0503', size: '100 mL', category: 'antibiotic',
      priceUsd: 40, // （典型值）
      note: 'ScienCell 青链霉素 100X 溶液；常规培养防污染',
      usedFor: [], aliases: ['pen-strep', '青链霉素'],
      url: 'https://sciencellonline.com/en/penicillin-streptomycin-solution/'
    },
    {
      id: 'sciencell-1901', name: '人小胶质细胞培养基', nameEn: 'Microglia Medium',
      vendor: 'ScienCell', cat: '1901', size: '500 mL', category: 'complete-medium',
      priceUsd: 250, // （典型值）
      note: 'ScienCell 人小胶质细胞专用完全培养基；含小胶质细胞生长添加剂与 FBS',
      usedFor: [], aliases: ['microglia medium', '小胶质细胞培养基'],
      url: 'https://sciencellonline.com/en/microglia-medium/'
    },
    {
      id: 'sciencell-1631', name: '少突胶质前体细胞培养基', nameEn: 'Oligodendrocyte Precursor Cell Medium',
      vendor: 'ScienCell', cat: '1631', size: '500 mL', category: 'complete-medium',
      priceUsd: 300, // （典型值）
      note: 'ScienCell 少突胶质前体细胞（OPC）专用完全培养基',
      usedFor: [], aliases: ['opc medium', '少突胶质'],
      url: 'https://sciencellonline.com/en/oligodendrocyte-precursor-cell-medium/'
    },
    {
      id: 'sciencell-1521', name: '神经干细胞培养基', nameEn: 'Neural Stem Cell Medium',
      vendor: 'ScienCell', cat: '1521', size: '500 mL', category: 'complete-medium',
      priceUsd: 300, // （典型值）
      note: 'ScienCell 神经干细胞（NSC）专用完全培养基；含生长添加剂',
      usedFor: [], aliases: ['nsc medium', '神经干细胞培养基'],
      url: 'https://sciencellonline.com/en/neural-stem-cell-medium/'
    },
    {
      id: 'sciencell-1121', name: 'DMEM 培养基（ScienCell）', nameEn: 'DMEM (ScienCell)',
      vendor: 'ScienCell', cat: '1121', size: '500 mL', category: 'basal-medium',
      priceUsd: 20, // （典型值）
      note: 'ScienCell 品牌 DMEM 基础培养基；与其原代细胞培养配套（货号待核实）',
      usedFor: [], aliases: ['dmem'],
      url: 'https://sciencellonline.com/en/dmem/'
    },

    /* ==================== Corning ==================== */

    {
      id: 'corning-354234', name: 'Matrigel 基质胶（LDEV-free）', nameEn: 'Corning Matrigel Basement Membrane Matrix, LDEV-free',
      vendor: 'Corning', cat: '354234', size: '10 mL', category: 'matrix',
      priceUsd: 380, // （典型值）
      note: '无乳酸脱氢酶升高病毒的基底膜基质；iPSC 无饲养层铺板与类器官培养常用，需 4 °C 操作',
      usedFor: ['ipsc'], aliases: ['matrigel', '基质胶'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Extracellular-Matrices-and-Coatings/Matrigel-Matrix/p/354234'
    },
    {
      id: 'corning-354277', name: 'Matrigel 基质胶（hESC 合格级）', nameEn: 'Corning Matrigel hESC-Qualified Matrix',
      vendor: 'Corning', cat: '354277', size: '5 mL', category: 'matrix',
      priceUsd: 300, // （典型值）
      note: '经人 ES/iPS 细胞铺板验证的 Matrigel 批次；iPSC 培养的批次一致性保障',
      usedFor: ['ipsc'], aliases: ['matrigel hesc', 'hESC-qualified matrigel'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Extracellular-Matrices-and-Coatings/Matrigel-Matrix/p/354277'
    },
    {
      id: 'corning-354236', name: '鼠尾胶原 I', nameEn: 'Corning Collagen I, Rat Tail',
      vendor: 'Corning', cat: '354236', size: '100 mg', category: 'matrix',
      priceUsd: 150, // （典型值）
      note: '大鼠尾腱来源 I 型胶原（0.02 N 乙酸溶液）；铺板包被与 3D 凝胶常用',
      usedFor: [], aliases: ['collagen i', 'rat tail collagen', '胶原'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Extracellular-Matrices-and-Coatings/Collagen-I-Rat-Tail/p/354236'
    },
    {
      id: 'corning-354008', name: '人纤连蛋白（Corning）', nameEn: 'Corning Fibronectin, Human',
      vendor: 'Corning', cat: '354008', size: '1 mg', category: 'matrix',
      priceUsd: 100, // （典型值）
      note: '人血浆纤连蛋白；促进贴壁与铺板包被',
      usedFor: [], aliases: ['fibronectin', '纤连蛋白'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Extracellular-Matrices-and-Coatings/Fibronectin/p/354008'
    },
    {
      id: 'corning-354253', name: 'Cell Recovery Solution 回收液', nameEn: 'Corning Cell Recovery Solution',
      vendor: 'Corning', cat: '354253', size: '100 mL', category: 'other',
      priceUsd: 100, // （典型值）
      note: '温和溶解 Matrigel 而回收其上的细胞（4 °C 孵育）；用于从基质胶中收获 iPSC/类器官',
      usedFor: ['ipsc'], aliases: ['cell recovery solution', '回收液'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Extracellular-Matrices-and-Coatings/Cell-Recovery-Solution/p/354253'
    },
    {
      id: 'corning-430641', name: 'Corning T-75 培养瓶', nameEn: 'Corning TC-treated T-75 Flask',
      vendor: 'Corning', cat: '430641', size: 'case of 100', category: 'plastic',
      priceUsd: 200, // （典型值）
      note: '75 cm² TC 处理培养瓶，带通气盖；常规维持培养主力',
      usedFor: [], aliases: ['t75', 't-75', '培养瓶'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Cell-Culture-Flasks/p/430641'
    },
    {
      id: 'corning-430639', name: 'Corning T-25 培养瓶', nameEn: 'Corning TC-treated T-25 Flask',
      vendor: 'Corning', cat: '430639', size: 'case of 200', category: 'plastic',
      priceUsd: 180, // （典型值）
      note: '25 cm² TC 处理培养瓶；复苏与少量扩增常用',
      usedFor: [], aliases: ['t25', 't-25', '培养瓶'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Cell-Culture-Flasks/p/430639'
    },
    {
      id: 'corning-431080', name: 'Corning T-175 培养瓶', nameEn: 'Corning TC-treated T-175 Flask',
      vendor: 'Corning', cat: '431080', size: 'case of 40', category: 'plastic',
      priceUsd: 300, // （典型值）
      note: '175 cm² TC 处理培养瓶；大批量扩增用',
      usedFor: [], aliases: ['t175', 't-175', '培养瓶'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Cell-Culture-Flasks/p/431080'
    },
    {
      id: 'corning-430167', name: 'Corning 100 mm 培养皿', nameEn: 'Corning 100 mm TC-treated Dish',
      vendor: 'Corning', cat: '430167', size: 'case of 200', category: 'plastic',
      priceUsd: 200, // （典型值）
      note: '100 mm（约 55 cm²）TC 处理培养皿；工作体积 10–15 mL',
      usedFor: [], aliases: ['10 cm dish', '培养皿'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Cell-Culture-Dishes/p/430167'
    },
    {
      id: 'corning-3516', name: 'Corning 6 孔板', nameEn: 'Corning 6-well Clear TC-treated Plate',
      vendor: 'Corning', cat: '3516', size: 'case of 50', category: 'plastic',
      priceUsd: 150, // （典型值）
      note: '6 孔板（每孔 9.6 cm²，2–3 mL）；扩增、转染与检测常用',
      usedFor: [], aliases: ['6 well', '6孔板'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Multiwell-Plates/p/3516'
    },
    {
      id: 'corning-3524', name: 'Corning 24 孔板', nameEn: 'Corning 24-well Clear TC-treated Plate',
      vendor: 'Corning', cat: '3524', size: 'case of 100', category: 'plastic',
      priceUsd: 200, // （典型值）
      note: '24 孔板（每孔 1.9 cm²，0.5–1 mL）；免疫染色与常规检测常用',
      usedFor: [], aliases: ['24 well', '24孔板'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Multiwell-Plates/p/3524'
    },
    {
      id: 'corning-3599', name: 'Corning 96 孔板', nameEn: 'Corning 96-well Clear TC-treated Plate',
      vendor: 'Corning', cat: '3599', size: 'case of 100', category: 'plastic',
      priceUsd: 250, // （典型值）
      note: '96 孔平底板（每孔 0.32 cm²，0.1–0.2 mL）；高通量检测常用',
      usedFor: [], aliases: ['96 well', '96孔板'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Multiwell-Plates/p/3599'
    },
    {
      id: 'corning-3474', name: 'Corning 384 孔板', nameEn: 'Corning 384-well Clear TC-treated Plate',
      vendor: 'Corning', cat: '3474', size: 'case of 50', category: 'plastic',
      priceUsd: 400, // （典型值）
      note: '384 孔板（每孔约 0.084 cm²，25–50 µL）；高通量筛选',
      usedFor: [], aliases: ['384 well', '384孔板'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Multiwell-Plates/p/3474'
    },
    {
      id: 'corning-3471', name: 'Transwell 6 孔嵌套（3 µm）', nameEn: 'Corning Transwell Insert, 6-well, 3.0 µm',
      vendor: 'Corning', cat: '3471', size: 'case of 12', category: 'plastic',
      priceUsd: 150, // （典型值）
      note: '6 孔 Transwell 渗透性嵌套（3 µm 聚碳酸酯膜）；共培养与迁移/屏障实验',
      usedFor: [], aliases: ['transwell', 'insert', '嵌套'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Permeable-Supports/p/3471'
    },
    {
      id: 'corning-3261', name: '超低吸附 96 孔板', nameEn: 'Corning Ultra-Low Attachment 96-well Plate',
      vendor: 'Corning', cat: '3261', size: 'case of 24', category: 'plastic',
      priceUsd: 350, // （典型值）
      note: '超低吸附表面 96 孔圆底板；用于 3D 球体/类器官形成与悬浮培养',
      usedFor: [], aliases: ['ultra low attachment', '低吸附', '球体'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/Multiwell-Plates/p/3261'
    },
    {
      id: 'corning-cellstack', name: 'Corning CellSTACK 细胞工厂', nameEn: 'Corning CellSTACK Culture Chamber',
      vendor: 'Corning', cat: '', size: '1-layer', category: 'plastic',
      priceUsd: 400, // （典型值）
      note: '多层细胞工厂（1 层 636 cm²）；大规模扩增用（货号待核实）',
      usedFor: [], aliases: ['cellstack', '细胞工厂'],
      url: 'https://ecatalog.corning.com/life-sciences/b2c/US/en/Surfaces/CellSTACK-Culture-Chambers'
    },

    /* ==================== Sigma-Aldrich ==================== */

    {
      id: 'sigma-d2650', name: 'DMSO（细胞培养级）', nameEn: 'Dimethyl sulfoxide, cell culture grade',
      vendor: 'Sigma-Aldrich', cat: 'D2650', size: '100 mL', category: 'other',
      priceUsd: 60, // （典型值）
      note: '细胞培养级二甲基亚砜；冻存液常用 5–10%，也是难溶小分子的溶剂',
      usedFor: [], aliases: ['dmso', '二甲基亚砜'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/d2650'
    },
    {
      id: 'sigma-i9278', name: '胰岛素（牛胰）', nameEn: 'Insulin from bovine pancreas',
      vendor: 'Sigma-Aldrich', cat: 'I9278', size: '100 mg', category: 'supplement',
      priceUsd: 80, // （典型值）
      note: '牛胰岛素；3T3-L1 分化约 1.7 µM、MCF-7 约 11 µg/mL，亦用于 ITS/无血清培养',
      usedFor: ['t3l1', 'mcf7'], aliases: ['insulin', '胰岛素'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/i9278'
    },
    {
      id: 'sigma-d4902', name: '地塞米松', nameEn: 'Dexamethasone',
      vendor: 'Sigma-Aldrich', cat: 'D4902', size: '100 mg', category: 'supplement',
      priceUsd: 60, // （典型值）
      note: '合成糖皮质激素；3T3-L1 成脂分化用 1 µM，亦用于多种分化方案',
      usedFor: ['t3l1'], aliases: ['dexamethasone', 'dex', '地塞米松'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/d4902'
    },
    {
      id: 'sigma-i5879', name: 'IBMX', nameEn: '3-Isobutyl-1-methylxanthine',
      vendor: 'Sigma-Aldrich', cat: 'I5879', size: '100 mg', category: 'supplement',
      priceUsd: 50, // （典型值）
      note: '磷酸二酯酶抑制剂；3T3-L1 成脂分化用 0.5 mM，与地塞米松/胰岛素组成分化鸡尾酒',
      usedFor: ['t3l1'], aliases: ['ibmx', 'isobutylmethylxanthine'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/i5879'
    },
    {
      id: 'sigma-p8139', name: 'PMA (佛波酯)', nameEn: 'Phorbol 12-myristate 13-acetate',
      vendor: 'Sigma-Aldrich', cat: 'P8139', size: '1 mg', category: 'supplement',
      priceUsd: 60, // （典型值）
      note: 'PKC 激活剂；THP-1 常用 20–100 nM 诱导巨噬细胞分化，与 LPS 联用激活',
      usedFor: ['thp1'], aliases: ['pma', 'tpa', '佛波酯'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/p8139'
    },
    {
      id: 'sigma-l4391', name: 'LPS（大肠杆菌 O111:B4）', nameEn: 'Lipopolysaccharide from E. coli O111:B4',
      vendor: 'Sigma-Aldrich', cat: 'L4391', size: '1 mg', category: 'other',
      priceUsd: 100, // （典型值）
      note: '脂多糖（TLR4 激动剂）；RAW 264.7/THP-1 常用 100 ng/mL–1 µg/mL 诱导炎症反应',
      usedFor: ['raw2647', 'thp1'], aliases: ['lps', 'lipopolysaccharide', '脂多糖'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/l4391'
    },
    {
      id: 'sigma-l6529', name: 'LPS（大肠杆菌 O55:B5）', nameEn: 'Lipopolysaccharide from E. coli O55:B5',
      vendor: 'Sigma-Aldrich', cat: 'L6529', size: '1 mg', category: 'other',
      priceUsd: 100, // （典型值）
      note: '另一血清型脂多糖；巨噬细胞活化与炎症模型常用',
      usedFor: ['raw2647', 'thp1'], aliases: ['lps o55', 'lipopolysaccharide'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/l6529'
    },
    {
      id: 'sigma-h9268', name: 'Polybrene（聚凝胺）', nameEn: 'Hexadimethrine bromide (Polybrene)',
      vendor: 'Sigma-Aldrich', cat: 'H9268', size: '100 mg', category: 'other',
      priceUsd: 60, // （典型值）
      note: '逆转录病毒/慢病毒转导增强剂；常用 4–8 µg/mL 提高感染效率',
      usedFor: [], aliases: ['polybrene', 'hexadimethrine', '聚凝胺'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/h9268'
    },
    {
      id: 'sigma-p8833', name: '嘌呤霉素二盐酸盐', nameEn: 'Puromycin dihydrochloride',
      vendor: 'Sigma-Aldrich', cat: 'P8833', size: '25 mg', category: 'antibiotic',
      priceUsd: 80, // （典型值）
      note: '粉末状嘌呤霉素；配制成母液后用于稳定转染细胞筛选（1–10 µg/mL）',
      usedFor: [], aliases: ['puromycin', 'puro', '嘌呤霉素'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/p8833'
    },
    {
      id: 'sigma-t4799', name: '胰蛋白酶（猪胰）', nameEn: 'Trypsin from porcine pancreas',
      vendor: 'Sigma-Aldrich', cat: 'T4799', size: '100 mg', category: 'dissociation',
      priceUsd: 50, // （典型值）
      note: '猪胰来源胰蛋白酶粉末；自行配制消化液或用于组织解离',
      usedFor: [], aliases: ['trypsin', '胰酶'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/t4799'
    },
    {
      id: 'sigma-t6522', name: '大豆胰蛋白酶抑制剂', nameEn: 'Soybean Trypsin Inhibitor',
      vendor: 'Sigma-Aldrich', cat: 'T6522', size: '100 mg', category: 'dissociation',
      priceUsd: 90, // （典型值）
      note: '胰蛋白酶抑制剂；无血清培养中用于终止胰酶消化（血清可替代）',
      usedFor: [], aliases: ['soybean trypsin inhibitor', 'sbti', '胰酶抑制剂'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/t6522'
    },
    {
      id: 'sigma-y0503', name: 'Y-27632（ROCK 抑制剂）', nameEn: 'Y-27632 dihydrochloride',
      vendor: 'Sigma-Aldrich', cat: 'Y0503', size: '5 mg', category: 'supplement',
      priceUsd: 120, // （典型值）
      note: 'ROCK 抑制剂；iPSC 单细胞传代/复苏常用 10 µM，2D 培养可长期使用',
      usedFor: ['ipsc'], aliases: ['y-27632', 'rock inhibitor', 'y27632'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/y0503'
    },
    {
      id: 'sigma-a4544', name: 'L-抗坏血酸', nameEn: 'L-Ascorbic acid',
      vendor: 'Sigma-Aldrich', cat: 'A4544', size: '25 g', category: 'supplement',
      priceUsd: 40, // （典型值）
      note: '维生素 C；作为抗氧化剂与胶原合成辅因子，多种分化方案中补加（如 50 µg/mL）',
      usedFor: [], aliases: ['ascorbic acid', 'vitamin c', '抗坏血酸'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/a4544'
    },
    {
      id: 'sigma-b5887', name: '丁酸钠', nameEn: 'Sodium butyrate',
      vendor: 'Sigma-Aldrich', cat: 'B5887', size: '1 g', category: 'supplement',
      priceUsd: 50, // （典型值）
      note: '组蛋白去乙酰化酶抑制剂；用于提高重组蛋白表达与部分分化/重编程方案',
      usedFor: ['chok1'], aliases: ['sodium butyrate', '丁酸钠'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/b5887'
    },
    {
      id: 'sigma-f8775', name: '甲醛溶液 37%', nameEn: 'Formaldehyde solution, 37%',
      vendor: 'Sigma-Aldrich', cat: 'F8775', size: '500 mL', category: 'other',
      priceUsd: 50, // （典型值）
      note: '37% 甲醛溶液（福尔马林）；配成 4% 多聚甲醛用于细胞固定',
      usedFor: [], aliases: ['formaldehyde', 'formalin', '甲醛', '固定液'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/f8775'
    },
    {
      id: 'sigma-p6148', name: '多聚甲醛', nameEn: 'Paraformaldehyde',
      vendor: 'Sigma-Aldrich', cat: 'P6148', size: '100 g', category: 'other',
      priceUsd: 45, // （典型值）
      note: '多聚甲醛粉末；配制 4% PFA 固定液用于免疫荧光/流式前固定',
      usedFor: [], aliases: ['pfa', 'paraformaldehyde', '多聚甲醛'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/p6148'
    },
    {
      id: 'sigma-x100', name: 'Triton X-100', nameEn: 'Triton X-100',
      vendor: 'Sigma-Aldrich', cat: 'X100', size: '100 mL', category: 'other',
      priceUsd: 40, // （典型值）
      note: '非离子型去垢剂；0.1–0.5% 用于细胞透化（免疫染色）与膜蛋白提取',
      usedFor: [], aliases: ['triton', 'triton x-100', '透化'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/x100'
    },
    {
      id: 'sigma-m6250', name: '2-巯基乙醇', nameEn: '2-Mercaptoethanol',
      vendor: 'Sigma-Aldrich', cat: 'M6250', size: '100 mL', category: 'supplement',
      priceUsd: 45, // （典型值）
      note: '原液 14.3 M；配制成 55 mM（1000X）母液使用，THP-1 培养基需现加 0.05 mM',
      usedFor: ['thp1'], aliases: ['2-mercaptoethanol', '2-me', 'β-mercaptoethanol'],
      url: 'https://www.sigmaaldrich.com/US/en/product/sigma/m6250'
    },

    /* ==================== Lonza ==================== */

    {
      id: 'lonza-lt07-118', name: 'MycoAlert 支原体检测试剂盒', nameEn: 'MycoAlert Mycoplasma Detection Kit',
      vendor: 'Lonza', cat: 'LT07-118', size: '100 tests', category: 'other',
      priceUsd: 400, // （典型值）
      note: '基于荧光素酶的支原体快速检测（约 20 min）；常规 QC 必查项',
      usedFor: [], aliases: ['mycoalert', 'mycoplasma', '支原体检测'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Mycoplasma-Detection/p/000000000000001696'
    },
    {
      id: 'lonza-lt07-318', name: 'MycoAlert PLUS 支原体检测试剂盒', nameEn: 'MycoAlert PLUS Mycoplasma Detection Kit',
      vendor: 'Lonza', cat: 'LT07-318', size: '100 tests', category: 'other',
      priceUsd: 500, // （典型值）
      note: 'MycoAlert 的增强版，抗干扰能力更强、灵敏度更高；用于支原体常规检测',
      usedFor: [], aliases: ['mycoalert plus', 'mycoplasma'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Mycoplasma-Detection/p/000000000000001701'
    },
    {
      id: 'lonza-cc-3162', name: 'EGM-2 内皮细胞培养基 BulletKit', nameEn: 'EGM-2 Endothelial Cell Growth Medium-2 BulletKit',
      vendor: 'Lonza', cat: 'CC-3162', size: '1 Kit (500 mL)', category: 'complete-medium',
      priceUsd: 500, // （典型值）
      note: 'Clonetics 内皮细胞专用完全培养基（EBM-2 基础液 + EGM-2 SingleQuots 添加剂）',
      usedFor: [], aliases: ['egm-2', 'endothelial medium', '内皮培养基'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Endothelial-Cells/p/000000000000001760'
    },
    {
      id: 'lonza-cc-3202', name: 'SkGM-2 骨骼肌细胞培养基 BulletKit', nameEn: 'SkGM-2 Skeletal Muscle Cell Growth Medium-2 BulletKit',
      vendor: 'Lonza', cat: 'CC-3202', size: '1 Kit (500 mL)', category: 'complete-medium',
      priceUsd: 600, // （典型值）
      note: 'Clonetics 骨骼肌细胞专用完全培养基（SkBM-2 基础液 + SkGM-2 SingleQuots）',
      usedFor: [], aliases: ['skgm-2', 'skeletal muscle medium', '骨骼肌培养基'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Skeletal-Muscle-Cells/p/000000000000001772'
    },
    {
      id: 'lonza-cc-3232', name: 'MSCGM 间充质干细胞培养基 BulletKit', nameEn: 'MSCGM Mesenchymal Stem Cell Growth Medium BulletKit',
      vendor: 'Lonza', cat: 'CC-3232', size: '1 Kit (500 mL)', category: 'complete-medium',
      priceUsd: 550, // （典型值）
      note: 'Clonetics 人间充质干细胞专用完全培养基（MSCBM + MSCGM SingleQuots）',
      usedFor: [], aliases: ['mscgm', 'msc medium', '间充质干细胞培养基'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Mesenchymal-Stem-Cells/p/000000000000001780'
    },
    {
      id: 'lonza-be12-741f', name: 'BioWhittaker DMEM（高糖）', nameEn: 'BioWhittaker DMEM, high glucose',
      vendor: 'Lonza', cat: 'BE12-741F', size: '500 mL', category: 'basal-medium',
      priceUsd: 15, // （典型值）
      note: 'Lonza BioWhittaker DMEM 高糖基础培养基（4.5 g/L 葡萄糖）',
      usedFor: ['hek293', 'cos7', 'nih3t3'], aliases: ['dmem', 'biowhittaker dmem'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Cell-Culture-Media/p/000000000000001864'
    },
    {
      id: 'lonza-be12-702f', name: 'BioWhittaker RPMI-1640', nameEn: 'BioWhittaker RPMI-1640',
      vendor: 'Lonza', cat: 'BE12-702F', size: '500 mL', category: 'basal-medium',
      priceUsd: 15, // （典型值）
      note: 'Lonza BioWhittaker RPMI-1640 基础培养基（含 L-谷氨酰胺）',
      usedFor: ['jurkat', 'k562', 'thp1'], aliases: ['rpmi', 'biowhittaker rpmi'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Cell-Culture-Media/p/000000000000001876'
    },
    {
      id: 'lonza-v4xp-3032', name: 'P3 Primary Cell 4D-Nucleofector 试剂盒 S', nameEn: 'P3 Primary Cell 4D-Nucleofector X Kit S',
      vendor: 'Lonza', cat: 'V4XP-3032', size: '1 Kit', category: 'other',
      priceUsd: 700, // （典型值）
      note: '电转（Nucleofection）试剂盒；用于原代细胞与 iPSC 的高效基因导入',
      usedFor: ['ipsc'], aliases: ['nucleofector', '电转'],
      url: 'https://bioscience.lonza.com/lonza_bs/US/en/Nucleofector/p/000000000000002001'
    },

    /* ==================== PeproTech ==================== */

    {
      id: 'peprotech-af-100-15', name: '人重组 EGF（无动物源）', nameEn: 'Animal-Free Recombinant Human EGF',
      vendor: 'PeproTech', cat: 'AF-100-15', size: '100 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '表皮生长因子（EGF）；神经干细胞增殖与多种上皮/干细胞培养常用 10–20 ng/mL',
      usedFor: [], aliases: ['egf', 'epidermal growth factor'],
      url: 'https://www.thermofisher.com/proteins/product/Human-EGF-Animal-Free-Recombinant-Protein/AF-100-15-100UG'
    },
    {
      id: 'peprotech-100-18b', name: '人重组 FGF-basic (bFGF)', nameEn: 'Recombinant Human FGF-basic',
      vendor: 'PeproTech', cat: '100-18B', size: '10 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '碱性成纤维细胞生长因子（bFGF/FGF-2）；iPSC 与神经干细胞培养常用 4–20 ng/mL',
      usedFor: ['ipsc'], aliases: ['bfgf', 'fgf-2', 'fgf basic', 'bFGF'],
      url: 'https://www.peprotech.com/recombinant-human-fgf-basic'
    },
    {
      id: 'peprotech-af-100-18b', name: '人重组 FGF-basic（无动物源）', nameEn: 'Animal-Free Recombinant Human FGF-basic',
      vendor: 'PeproTech', cat: 'AF-100-18B', size: '10 µg', category: 'cytokine',
      priceUsd: 150, // （典型值）
      note: '无动物源 bFGF；适合需要规避动物源成分的干细胞培养',
      usedFor: ['ipsc'], aliases: ['animal-free bfgf', 'af-bfgf'],
      url: 'https://www.peprotech.com/animal-free-recombinant-human-fgf-basic'
    },
    {
      id: 'peprotech-450-01', name: '人重组 β-NGF', nameEn: 'Recombinant Human β-NGF',
      vendor: 'PeproTech', cat: '450-01', size: '10 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '神经生长因子；神经元存活与分化、PC-12 等模型常用 10–50 ng/mL',
      usedFor: [], aliases: ['ngf', 'beta-ngf'],
      url: 'https://www.peprotech.com/recombinant-human-beta-ngf'
    },
    {
      id: 'peprotech-450-02', name: '人重组 BDNF', nameEn: 'Recombinant Human BDNF',
      vendor: 'PeproTech', cat: '450-02', size: '10 µg', category: 'cytokine',
      priceUsd: 140, // （典型值）
      note: '脑源性神经营养因子；神经元存活/突触可塑性研究，SH-SY5Y 分化常用',
      usedFor: ['shsy5y'], aliases: ['bdnf'],
      url: 'https://www.peprotech.com/recombinant-human-bdnf'
    },
    {
      id: 'peprotech-450-10', name: '人重组 GDNF', nameEn: 'Recombinant Human GDNF',
      vendor: 'PeproTech', cat: '450-10', size: '10 µg', category: 'cytokine',
      priceUsd: 150, // （典型值）
      note: '胶质细胞源性神经营养因子；多巴胺能神经元与肠神经系统研究',
      usedFor: [], aliases: ['gdnf'],
      url: 'https://www.peprotech.com/recombinant-human-gdnf'
    },
    {
      id: 'peprotech-100-00ab', name: '人重组 PDGF-BB', nameEn: 'Recombinant Human PDGF-BB',
      vendor: 'PeproTech', cat: '100-00AB', size: '10 µg', category: 'cytokine',
      priceUsd: 140, // （典型值）
      note: '血小板源性生长因子 BB；间充质/平滑肌细胞增殖与部分分化方案常用',
      usedFor: [], aliases: ['pdgf-bb', 'pdgf'],
      url: 'https://www.peprotech.com/recombinant-human-pdgf-bb'
    },
    {
      id: 'peprotech-100-11', name: '人重组 IGF-I', nameEn: 'Recombinant Human IGF-I',
      vendor: 'PeproTech', cat: '100-11', size: '50 µg', category: 'cytokine',
      priceUsd: 120, // （典型值）
      note: '胰岛素样生长因子 I；无血清培养与多种分化/增殖方案常用 10–100 ng/mL',
      usedFor: [], aliases: ['igf-1', 'igf1'],
      url: 'https://www.peprotech.com/recombinant-human-igf-i'
    },
    {
      id: 'peprotech-100-21', name: '人重组 TGF-β1', nameEn: 'Recombinant Human TGF-β1',
      vendor: 'PeproTech', cat: '100-21', size: '2 µg', category: 'cytokine',
      priceUsd: 120, // （典型值）
      note: '转化生长因子 β1；Treg 分化、iPSC 维持与纤维化/EMT 研究常用 1–10 ng/mL',
      usedFor: ['ipsc'], aliases: ['tgf-beta1', 'tgf-b1', 'tgfβ1'],
      url: 'https://www.peprotech.com/recombinant-human-tgf-beta-1'
    },
    {
      id: 'peprotech-300-02', name: '人重组 IFN-γ', nameEn: 'Recombinant Human IFN-γ',
      vendor: 'PeproTech', cat: '300-02', size: '100 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '干扰素 γ；巨噬细胞 M1 极化、MHC 上调与免疫激活研究常用 10–20 ng/mL',
      usedFor: ['raw2647', 'thp1'], aliases: ['ifn-gamma', 'ifng', '干扰素'],
      url: 'https://www.peprotech.com/recombinant-human-ifn-gamma'
    },
    {
      id: 'peprotech-300-01a', name: '人重组 TNF-α', nameEn: 'Recombinant Human TNF-α',
      vendor: 'PeproTech', cat: '300-01A', size: '10 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '肿瘤坏死因子 α；炎症模型与 L929 细胞毒检测常用 10–20 ng/mL',
      usedFor: ['l929', 'raw2647'], aliases: ['tnf-alpha', 'tnfa', 'tnf'],
      url: 'https://www.peprotech.com/recombinant-human-tnf-alpha'
    },
    {
      id: 'peprotech-200-04', name: '人重组 IL-4', nameEn: 'Recombinant Human IL-4',
      vendor: 'PeproTech', cat: '200-04', size: '5 µg', category: 'cytokine',
      priceUsd: 120, // （典型值）
      note: '白细胞介素 4；巨噬细胞 M2 极化与 Th2 分化研究常用 10–20 ng/mL',
      usedFor: ['raw2647', 'thp1'], aliases: ['il-4', 'il4'],
      url: 'https://www.peprotech.com/recombinant-human-il-4'
    },
    {
      id: 'peprotech-200-13', name: '人重组 IL-13', nameEn: 'Recombinant Human IL-13',
      vendor: 'PeproTech', cat: '200-13', size: '5 µg', category: 'cytokine',
      priceUsd: 120, // （典型值）
      note: '白细胞介素 13；M2 极化与气道炎症/纤维化模型常用 10–20 ng/mL',
      usedFor: ['raw2647'], aliases: ['il-13', 'il13'],
      url: 'https://www.peprotech.com/recombinant-human-il-13'
    },
    {
      id: 'peprotech-300-25', name: '人重组 M-CSF', nameEn: 'Recombinant Human M-CSF',
      vendor: 'PeproTech', cat: '300-25', size: '10 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '巨噬细胞集落刺激因子；单核细胞向巨噬细胞分化常用 10–50 ng/mL',
      usedFor: ['thp1'], aliases: ['m-csf', 'mcsf', 'csf1'],
      url: 'https://www.peprotech.com/recombinant-human-m-csf'
    },
    {
      id: 'peprotech-300-03', name: '人重组 GM-CSF', nameEn: 'Recombinant Human GM-CSF',
      vendor: 'PeproTech', cat: '300-03', size: '10 µg', category: 'cytokine',
      priceUsd: 130, // （典型值）
      note: '粒细胞-巨噬细胞集落刺激因子；树突状细胞/巨噬细胞分化常用 10–50 ng/mL',
      usedFor: ['thp1'], aliases: ['gm-csf', 'gmcsf', 'csf2'],
      url: 'https://www.peprotech.com/recombinant-human-gm-csf'
    },
    {
      id: 'peprotech-300-07', name: '人重组 SCF', nameEn: 'Recombinant Human SCF',
      vendor: 'PeproTech', cat: '300-07', size: '10 µg', category: 'cytokine',
      priceUsd: 140, // （典型值）
      note: '干细胞因子（KIT 配体）；造血干/祖细胞与肥大细胞培养常用 10–50 ng/mL',
      usedFor: [], aliases: ['scf', 'stem cell factor', 'kit ligand'],
      url: 'https://www.peprotech.com/recombinant-human-scf'
    },
    {
      id: 'peprotech-100-20', name: '人重组 VEGF (VEGF165)', nameEn: 'Recombinant Human VEGF165',
      vendor: 'PeproTech', cat: '100-20', size: '10 µg', category: 'cytokine',
      priceUsd: 140, // （典型值）
      note: '血管内皮生长因子 165；内皮细胞培养与血管生成研究常用 10–50 ng/mL',
      usedFor: [], aliases: ['vegf', 'vegf165'],
      url: 'https://www.peprotech.com/recombinant-human-vegf-165'
    },
    {
      id: 'peprotech-315-20', name: '人重组 Wnt-3a', nameEn: 'Recombinant Human Wnt-3a',
      vendor: 'PeproTech', cat: '315-20', size: '10 µg', category: 'cytokine',
      priceUsd: 250, // （典型值）
      note: 'Wnt 信号通路配体；iPSC 维持与类器官/神经诱导方案常用 100–200 ng/mL',
      usedFor: ['ipsc'], aliases: ['wnt-3a', 'wnt3a'],
      url: 'https://www.peprotech.com/recombinant-human-wnt-3a'
    },
    {
      id: 'peprotech-120-10', name: '人重组 Noggin', nameEn: 'Recombinant Human Noggin',
      vendor: 'PeproTech', cat: '120-10', size: '10 µg', category: 'cytokine',
      priceUsd: 250, // （典型值）
      note: 'BMP 拮抗剂；神经诱导与类器官培养常用 100–500 ng/mL',
      usedFor: ['ipsc'], aliases: ['noggin'],
      url: 'https://www.peprotech.com/recombinant-human-noggin'
    },
    {
      id: 'peprotech-120-14', name: '人重组 Activin A', nameEn: 'Recombinant Human Activin A',
      vendor: 'PeproTech', cat: '120-14', size: '10 µg', category: 'cytokine',
      priceUsd: 250, // （典型值）
      note: 'TGF-β 超家族成员；iPSC 向内胚层/心肌等定向分化常用 5–100 ng/mL',
      usedFor: ['ipsc'], aliases: ['activin a', 'activin-a'],
      url: 'https://www.peprotech.com/recombinant-human-activin-a'
    },
    {
      id: 'peprotech-300-05', name: '人重组 LIF', nameEn: 'Recombinant Human LIF',
      vendor: 'PeproTech', cat: '300-05', size: '10 µg', category: 'cytokine',
      priceUsd: 140, // （典型值）
      note: '白血病抑制因子；小鼠 ES 细胞维持多能性常用 1000 U/mL，人细胞中亦用于维持',
      usedFor: [], aliases: ['lif', 'leukemia inhibitory factor'],
      url: 'https://www.peprotech.com/recombinant-human-lif'
    }
  ];

  /* ---------------------------------------------------------------------- */
  /* 索引与安全查找（永不返回 undefined / 永不抛错）                          */
  /* ---------------------------------------------------------------------- */

  // 规范化货号：去空白/连字符/下划线并转小写（'100 0013'、'100-0013'、'1000013' 等价）
  function normCat(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\s\-_]/g, '');
  }
  // 规范化文本：去首尾空白并转小写（用于名称/别名匹配）
  function normText(s) {
    return String(s == null ? '' : s).trim().toLowerCase();
  }

  var REAGENT_INDEX = {};      // id -> record
  var REAGENT_CAT_INDEX = {};  // normCat -> record（首个写入者胜出）
  var REAGENT_BY_LINE = {};    // lineId -> [record, ...]

  (function buildIndexes() {
    var i, j, r, key;
    for (i = 0; i < D.REAGENTS.length; i++) {
      r = D.REAGENTS[i];
      REAGENT_INDEX[r.id] = r;
      key = normCat(r.cat);
      if (key && !Object.prototype.hasOwnProperty.call(REAGENT_CAT_INDEX, key)) {
        REAGENT_CAT_INDEX[key] = r;
      }
      var uf = r.usedFor || [];
      for (j = 0; j < uf.length; j++) {
        if (!REAGENT_BY_LINE[uf[j]]) REAGENT_BY_LINE[uf[j]] = [];
        REAGENT_BY_LINE[uf[j]].push(r);
      }
    }
  })();

  var GENERIC_REAGENT = {
    id: 'unknown', name: '未知试剂', nameEn: 'Unknown reagent',
    vendor: '—', cat: '', size: '—', category: 'other',
    priceUsd: 0, note: '未登记的试剂', usedFor: [], aliases: [], url: ''
  };

  function cloneGeneric(id) {
    var copy = {};
    for (var k in GENERIC_REAGENT) {
      if (Object.prototype.hasOwnProperty.call(GENERIC_REAGENT, k)) copy[k] = GENERIC_REAGENT[k];
    }
    copy.id = (id == null) ? 'unknown' : String(id);
    copy.name = GENERIC_REAGENT.name + '（' + copy.id + '）';
    return copy;
  }

  D.REAGENT_BY_ID = function (id) {
    if (id != null && Object.prototype.hasOwnProperty.call(REAGENT_INDEX, id)) return REAGENT_INDEX[id];
    return cloneGeneric(id);
  };

  D.REAGENT_BY_CAT = function (cat) {
    var key = normCat(cat);
    if (key && Object.prototype.hasOwnProperty.call(REAGENT_CAT_INDEX, key)) return REAGENT_CAT_INDEX[key];
    var copy = cloneGeneric(cat);
    copy.cat = (cat == null) ? '' : String(cat);
    copy.name = '未知试剂（货号 ' + copy.cat + '）';
    return copy;
  };

  /** 模糊搜索：名称 / 英文名 / 货号 / 别名 / 用途关键词 都参与匹配。
      q 为空时返回全部（受 opts 过滤与 limit 约束）。返回按相关度排序的数组。
      opts = { vendor, category, limit }，limit 默认 40。
      排序：货号精确 > 货号前缀 > 货号包含 > 名称/英文名精确 > 名称包含 > 别名 > 备注/用途。 */
  D.searchReagents = function (q, opts) {
    opts = opts || {};
    var limit = (typeof opts.limit === 'number' && opts.limit > 0) ? Math.floor(opts.limit) : 40;
    var vendorFilter = opts.vendor ? String(opts.vendor) : null;
    var catFilter = opts.category ? String(opts.category) : null;
    var raw = normText(q);       // 原样小写（用于名称/别名匹配）
    var qn = normCat(q);         // 去空白/连字符（用于货号匹配）
    var scored = [];
    var i, j;

    for (i = 0; i < D.REAGENTS.length; i++) {
      var r = D.REAGENTS[i];
      if (vendorFilter && r.vendor !== vendorFilter) continue;
      if (catFilter && r.category !== catFilter) continue;

      var score = 0;
      if (raw === '') {
        score = 1; // 空查询：全部命中
      } else {
        var rc = normCat(r.cat);
        var name = normText(r.name);
        var nameEn = normText(r.nameEn);

        if (rc && qn === rc) score = 1000;                                  // 货号精确
        else if (rc && qn.length >= 2 && rc.indexOf(qn) === 0) score = 800; // 货号前缀
        else if (rc && qn.length >= 3 && rc.indexOf(qn) >= 0) score = 700;  // 货号包含

        if (score < 600) {
          if (name === raw || nameEn === raw) score = 600;                  // 名称/英文名精确
          else if (name.indexOf(raw) >= 0 || nameEn.indexOf(raw) >= 0) score = 400; // 名称包含
        }
        if (score < 250) {
          var al = r.aliases || [];
          for (j = 0; j < al.length; j++) {
            var a = normText(al[j]);
            if (a === raw) { if (score < 250) score = 250; break; }
            if (a.indexOf(raw) >= 0 && score < 200) score = 200;
          }
        }
        if (score < 100) {
          var hay = normText(r.note) + ' ' + normText(r.usedFor ? r.usedFor.join(' ') : '');
          if (hay.indexOf(raw) >= 0) score = 100;                            // 备注/用途
        }
      }

      if (score > 0) scored.push({ r: r, s: score, i: i });
    }

    scored.sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); });

    var out = [];
    for (i = 0; i < scored.length && i < limit; i++) out.push(scored[i].r);
    return out;
  };

  /** 某细胞系常用试剂（"推荐搭配"），返回数组（无则空数组）。 */
  D.reagentsForLine = function (lineId) {
    var key = (lineId == null) ? '' : String(lineId);
    if (Object.prototype.hasOwnProperty.call(REAGENT_BY_LINE, key)) {
      return REAGENT_BY_LINE[key].slice();
    }
    return [];
  };

  /* ---------------------------------------------------------------------- */
  /* 自检（不抛错；仅在 console 存在时输出）                                  */
  /* ---------------------------------------------------------------------- */

  (function selfTest() {
    if (typeof console === 'undefined' || !console || !console.log) return;
    var problems = [];
    var i, j, r, id;
    var seenId = {};
    var seenCat = {};
    var validVendor = {};
    var validCat = {};
    var lineOk = {};

    for (i = 0; i < D.REAGENT_VENDORS.length; i++) validVendor[D.REAGENT_VENDORS[i]] = true;
    for (i = 0; i < D.REAGENT_CATEGORIES.length; i++) validCat[D.REAGENT_CATEGORIES[i].id] = true;
    var lines = (D.LINE_LIST || []);
    for (i = 0; i < lines.length; i++) lineOk[lines[i]] = true;

    for (i = 0; i < D.REAGENTS.length; i++) {
      r = D.REAGENTS[i];
      if (!r.id) { problems.push('第 ' + i + ' 条缺 id'); continue; }
      if (seenId[r.id]) problems.push('id 重复：' + r.id);
      seenId[r.id] = true;
      if (!r.name) problems.push(r.id + ' 缺 name');
      if (!r.nameEn) problems.push(r.id + ' 缺 nameEn');
      if (!r.vendor || !validVendor[r.vendor]) problems.push(r.id + ' 的 vendor 非法：' + r.vendor);
      if (!r.category || !validCat[r.category]) problems.push(r.id + ' 的 category 非法：' + r.category);
      if (typeof r.priceUsd !== 'number' || !(r.priceUsd > 0)) problems.push(r.id + ' 的 priceUsd 非法：' + r.priceUsd);
      if (!r.size) problems.push(r.id + ' 缺 size');
      if (r.cat) {
        var ck = r.vendor + '|' + normCat(r.cat);
        if (seenCat[ck]) problems.push('同厂商货号重复：' + r.vendor + ' ' + r.cat);
        seenCat[ck] = true;
      }
      var uf = r.usedFor || [];
      for (j = 0; j < uf.length; j++) {
        if (lines.length && !lineOk[uf[j]]) problems.push(r.id + ' 的 usedFor 含未知细胞系：' + uf[j]);
      }
    }

    // 查找函数安全性
    var fb = D.REAGENT_BY_ID('__nope__');
    if (!fb || fb.id !== '__nope__') problems.push('REAGENT_BY_ID 未返回安全回退对象');
    var fbc = D.REAGENT_BY_CAT('__nope__');
    if (!fbc || typeof fbc !== 'object') problems.push('REAGENT_BY_CAT 未返回安全回退对象');

    // 货号规范化：三种写法应命中同一条
    var a1 = D.REAGENT_BY_CAT('D2650');
    var a2 = D.REAGENT_BY_CAT('d 2650');
    if (!a1 || !a2 || a1.id !== a2.id) problems.push('REAGENT_BY_CAT 货号规范化不一致');

    // 空查询返回全部（默认 limit 40，故仅检查非空）
    if (D.searchReagents('').length === 0) problems.push('searchReagents("") 返回空');
    // 分类过滤
    var serums = D.searchReagents('', { category: 'serum' });
    for (i = 0; i < serums.length; i++) {
      if (serums[i].category !== 'serum') { problems.push('searchReagents 分类过滤失效'); break; }
    }

    if (problems.length) {
      console.log('[CC.Data.reagents] 发现问题：\n - ' + problems.join('\n - '));
    } else {
      console.log('[CC.Data.reagents] OK（' + D.REAGENTS.length + ' 种试剂 / ' +
        D.REAGENT_VENDORS.length + ' 家厂商 / ' + D.REAGENT_CATEGORIES.length + ' 个分类）');
    }
  })();
})();
