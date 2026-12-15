/* =============================================================================
 * js/data/celllines-npc.js — 神经 / 胶质细胞系图鉴扩展（新增 16 系）
 *
 * 本文件是对 js/data/celllines.js 的「追加」扩展，不修改原文件：
 *   - 以同一套记录 schema 追加 16 个神经/胶质系到 CC.Data.LINES；
 *   - 依次登记进 CC.Data.LINE_LIST；
 *   - 新增分组 CC.Data.LINE_GROUPS 'neural'（神经与胶质）。
 *
 * 数据来源（已核对）：
 *   - HMC3 (ATCC CRL-3304)：EMEM + 10% FBS；传代 1:3–1:8；铺 1–4×10⁴/cm²、
 *     勿超 7×10⁴/cm²；BSL-2（含 SV40 序列）；ATCC 用 IFN-γ（10 ng/mL, 24 h）激活。
 *   - U-87 MG (ATCC HTB-14)：EMEM + 10% FBS；传代 1:2–1:5；BSL-1。
 *   - Neuro-2a (ATCC CCL-131)：EMEM + 10% FBS；传代 1:3–1:6；BSL-1。
 *   - PC-12 (ATCC CRL-1721)：RPMI-1640 + 10% 热灭活马血清 + 5% FBS；Td ≈ 48 h；
 *     2–4×10⁶/mL 时传代；贴壁松，用吹打/针头打散；BSL-1。
 *   - 人原代星形胶质细胞 (ScienCell #1800)：Astrocyte Medium #1801；P1 冻存、
 *     保证 10 次群体倍增；配套 poly-L-赖氨酸 (PLL #0403)。
 *   - bEnd.3 (ATCC CRL-2299)：DMEM + 10% FBS；传代 1:6–1:10；BSL-2。
 *   其余系（CHME3 / BV-2 / SVGP12 / U-251 / SH-SY5Y 分化型 / NSC / iPSC-NPC /
 *   iPSC-astro / HT-22 / OPC）的数值为领域惯例，未逐页核对，标 // （典型值）。
 *
 * 约定（与 celllines.js 一致）：
 *   - rhoMax：100% 汇合时的 cells/cm²；悬浮系为 null。
 *   - maxDensityPerMl：悬浮系密度上限；贴壁系为 null。
 *   - seedDensityUnit：贴壁/混合 'cells/cm2'，纯悬浮 'cells/mL'。
 *   - serumType：FBS / HI-FBS / horse / bovine / serum-free。
 *   - detachBy：'trypsin' | 'scrape' | 'edta' | 'accutase' | 'none'。
 *     HMC3/CHME3/BV-2/PC-12 贴壁松 → 'scrape'；NSC/iPSC-NPC/OPC/分化神经元 → 'accutase'。
 *   - color/accent：取自 celllines.js 的 13 色马卡龙色板，accent 为同色相浅色同胞。
 *   - morphology：仅用 CC.Art.cells.MORPHOLOGIES 支持的 7 种形态。
 * 传统 <script> 标签加载（须在 celllines.js 之后）；全部挂在 window.CC.Data 下。
 * ========================================================================== */
'use strict';

(function () {
  var W = (typeof window !== 'undefined') ? window : globalThis;
  W.CC = W.CC || {};
  var D = (W.CC.Data = W.CC.Data || {});

  var NEW = [

    /* ================================================================== */
    /* 小胶质细胞（monocyte 形态；贴壁松，刮刀/吹打收获）                    */
    /* ================================================================== */

    /* 来源：ATCC CRL-3304（HMC3 人小胶质细胞）
       EMEM + 10% FBS；传代 1:3–1:8；铺 1–4×10⁴/cm²、勿超 7×10⁴/cm²；BSL-2（含 SV40）。 */
    {
      id: 'hmc3', name: 'HMC3', alias: '人小胶质细胞', species: '人', tissue: '小胶质细胞（SV40 永生化）',
      morphology: 'monocyte', growthMode: 'adherent',
      doublingTimeH: 24, rhoMax: 7.0e4, maxDensityPerMl: null, // rhoMax 取 ATCC「勿超 7×10⁴/cm²」上限
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 8, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // 铺 1–4×10⁴/cm²
      maxPassage: 30, bsl: 2, detachBy: 'scrape', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'EMEM + 10% FBS；贴壁松，用刮刀或用力吹打收获（ATCC 亦可用 Trypsin-EDTA，切勿摇晃）；勿超 7×10⁴/cm²；SV40 永生化，对 LPS 反应弱，激活建议用 IFN-γ（10 ng/mL，24 h）',
      personality: '揣着小哨子的巡逻兵，可惜哨子不太灵',
      color: '#d7a3e0', accent: '#e8c9ef', accessory: 'goggles'
    },
    /* 来源：CHME3（人小胶质细胞，SV40 永生化）——数值为领域惯例 // （典型值） */
    {
      id: 'chme3', name: 'CHME3', alias: '人小胶质细胞 CHME3', species: '人', tissue: '小胶质细胞（SV40 永生化）',
      morphology: 'monocyte', growthMode: 'adherent',
      doublingTimeH: 30, rhoMax: 8.0e4, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 2.5e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 30, bsl: 2, detachBy: 'scrape', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'DMEM 高糖 + 10% FBS（也有实验室用 RPMI）；贴壁松，刮刀或吹打收获；SV40 永生化，LPS 反应弱于原代小胶质细胞；70–80% 即传代，勿过汇合',
      personality: '值夜班的小巡逻兵，脾气比同伴更温和',
      color: '#a98cf0', accent: '#cbb8f7', accessory: 'bandage'
    },
    /* 来源：BV-2（小鼠小胶质细胞，v-raf/v-myc 逆转录病毒永生化）——数值 // （典型值） */
    {
      id: 'bv2', name: 'BV-2', alias: '小鼠小胶质 BV-2', species: '小鼠', tissue: '小胶质细胞（逆转录病毒永生化）',
      morphology: 'monocyte', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 8.0e4, maxDensityPerMl: null, // （典型值） BV-2 生长快
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 8, seedDensity: 2.5e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 30, bsl: 2, detachBy: 'scrape', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'DMEM 高糖 + 10% FBS；贴壁松，刮刀或吹打收获；LPS 可激活但结论需与低代次原代小胶质细胞核对；极易长过头、堆叠变圆，务必勤查支原体；逆转录病毒永生化，多数机构按 BSL-2 管理',
      personality: '话最多的小巡逻兵，一激动就吵个不停',
      color: '#7ec8f2', accent: '#b9e2f8', accessory: 'star'
    },

    /* ================================================================== */
    /* 星形胶质细胞（neuron / spindle 形态；原代需 PDL 包被）                */
    /* ================================================================== */

    /* 来源：ScienCell #1800（人原代星形胶质细胞）
       Astrocyte Medium #1801；P1 冻存、保证 10 次群体倍增；配套 poly-L-赖氨酸 #0403。 */
    {
      id: 'astroc', name: '人原代星形胶质细胞', alias: 'Human Astrocytes (HA)', species: '人',
      tissue: '大脑皮层星形胶质细胞（原代）',
      morphology: 'neuron', growthMode: 'adherent',
      doublingTimeH: 72, rhoMax: 5.0e4, maxDensityPerMl: null, // 大型扁平细胞，Td ~3 d // （典型值）
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 4, seedDensity: 1.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 10, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 2,
      cryoDensity: 1.0e6, thawViability: 70,
      quirk: 'ScienCell #1800：推荐 Astrocyte Medium #1801（DMEM + 2% FBS + AGS 星形胶质生长因子 + P/S）；铺板前需 poly-D-赖氨酸或多聚赖氨酸包被；原代仅保证约 10 次群体倍增，5 代后 GFAP 与形态渐失；生长慢（Td ~3 d），勿等长满再传',
      personality: '默默递水递饭的后勤队长，最怕搬家',
      color: '#b7e07a', accent: '#d5eeb0', accessory: 'leaf'
    },
    /* 来源：iPSC 诱导星形胶质细胞（STEMCELL #08541 类）——配方 // （典型值） */
    {
      id: 'ipsc-astro', name: 'iPSC 诱导星形胶质细胞', alias: 'iPSC-derived Astrocytes', species: '人',
      tissue: 'iPSC 定向分化星形胶质细胞',
      morphology: 'neuron', growthMode: 'adherent',
      doublingTimeH: 48, rhoMax: 6.0e4, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmemf12', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine', 'neaa'],
      splitMin: 2, splitMax: 4, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 15, bsl: 2, detachBy: 'accutase', mediumChangePerWeek: 3,
      cryoDensity: 1.0e6, thawViability: 70,
      quirk: 'STEMCELL #08541 类 iPSC 源星形胶质细胞；常用 DMEM/F12 + 10% FBS（或 STEMdiff Astrocyte Medium 无血清 + N2/B27）；Matrigel 或 PDL 包被更易贴壁；用 Accutase 温和消化；诱导后需 GFAP/S100β 鉴定，久传会去分化',
      personality: '被重新培养出来的后勤新人，还在学认路',
      color: '#f2d16b', accent: '#f7e5a6', accessory: 'crown'
    },
    /* 来源：SVGP12（SV40 永生化人星形胶质细胞）——数值 // （典型值） */
    {
      id: 'svgp12', name: 'SVGP12', alias: 'SV40 永生化人星形胶质', species: '人',
      tissue: '胎儿星形胶质细胞（SV40 永生化）',
      morphology: 'spindle', growthMode: 'adherent',
      doublingTimeH: 30, rhoMax: 8.0e4, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 3, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 30, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'DMEM 高糖 + 10% FBS；含 SV40 large T 序列，按 BSL-2 管理；GFAP 阳性但已非原代表型，勿与原代星形胶质混用；长满易叠层，80% 即传',
      personality: '戴着旧徽章的老后勤，干活又快又稳',
      color: '#19c8b9', accent: '#8fe3d8', accessory: 'glasses'
    },

    /* ================================================================== */
    /* 胶质瘤（GBM；spindle / epithelial 形态）                            */
    /* ================================================================== */

    /* 来源：ATCC HTB-14（U-87 MG）
       EMEM + 10% FBS；传代 1:2–1:5；BSL-1；ATCC 记为 epithelial 形态。 */
    {
      id: 'u87', name: 'U-87 MG', alias: '人胶质母细胞瘤 U-87', species: '人',
      tissue: '胶质母细胞瘤（GBM）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 24, rhoMax: 1.0e5, maxDensityPerMl: null, // ATCC 未给 Td // （典型值）
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 5, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // 传代 1:2–1:5
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ATCC HTB-14：EMEM + 10% FBS，传代 1:2–1:5，BSL-1；贴壁快、易成片，80% 即传；基因组背景复杂，做胶质瘤模型前先核对 STR',
      personality: '爱抢地盘的暴脾气，长得飞快还爱越界',
      color: '#e05a5a', accent: '#ef9a9a', accessory: 'scarf'
    },
    /* 来源：U-251 MG（人胶质母细胞瘤）——数值 // （典型值） */
    {
      id: 'u251', name: 'U-251 MG', alias: '人胶质母细胞瘤 U-251', species: '人',
      tissue: '胶质母细胞瘤（GBM）',
      morphology: 'spindle', growthMode: 'adherent',
      doublingTimeH: 26, rhoMax: 1.0e5, maxDensityPerMl: null, // （典型值）
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 5, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'EMEM（或 DMEM）+ 10% FBS，传代 1:2–1:5；贴壁松、易飘团，传代时回收漂浮细胞；与 U-87 MG 表型相近但侵袭性更强，注意区分',
      personality: '第二个抢地盘的小霸王，比哥哥更安静',
      color: '#ffb56b', accent: '#ffd3a3', accessory: 'cap'
    },

    /* ================================================================== */
    /* 神经元 / 神经母细胞瘤（neuron 形态）                                 */
    /* ================================================================== */

    /* 来源：SH-SY5Y 分化变体（RA/BDNF 诱导）——分化方案为领域惯例 // （典型值） */
    {
      id: 'shsy5y-npc', name: 'SH-SY5Y 神经分化型', alias: 'SH-SY5Y 分化（RA/BDNF）', species: '人',
      tissue: '神经母细胞瘤（RA/BDNF 诱导分化）',
      morphology: 'neuron', growthMode: 'mixed',
      doublingTimeH: 48, rhoMax: 8.0e4, maxDensityPerMl: null,
      mediumId: 'dmemf12', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 20, splitMax: 50, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2',
      maxPassage: 30, bsl: 1, detachBy: 'accutase', mediumChangePerWeek: 2,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: '维持用 DMEM/F12 1:1 + 10% FBS（1:20–1:50）；分化：10 µM 全反式维甲酸（RA）3–7 d（血清降至 1–2%），再换含 BDNF 50 ng/mL 的无血清培养基 3–7 d 长出神经突；分化后勿过密，用 Accutase 轻消化以保突起',
      personality: '一听音乐就长出小辫子的神经画家',
      color: '#d7a3e0', accent: '#e8c9ef', accessory: 'headphones'
    },
    /* 来源：HT-22（小鼠海马神经元，SV40 T 永生化）——数值 // （典型值） */
    {
      id: 'ht22', name: 'HT-22', alias: '小鼠海马神经元', species: '小鼠',
      tissue: '海马神经元（SV40 T 永生化）',
      morphology: 'neuron', growthMode: 'adherent',
      doublingTimeH: 20, rhoMax: 1.0e5, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 4, splitMax: 10, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 30, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'DMEM 高糖 + 10% FBS，传代 1:4–1:10；含 SV40 T 序列按 BSL-2；谷氨酸兴奋毒性模型的常用细胞，需固定谷氨酰胺批次；贴壁紧，勿过度消化',
      personality: '住在海马区的小提琴手，最怕太吵',
      color: '#6fba2c', accent: '#a8d97a', accessory: 'none'
    },
    /* 来源：ATCC CCL-131（Neuro-2a）
       EMEM + 10% FBS；传代 1:3–1:6；BSL-1；形态为 neuronal / amoeboid。 */
    {
      id: 'n2a', name: 'Neuro-2a', alias: '小鼠神经母细胞瘤', species: '小鼠',
      tissue: '神经母细胞瘤（ATCC CCL-131）',
      morphology: 'neuron', growthMode: 'adherent',
      doublingTimeH: 30, rhoMax: 1.0e5, maxDensityPerMl: null, // ATCC 未给 Td // （典型值）
      mediumId: 'emem', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine', 'neaa', 'pyruvate'],
      splitMin: 3, splitMax: 6, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // 传代 1:3–1:6
      maxPassage: 30, bsl: 1, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ATCC CCL-131：EMEM + 10% FBS（常补 NEAA + 丙酮酸钠），传代 1:3–1:6，BSL-1；可经 RA 或血清饥饿诱导长出神经突；贴壁较松，消化时间别太久',
      personality: '爱画星星的小画家，一兴奋就伸出小手',
      color: '#f28ba8', accent: '#f8bccd', accessory: 'bandage'
    },
    /* 来源：ATCC CRL-1721（PC-12）
       RPMI-1640 + 10% 热灭活马血清 + 5% FBS；Td ≈ 48 h；2–4×10⁶/mL 时传代；
       贴壁松，用吹打/22G 针头打散；NGF 诱导神经表型；BSL-1。 */
    {
      id: 'pc12', name: 'PC-12', alias: '大鼠嗜铬细胞瘤', species: '大鼠',
      tissue: '嗜铬细胞瘤（ATCC CRL-1721）',
      morphology: 'neuron', growthMode: 'mixed',
      doublingTimeH: 48, rhoMax: 5.0e4, maxDensityPerMl: null, // ATCC：Td ≈ 48 h
      mediumId: 'rpmi1640', serumPct: 15, serumType: 'horse', // 10% 马血清 + 5% FBS
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 4, seedDensity: 1.5e4, seedDensityUnit: 'cells/cm2', // 传代 1:2–1:4
      maxPassage: 30, bsl: 1, detachBy: 'scrape', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ATCC CRL-1721：RPMI-1640 + 10% 热灭活马血清 + 5% FBS，Td ≈ 48 h，BSL-1；贴壁松、爱成漂浮团，用吹打/刮刀或 22G 针头打散收获（勿用强胰酶）；NGF 50–100 ng/mL + 降血清（1–2%）诱导神经突，分化前勿过汇合（ATCC 建议 2–4×10⁶/mL 时传代）',
      personality: '喂了神经营养因子才肯开窍的慢热鬼',
      color: '#ffd6a5', accent: '#ffe9c9', accessory: 'headphones'
    },

    /* ================================================================== */
    /* 神经干/祖细胞（colony 形态；神经球，低吸附/包被瓶，团块传代）          */
    /* ================================================================== */

    /* 来源：人神经干细胞/祖细胞（STEMCELL #05705 类，神经球）——数值 // （典型值） */
    {
      id: 'nsc', name: '神经干细胞', alias: 'NSC / NPC', species: '人',
      tissue: '神经干细胞/祖细胞（神经球）',
      morphology: 'colony', growthMode: 'mixed',
      doublingTimeH: 48, rhoMax: 5.0e4, maxDensityPerMl: null, // 神经球，rhoMax 为名义值 // （典型值）
      mediumId: 'dmemf12', serumPct: 0, serumType: 'serum-free',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 4, seedDensity: 1.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 20, bsl: 2, detachBy: 'accutase', mediumChangePerWeek: 3,
      cryoDensity: 1.0e6, thawViability: 70,
      quirk: 'STEMCELL #05705 类；DMEM/F12 + NeuroCult 添加剂 + bFGF 20 ng/mL + EGF 20 ng/mL 无血清培养，2–3 d 补因子或半换液；低吸附瓶或包被瓶里长神经球，每 4–7 d 用 Accutase 或 0.5 mM EDTA 团块传代（1:2–1:4），勿吹散成单细胞；定期查核型与多向分化',
      personality: '抱成小球到处漂的小学徒，怕碰壁',
      color: '#b7e07a', accent: '#d5eeb0', accessory: 'flask'
    },
    /* 来源：iPSC 诱导神经祖细胞——诱导/培养为领域惯例 // （典型值） */
    {
      id: 'ipsc-npc', name: 'iPSC 诱导神经祖细胞', alias: 'iPSC-derived NPC', species: '人',
      tissue: 'iPSC 定向分化神经祖细胞',
      morphology: 'colony', growthMode: 'mixed',
      doublingTimeH: 40, rhoMax: 5.0e4, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmemf12', serumPct: 0, serumType: 'serum-free',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 2, splitMax: 4, seedDensity: 1.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 20, bsl: 2, detachBy: 'accutase', mediumChangePerWeek: 3,
      cryoDensity: 1.0e6, thawViability: 70,
      quirk: 'iPSC 经 SMAD 抑制（SB431542 + LDN-193189）诱导而来；DMEM/F12 + N2/B27 + bFGF 20 ng/mL + EGF 无血清悬浮成球；用低吸附瓶、Accutase 团块传代；需 Nestin/SOX2 鉴定，久传易自发分化',
      personality: '从干细胞班转来的小学徒，也在抱团漂',
      color: '#f2d16b', accent: '#f7e5a6', accessory: 'bow'
    },

    /* ================================================================== */
    /* 少突胶质前体（spindle 形态；原代，需 PDGF-AA）                        */
    /* ================================================================== */

    /* 来源：人少突胶质前体细胞（OPC，原代）——数值 // （典型值） */
    {
      id: 'oligodendrocyte', name: '人少突胶质前体细胞', alias: 'OPC', species: '人',
      tissue: '少突胶质前体细胞（原代）',
      morphology: 'spindle', growthMode: 'adherent',
      doublingTimeH: 48, rhoMax: 5.0e4, maxDensityPerMl: null, // （典型值）
      mediumId: 'dmemf12', serumPct: 0, serumType: 'serum-free',
      supplements: ['pen-strep', 'glutamine', 'its'],
      splitMin: 2, splitMax: 4, seedDensity: 1.0e4, seedDensityUnit: 'cells/cm2', // （典型值）
      maxPassage: 10, bsl: 2, detachBy: 'accutase', mediumChangePerWeek: 3,
      cryoDensity: 1.0e6, thawViability: 70,
      quirk: '原代 OPC；DMEM/F12 + N2/B27 + bFGF 20 ng/mL + PDGF-AA 20 ng/mL 无血清培养（或 ScienCell 少突胶质培养基）；PDL 或纤连蛋白包被，Accutase 传代；仅约 10 代，久传会分化成熟；A2B5 / PDGFRα 鉴定',
      personality: '会给神经电线包皮的小工匠，手很巧',
      color: '#8fe3d8', accent: '#c2f0ea', accessory: 'glasses'
    },

    /* ================================================================== */
    /* 血脑屏障伴随系（epithelial 形态）                                    */
    /* ================================================================== */

    /* 来源：ATCC CRL-2299（bEnd.3）
       DMEM + 10% FBS；传代 1:6–1:10；每 2–3 d 换液；BSL-2；脑微血管内皮（BBB 模型）。 */
    {
      id: 'bend3', name: 'bEnd.3', alias: '小鼠脑微血管内皮', species: '小鼠',
      tissue: '脑微血管内皮（血脑屏障模型）',
      morphology: 'epithelial', growthMode: 'adherent',
      doublingTimeH: 24, rhoMax: 1.0e5, maxDensityPerMl: null, // ATCC 未给 Td // （典型值）
      mediumId: 'dmem-hg', serumPct: 10, serumType: 'FBS',
      supplements: ['pen-strep', 'glutamine'],
      splitMin: 6, splitMax: 10, seedDensity: 2.0e4, seedDensityUnit: 'cells/cm2', // 传代 1:6–1:10
      maxPassage: 30, bsl: 2, detachBy: 'trypsin', mediumChangePerWeek: 3,
      cryoDensity: 2.0e6, thawViability: 80,
      quirk: 'ATCC CRL-2299：DMEM + 10% FBS，传代 1:6–1:10，每 2–3 d 换液，BSL-2；血脑屏障（BBB）体外模型，铺满后形成紧密连接（TEER 上升）；表达 vWF 与 LDL 摄取；与星形胶质/周细胞共培养更接近生理',
      personality: '守在血脑屏障门口的看门人，查得最严',
      color: '#f5c31c', accent: '#f9dc72', accessory: 'flask'
    }
  ];

  /* ---------------------------------------------------------------------- */
  /* 登记：追加记录 + 追加 LINE_LIST（不覆盖已存在的 id）                     */
  /* ---------------------------------------------------------------------- */

  NEW.forEach(function (l) {
    if (!D.LINES[l.id]) {
      D.LINES[l.id] = l;
      D.LINE_LIST.push(l.id);
    }
  });

  /* 新增分组：神经与胶质 */
  if (!D.LINE_GROUPS.some(function (g) { return g.id === 'neural'; })) {
    D.LINE_GROUPS.push({ id: 'neural', name: '神经与胶质', ids: [] });
  }
  var g = D.LINE_GROUPS.filter(function (x) { return x.id === 'neural'; })[0];
  NEW.forEach(function (l) { if (g.ids.indexOf(l.id) < 0) g.ids.push(l.id); });

  /* ---------------------------------------------------------------------- */
  /* 自检（不抛错；仅在 console 存在时输出）                                  */
  /* ---------------------------------------------------------------------- */

  (function selfTest() {
    if (typeof console === 'undefined' || !console || !console.log) return;
    if (!D.LINE_COLORS || !D.LINE_MORPHOLOGIES || !D.LINE_ACCESSORIES) return; // celllines.js 未加载 → 静默跳过
    var problems = [];
    var seen = {};
    NEW.forEach(function (L) {
      var p = '[' + L.id + '] ';
      if (D.LINE_COLORS.indexOf(L.color) < 0) problems.push(p + 'color 不在允许色板内：' + L.color);
      if (D.LINE_ACCENT_OF && D.LINE_ACCENT_OF[L.color] !== L.accent) problems.push(p + 'accent 不是 color 的浅色同胞：' + L.accent);
      if (D.LINE_MORPHOLOGIES.indexOf(L.morphology) < 0) problems.push(p + 'morphology 非法：' + L.morphology);
      if (['adherent', 'suspension', 'mixed'].indexOf(L.growthMode) < 0) problems.push(p + 'growthMode 非法：' + L.growthMode);
      if (D.LINE_ACCESSORIES.indexOf(L.accessory) < 0) problems.push(p + 'accessory 非法：' + L.accessory);
      if (['trypsin', 'scrape', 'edta', 'accutase', 'none'].indexOf(L.detachBy) < 0) problems.push(p + 'detachBy 非法：' + L.detachBy);
      if (!(L.splitMin < L.splitMax)) problems.push(p + 'splitMin 未小于 splitMax');
      if (!(L.seedDensity > 0)) problems.push(p + 'seedDensity 必须大于 0');
      if (!(L.doublingTimeH > 0)) problems.push(p + 'doublingTimeH 必须大于 0');
      if (D.MEDIA && !Object.prototype.hasOwnProperty.call(D.MEDIA, L.mediumId)) problems.push(p + 'mediumId 不在 MEDIA 中：' + L.mediumId);
      if (D.SUPPLEMENTS) {
        (L.supplements || []).forEach(function (s) {
          if (!Object.prototype.hasOwnProperty.call(D.SUPPLEMENTS, s)) problems.push(p + '添加剂不在 SUPPLEMENTS 中：' + s);
        });
      }
      if (!L.personality || L.personality.length < 12 || L.personality.length > 24) problems.push(p + 'personality 长度应为 12–24 字');
      if (seen[L.personality]) problems.push(p + 'personality 与 ' + seen[L.personality] + ' 重复');
      else seen[L.personality] = L.id;
    });
    if (problems.length) {
      console.log('[CC.Data.celllines-npc] 发现问题：\n - ' + problems.join('\n - '));
    } else {
      console.log('[CC.Data.celllines-npc] OK（新增 ' + NEW.length + ' 系；分组 neural 共 ' + g.ids.length + ' 系）');
    }
  })();
})();
