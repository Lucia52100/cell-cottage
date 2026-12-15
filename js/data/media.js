/* =============================================================================
 * js/data/media.js — 培养基与添加剂目录
 * 数据来源：docs/domain-spec.md §4.1（基础培养基）、§4.2（添加剂标准浓度）、
 *           §4.3（培养基管理与酚红 pH 色卡）、§9（成本 （典型值））
 * 约定：
 *   - glucose 为文档原文的葡萄糖/碳源描述字符串。
 *   - co2Pct 为该培养基缓冲体系对应的培养箱 CO₂ 百分比（L-15 为 0）。
 *   - color 为酚红培养基的典型液体色（用于游戏内的培养基颜色）。
 *   - costPerMl 为 （典型值） 目录价，落在文档 §9 的 $0.03–0.12/mL 区间内，需按实际采购核实。
 *   - pHColor(pH) 按 §4.3 的酚红 pH 色卡在色标之间做连续 hex 插值，
 *     并返回 { color, label, status }；status 为文档色卡的分档。
 * 传统 <script> 标签加载，无 ES module；全部挂在 window.CC.Data 下。
 * ========================================================================== */
'use strict';

(function () {
  var W = (typeof window !== 'undefined') ? window : globalThis;
  W.CC = W.CC || {};
  var D = (W.CC.Data = W.CC.Data || {});

  /* ---------------------------------------------------------------------- */
  /* 基础培养基（§4.1）                                                      */
  /* ---------------------------------------------------------------------- */

  D.MEDIA = {
    'emem': {
      id: 'emem', name: 'EMEM（MEM 培养基）', short: 'EMEM',
      glucose: '1 g/L', co2Pct: 5,
      users: ['HeLa', 'MCF-7', 'HepG2', 'Vero', 'MDCK', 'L929'],
      color: '#e8734a', costPerMl: 0.05, // （典型值） 目录价，区间 $0.03–0.12/mL
      note: '2.2 g/L NaHCO₃ → 5% CO₂；ATCC 特别提醒 HepG2 别用其他 MEM'
    },
    'dmem-hg': {
      id: 'dmem-hg', name: 'DMEM 高糖', short: 'DMEM-HG',
      glucose: '4.5 g/L (25 mM)', co2Pct: 5,
      users: ['HEK293', 'HEK293T', 'COS-7', 'NIH/3T3', 'RAW 264.7', '3T3-L1', 'Huh-7'],
      color: '#ea6f4d', costPerMl: 0.05, // （典型值）
      note: '3.7 g/L NaHCO₃ 按 10% CO₂ 配方，实际 5% CO₂ 下 pH 偏高（典型值）'
    },
    'dmem-lg': {
      id: 'dmem-lg', name: 'DMEM 低糖', short: 'DMEM-LG',
      glucose: '1 g/L (5.5 mM)', co2Pct: 5,
      users: ['原代细胞'],
      color: '#e97a52', costPerMl: 0.05, // （典型值）
      note: '与高糖同缓冲体系；原代细胞常用'
    },
    'rpmi1640': {
      id: 'rpmi1640', name: 'RPMI-1640', short: 'RPMI',
      glucose: '2 g/L (11.1 mM)', co2Pct: 5,
      users: ['Jurkat', 'K562', 'THP-1', 'HL-60'],
      color: '#ef7a5c', costPerMl: 0.05, // （典型值）
      note: '2.0 g/L NaHCO₃ → 5% CO₂；THP-1 需现加 0.05 mM 2-ME'
    },
    'mem-alpha': {
      id: 'mem-alpha', name: 'MEM α（α-MEM）', short: 'MEM α',
      glucose: '1 g/L', co2Pct: 5,
      users: ['杂交瘤', 'CHO-K1', '原代细胞'],
      color: '#e76f46', costPerMl: 0.06, // （典型值）
      note: '含核苷/脱氧核苷，适合杂交瘤与部分 CHO 及原代培养'
    },
    'f12': {
      id: 'f12', name: "F-12 (Ham's)", short: 'F-12',
      glucose: '1.8 g/L', co2Pct: 5,
      users: ['A549', 'CHO-K1', 'PC-3'],
      color: '#f0876a', costPerMl: 0.06, // （典型值）
      note: '1.176 g/L NaHCO₃ → 5% CO₂；A549/CHO-K1/PC-3 实际常用 F-12K 变体'
    },
    'f12k': {
      id: 'f12k', name: 'F-12K (Kaighn 改良)', short: 'F-12K',
      glucose: '1.8 g/L （典型值）', co2Pct: 5,
      users: ['A549', 'CHO-K1', 'PC-3'],
      color: '#ef8360', costPerMl: 0.06, // （典型值）
      note: 'F-12 的 Kaighn 改良版；领域表未单列其葡萄糖，取 F-12 值 （典型值）'
    },
    'dmemf12': {
      id: 'dmemf12', name: 'DMEM/F-12 (1:1)', short: 'DMEM/F-12',
      glucose: '3.15 g/L', co2Pct: 5,
      users: ['SH-SY5Y', 'iPSC', '原代细胞'],
      color: '#ea7a58', costPerMl: 0.07, // （典型值）
      note: '2.438 g/L NaHCO₃ + 15 mM HEPES'
    },
    'imdm': {
      id: 'imdm', name: 'IMDM (Iscove)', short: 'IMDM',
      glucose: '4.5 g/L', co2Pct: 5,
      users: ['K562', '造血细胞'],
      color: '#e2684a', costPerMl: 0.08, // （典型值）
      note: '3.024 g/L NaHCO₃ + 25 mM HEPES；造血细胞常用'
    },
    'l15': {
      id: 'l15', name: 'Leibovitz L-15', short: 'L-15',
      glucose: '半乳糖（galactose）', co2Pct: 0,
      users: ['无 CO₂ 培养', '病毒分离'],
      color: '#e88a5f', costPerMl: 0.07, // （典型值）
      note: '无 NaHCO₃、HEPES 缓冲，不需 CO₂；用于无 CO₂ 培养箱与病毒分离'
    },
    'mccoy5a': {
      id: 'mccoy5a', name: "McCoy's 5A", short: "McCoy's",
      glucose: '3 g/L （典型值）', co2Pct: 5,
      users: ['U2OS', '杂交瘤'],
      color: '#e97752', costPerMl: 0.06, // （典型值）
      note: '2.2 g/L NaHCO₃ → 5% CO₂'
    },
    'optimem': {
      id: 'optimem', name: 'Opti-MEM I', short: 'Opti-MEM',
      glucose: '~1 g/L (verify)', co2Pct: 5,
      users: ['脂质体转染'],
      color: '#f2a37a', costPerMl: 0.12, // （典型值）
      note: 'HEPES + 碳酸氢盐；用于脂质体转染时的稀释与复合'
    },
    'tesr-e8': {
      id: 'tesr-e8', name: 'TeSR-E8', short: 'TeSR-E8',
      glucose: '—', co2Pct: 5,
      users: ['iPSC'],
      color: '#f4a7a0', costPerMl: 0.12, // （典型值）
      note: '无血清 iPSC 培养基；领域表未给葡萄糖含量；需每天换液'
    },
    'mtesr1': {
      id: 'mtesr1', name: 'mTeSR1', short: 'mTeSR1',
      glucose: '—', co2Pct: 5,
      users: ['iPSC'],
      color: '#f2a0a8', costPerMl: 0.12, // （典型值）
      note: '无血清 iPSC 培养基，配合 Matrigel；领域表未给葡萄糖含量；需每天换液'
    }
  };

  D.MEDIA_LIST = [
    'emem', 'dmem-hg', 'dmem-lg', 'rpmi1640', 'mem-alpha', 'f12', 'f12k',
    'dmemf12', 'imdm', 'l15', 'mccoy5a', 'optimem', 'tesr-e8', 'mtesr1'
  ];

  /* ---------------------------------------------------------------------- */
  /* 添加剂（§4.2）                                                          */
  /* ---------------------------------------------------------------------- */

  D.SUPPLEMENTS = {
    'pen-strep': {
      id: 'pen-strep', name: '青链霉素', short: 'P/S',
      conc: '100 U/mL + 100 µg/mL', stock: '100×',
      note: '常规使用会掩盖低水平污染，且对支原体/真菌无效；还会筛选耐药菌、改变表型'
    },
    'glutamine': {
      id: 'glutamine', name: 'L-谷氨酰胺', short: 'Gln',
      conc: '2 mM（2–4）', stock: '200 mM',
      note: '37 °C 下 2–3 天水解损失 10–20%，需补加；氨 >1–3 mM 有抑制'
    },
    'glutamax': {
      id: 'glutamax', name: 'GlutaMAX', short: 'GlutaMAX',
      conc: '2 mM（2–4）', stock: '200 mM（100×）',
      note: '谷氨酰胺二肽替代物，更稳定，可替代 L-谷氨酰胺'
    },
    'pyruvate': {
      id: 'pyruvate', name: '丙酮酸钠', short: 'Pyr',
      conc: '1 mM', stock: '100 mM',
      note: '补充碳源，部分克隆培养基配方需要'
    },
    'neaa': {
      id: 'neaa', name: '非必需氨基酸', short: 'NEAA',
      conc: '1×（0.1 mM each）', stock: '100×',
      note: 'Caco-2 等常用；MEM 类培养基的常规补充'
    },
    'hepes': {
      id: 'hepes', name: 'HEPES', short: 'HEPES',
      conc: '10–25 mM', stock: '1 M',
      note: '额外缓冲能力；DMEM/F-12 已含 15 mM、IMDM 已含 25 mM'
    },
    '2me': {
      id: '2me', name: '2-巯基乙醇', short: '2-ME',
      conc: '0.05 mM', stock: '55 mM（1000×）',
      note: 'THP-1 必需且必须现加；含 2-ME 的培养基不能存放'
    },
    'its': {
      id: 'its', name: 'ITS 补充剂', short: 'ITS',
      conc: '1×（胰岛素 10 µg/mL、转铁蛋白 5.5 µg/mL、亚硒酸钠 6.7 ng/mL）（典型值）',
      stock: '100×',
      note: '无血清/低血清培养的通用补充'
    },
    'amphotericin': {
      id: 'amphotericin', name: '两性霉素 B', short: 'AmphoB',
      conc: '0.25–2.5 µg/mL', stock: '100×',
      note: '有细胞毒；真菌污染通常直接丢弃更稳妥'
    },
    'insulin': {
      id: 'insulin', name: '胰岛素', short: 'Ins',
      conc: '10 µg/mL （典型值）', stock: '100× （典型值）',
      note: 'MCF-7 推荐约 11 µg/mL；3T3-L1 分化用约 1.7 µM'
    }
  };

  D.SUPPLEMENT_LIST = [
    'pen-strep', 'glutamine', 'glutamax', 'pyruvate', 'neaa',
    'hepes', '2me', 'its', 'amphotericin', 'insulin'
  ];

  /* ---------------------------------------------------------------------- */
  /* 安全查找（永不返回 undefined / 永不抛错）                                */
  /* ---------------------------------------------------------------------- */

  var GENERIC_MEDIUM = {
    id: 'unknown', name: '未知培养基', short: '?',
    glucose: '—', co2Pct: 5, users: [],
    color: '#e8734a', costPerMl: 0.05, // （典型值）
    note: '未登记的培养基，按基础 MEM 参数占位 （典型值）'
  };

  var GENERIC_SUPPLEMENT = {
    id: 'unknown', name: '未知添加剂', short: '?',
    conc: '—', stock: '—', note: '未登记的添加剂'
  };

  function safeGet(table, generic, id) {
    if (id != null && Object.prototype.hasOwnProperty.call(table, id)) return table[id];
    var copy = {};
    for (var k in generic) {
      if (Object.prototype.hasOwnProperty.call(generic, k)) copy[k] = generic[k];
    }
    copy.id = (id == null) ? 'unknown' : String(id);
    copy.name = generic.name + '（' + copy.id + '）';
    return copy;
  }

  D.MEDIA_BY_ID = function (id) { return safeGet(D.MEDIA, GENERIC_MEDIUM, id); };
  D.SUPPLEMENT_BY_ID = function (id) { return safeGet(D.SUPPLEMENTS, GENERIC_SUPPLEMENT, id); };

  /* ---------------------------------------------------------------------- */
  /* 颜色工具：hex 线性插值                                                  */
  /* ---------------------------------------------------------------------- */

  function clamp01(t) {
    var n = Number(t);
    if (!isFinite(n)) return 0;
    if (n < 0) return 0;
    if (n > 1) return 1;
    return n;
  }

  function parseHex(hex) {
    var s = String(hex == null ? '' : hex).trim();
    if (s.charAt(0) === '#') s = s.slice(1);
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16)
    };
  }

  function toHex2(n) {
    var v = Math.round(n);
    if (v < 0) v = 0;
    if (v > 255) v = 255;
    var s = v.toString(16);
    return s.length < 2 ? '0' + s : s;
  }

  function rgbToHex(r, g, b) {
    return '#' + toHex2(r) + toHex2(g) + toHex2(b);
  }

  // 在两个 #rrggbb 之间线性插值，t ∈ [0,1]；非法输入回退到 a（或 b）。
  D.mixHex = function (a, b, t) {
    var ca = parseHex(a);
    var cb = parseHex(b);
    if (!ca && !cb) return '#000000';
    if (!ca) return rgbToHex(cb.r, cb.g, cb.b);
    if (!cb) return rgbToHex(ca.r, ca.g, ca.b);
    var k = clamp01(t);
    return rgbToHex(
      ca.r + (cb.r - ca.r) * k,
      ca.g + (cb.g - ca.g) * k,
      ca.b + (cb.b - ca.b) * k
    );
  };

  /* ---------------------------------------------------------------------- */
  /* 酚红 pH 色卡（§4.3）                                                    */
  /* ---------------------------------------------------------------------- */

  D.pH_STOPS = [
    { pH: 6.5, color: '#e8c33a', label: '偏酸' },
    { pH: 6.9, color: '#e8955a', label: '微酸' },
    { pH: 7.3, color: '#e8734a', label: '最佳' },
    { pH: 7.6, color: '#e8748f', label: '偏碱' },
    { pH: 8.0, color: '#b06fd0', label: '强碱' }
  ];

  // §4.3 分档：黄 <6.8 偏酸；橙 6.8–7.2 微酸；红/鲑鱼粉 7.2–7.4 最佳；
  //          粉/品红 7.4–7.8 偏碱；紫 >7.8 强碱
  function bandOf(pH) {
    if (pH < 6.8) return { label: '偏酸', status: 'acid' };
    if (pH < 7.2) return { label: '微酸', status: 'slightly-acid' };
    if (pH <= 7.4) return { label: '最佳', status: 'optimal' };
    if (pH <= 7.8) return { label: '偏碱', status: 'alkaline' };
    return { label: '强碱', status: 'strongly-alkaline' };
  }

  // 返回 { color, label, status }；颜色在色标间连续插值，pH 超出 [6.5, 8.0] 时钳制。
  D.pHColor = function (pH) {
    var p = Number(pH);
    if (!isFinite(p)) p = 7.3;
    var stops = D.pH_STOPS;
    var band = bandOf(p);
    var first = stops[0];
    var last = stops[stops.length - 1];

    if (p <= first.pH) return { color: first.color, label: band.label, status: band.status };
    if (p >= last.pH) return { color: last.color, label: band.label, status: band.status };

    for (var i = 0; i < stops.length - 1; i++) {
      var a = stops[i];
      var b = stops[i + 1];
      if (p >= a.pH && p <= b.pH) {
        var t = (b.pH === a.pH) ? 0 : (p - a.pH) / (b.pH - a.pH);
        return { color: D.mixHex(a.color, b.color, t), label: band.label, status: band.status };
      }
    }
    // 理论上不可达，保底返回最佳档
    return { color: stops[2].color, label: band.label, status: band.status };
  };

  /* ---------------------------------------------------------------------- */
  /* 自检（不抛错；仅在 console 存在时输出）                                  */
  /* ---------------------------------------------------------------------- */

  (function selfTest() {
    if (typeof console === 'undefined' || !console || !console.log) return;
    var problems = [];
    var i, id, m;

    for (i = 0; i < D.MEDIA_LIST.length; i++) {
      id = D.MEDIA_LIST[i];
      if (!D.MEDIA[id]) { problems.push('MEDIA_LIST 中的 ' + id + ' 没有对应记录'); continue; }
      m = D.MEDIA[id];
      if (m.id !== id) problems.push(id + ' 的 id 字段不一致：' + m.id);
      if (!/^#[0-9a-fA-F]{6}$/.test(String(m.color))) problems.push(id + ' 的 color 非法：' + m.color);
    }
    for (i = 0; i < D.SUPPLEMENT_LIST.length; i++) {
      id = D.SUPPLEMENT_LIST[i];
      if (!D.SUPPLEMENTS[id]) problems.push('SUPPLEMENT_LIST 中的 ' + id + ' 没有对应记录');
    }

    // pHColor 钳制检查
    var low = D.pHColor(5);
    var high = D.pHColor(9);
    var firstStop = D.pH_STOPS[0];
    var lastStop = D.pH_STOPS[D.pH_STOPS.length - 1];
    if (low.color !== firstStop.color) problems.push('pHColor(5) 未钳制到首个色标：' + low.color);
    if (low.status !== 'acid') problems.push('pHColor(5) 状态应为 acid，实为 ' + low.status);
    if (high.color !== lastStop.color) problems.push('pHColor(9) 未钳制到末个色标：' + high.color);
    if (high.status !== 'strongly-alkaline') problems.push('pHColor(9) 状态应为 strongly-alkaline，实为 ' + high.status);

    // 每个色标都必须能产生合法 hex
    for (i = 0; i < D.pH_STOPS.length; i++) {
      var s = D.pH_STOPS[i];
      if (!/^#[0-9a-fA-F]{6}$/.test(String(s.color))) problems.push('pH 色标 ' + s.pH + ' 颜色非法：' + s.color);
      var r = D.pHColor(s.pH);
      if (!/^#[0-9a-fA-F]{6}$/.test(String(r.color))) problems.push('pHColor(' + s.pH + ') 返回非法颜色：' + r.color);
      if (s.label && r.label !== s.label) problems.push('pHColor(' + s.pH + ') 标签应为 ' + s.label + '，实为 ' + r.label);
    }

    if (problems.length) {
      console.log('[CC.Data.media] 发现问题：\n - ' + problems.join('\n - '));
    } else {
      console.log('[CC.Data.media] OK');
    }
  })();
})();
