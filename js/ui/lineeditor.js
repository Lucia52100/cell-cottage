/* 细胞小屋 · 细胞系编辑器
   自己建细胞系：全部参数可改、可以挂在某个母系下做分支、形象可以随机生成。 */
(function () {
  'use strict';
  window.CC = window.CC || {};
  var U = CC.Util, M = CC.Model, S = CC.Store, SIM = CC.Sim, W = CC.W, R = CC.Registry;

  var LE = {};

  /* 13 色马卡龙色板（与数据层一致） */
  LE.COLORS = ['#19c8b9', '#6fba2c', '#f5c31c', '#e05a5a', '#f28ba8', '#a98cf0',
    '#7ec8f2', '#ffb56b', '#b7e07a', '#f2d16b', '#8fe3d8', '#d7a3e0', '#ffd6a5'];
  LE.ACCESSORIES = ['none', 'bow', 'glasses', 'cap', 'headphones', 'crown', 'leaf',
    'flask', 'star', 'bandage', 'scarf', 'goggles'];
  LE.MORPHOLOGIES = (CC.Art && CC.Art.cells && CC.Art.cells.MORPHOLOGIES)
    || ['epithelial', 'fibroblast', 'lymphoblast', 'monocyte', 'neuron', 'colony', 'spindle'];

  LE.MORPH_LABEL = {
    epithelial: '上皮样 · 鹅卵石状贴壁',
    fibroblast: '成纤维 · 细长纺锤形',
    lymphoblast: '淋巴母细胞 · 圆圆悬浮',
    monocyte: '单核/巨噬 · 偏大带凹核',
    neuron: '神经元样 · 有突起',
    colony: '克隆团 · 聚成穹顶',
    spindle: '纺锤 · 细长波浪'
  };
  LE.ACCESSORY_LABEL = {
    none: '不戴', bow: '蝴蝶结', glasses: '眼镜', cap: '帽子', headphones: '耳机',
    crown: '小皇冠', leaf: '叶子', flask: '小瓶子', star: '星星', bandage: '创可贴',
    scarf: '围巾', goggles: '护目镜'
  };
  LE.GROWTH_LABEL = { adherent: '贴壁', suspension: '悬浮', mixed: '半贴壁/混合' };
  LE.DETACH_LABEL = {
    trypsin: 'Trypsin-EDTA 消化', scrape: '细胞刮刀', edta: 'EDTA 团块传代',
    accutase: 'Accutase', none: '不需要消化（悬浮）'
  };

  /** 随机生成一套细胞形象（用种子保证同一细胞系每次打开长得一样） */
  LE.randomAvatar = function (seed) {
    var rnd = U.mulberry32(seed >>> 0 || Math.floor(Math.random() * 1e9));
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var color = pick(LE.COLORS);
    return {
      morphology: pick(LE.MORPHOLOGIES),
      color: color,
      accent: U.lighten(color, 0.42),
      accessory: pick(LE.ACCESSORIES)
    };
  };

  LE.previewCard = function (a, name, size) {
    return '<div class="flex gap12 center">' +
      '<div style="flex:0 0 ' + (size || 110) + 'px">' +
      W.art.character({
        morphology: a.morphology, color: a.color, accent: a.accent,
        mood: 'happy', size: size || 110, accessory: a.accessory, seed: 1
      }) + '</div>' +
      '<div class="f1" style="min-width:0">' +
      '<div style="font-size:15px;font-weight:800">' + U.esc(name || '（未命名）') + '</div>' +
      '<div class="small muted">' + U.esc(LE.MORPH_LABEL[a.morphology] || a.morphology) + '</div>' +
      '<div class="small muted">' + U.esc(LE.ACCESSORY_LABEL[a.accessory] || a.accessory) + ' · ' + a.color + '</div>' +
      '</div></div>';
  };

  /* ═══════════════════════════════════════════════════════════
     编辑器
     ═══════════════════════════════════════════════════════════ */
  /**
   * LE.open(opts)
   *   opts.lineId      编辑已有细胞系
   *   opts.parentLineId 以某个细胞系为母系新建分支
   *   opts.fromId      以某个细胞系为模板新建（不建立分支关系）
   */
  LE.open = function (opts) {
    opts = opts || {};
    var st = S.state;
    var editing = opts.lineId ? M.line(st, opts.lineId) : null;
    var isCustom = editing ? M.isCustomLine(st, editing.id) : false;
    var template = editing || (opts.parentLineId ? M.line(st, opts.parentLineId) : null)
      || (opts.fromId ? M.line(st, opts.fromId) : null);

    var seed = U.hashStr((editing ? editing.id : 'new') + Date.now());
    var avatar = editing
      ? { morphology: editing.morphology, color: editing.color, accent: editing.accent, accessory: editing.accessory }
      : (template
        ? { morphology: template.morphology, color: template.color, accent: template.accent, accessory: template.accessory }
        : LE.randomAvatar(seed));

    var s = {
      name: editing ? editing.name : (opts.parentLineId ? M.line(st, opts.parentLineId).name + ' 分支' : ''),
      alias: editing ? (editing.alias || '') : '',
      species: editing ? (editing.species || '人') : '人',
      tissue: editing ? (editing.tissue || '') : '',
      parentLineId: editing ? (editing.parentLineId || '') : (opts.parentLineId || ''),
      morphology: avatar.morphology,
      color: avatar.color,
      accent: avatar.accent,
      accessory: avatar.accessory,
      growthMode: editing ? editing.growthMode : 'adherent',
      doublingTimeH: editing ? editing.doublingTimeH : 24,
      rhoMax: editing ? (editing.rhoMax || 1e5) : 1e5,
      maxDensityPerMl: editing ? (editing.maxDensityPerMl || 2.5e6) : 2.5e6,
      mediumId: editing ? editing.mediumId : (template ? template.mediumId : 'dmem-hg'),
      mediumNote: editing ? (editing.mediumNote || '') : '',
      serumType: editing ? (editing.serumType || 'FBS') : 'FBS',
      serumPct: editing ? editing.serumPct : 10,
      supplements: editing ? U.clone(editing.supplements || []) : ['pen-strep', 'glutamine'],
      splitMin: editing ? editing.splitMin : 3,
      splitMax: editing ? editing.splitMax : 8,
      seedDensity: editing ? editing.seedDensity : 1.5e4,
      maxPassage: editing ? editing.maxPassage : 30,
      bsl: editing ? editing.bsl : 1,
      detachBy: editing ? editing.detachBy : 'trypsin',
      mediumChangePerWeek: editing ? editing.mediumChangePerWeek : 3,
      cryoDensity: editing ? (editing.cryoDensity || 2e6) : 2e6,
      thawViability: editing ? (editing.thawViability || 80) : 80,
      quirk: editing ? (editing.quirk || '') : '',
      personality: editing ? (editing.personality || '') : '',
      notes: editing ? (editing.notes || '') : ''
    };
    var avatarSeed = seed;

    function render() {
      var susp = s.growthMode === 'suspension';
      var body = '';

      /* ── 形象 ── */
      body += '<div class="card flat tight mb14">' +
        LE.previewCard({ morphology: s.morphology, color: s.color, accent: s.accent, accessory: s.accessory }, s.name) +
        '<div class="hr" style="margin:10px 0"></div>' +
        '<div class="flex between center mb6"><b style="font-size:12.5px">' + W.ico('star', 15) + ' 形象</b>' +
        '<button class="btn xs purple" data-rand type="button">' + W.ico('refresh', 14) + '随机换一个</button></div>' +
        '<div class="small muted mb6">形态（决定长相，也决定它在瓶子里怎么长）</div>' +
        '<div class="chips mb10">' + LE.MORPHOLOGIES.map(function (mo) {
          return '<button class="chip' + (s.morphology === mo ? ' on' : '') + '" data-morph="' + mo + '" type="button">' +
            U.esc((LE.MORPH_LABEL[mo] || mo).split(' · ')[0]) + '</button>';
        }).join('') + '</div>' +
        '<div class="small muted mb6">颜色</div>' +
        '<div class="chips mb10">' + LE.COLORS.map(function (c) {
          return '<button class="chip' + (s.color === c ? ' on' : '') + '" data-color="' + c + '" type="button" style="padding:4px">' +
            '<i class="c-swatch" style="background:' + c + ';width:20px;height:20px"></i></button>';
        }).join('') + '</div>' +
        '<div class="small muted mb6">配饰</div>' +
        '<div class="chips">' + LE.ACCESSORIES.map(function (a) {
          return '<button class="chip' + (s.accessory === a ? ' on' : '') + '" data-acc="' + a + '" type="button">' +
            U.esc(LE.ACCESSORY_LABEL[a] || a) + '</button>';
        }).join('') + '</div>' +
        '</div>';

      /* ── 基本信息 ── */
      body += '<div class="row">' +
        '<div class="field f1" style="min-width:200px"><label>名称 <span style="color:var(--red-d)">*</span></label>' +
        '<input class="input" data-f="name" placeholder="例如 T-iPSC / M6-iPSC / 我的原代肝细胞" value="' + U.esc(s.name) + '"></div>' +
        '<div class="field"><label>简称/别名</label><input class="input" data-f="alias" placeholder="海拉、293T…" value="' + U.esc(s.alias) + '"></div>' +
        '</div>';
      body += '<div class="row">' +
        '<div class="field"><label>种属</label><input class="input" data-f="species" placeholder="人 / 小鼠 / 大鼠" value="' + U.esc(s.species) + '"></div>' +
        '<div class="field f1" style="min-width:200px"><label>组织来源</label><input class="input" data-f="tissue" placeholder="例如 诱导多能干细胞克隆 T3" value="' + U.esc(s.tissue) + '"></div>' +
        '</div>';

      /* ── 分支 ── */
      var parents = CC.Data.LINE_LIST.concat(st.lines.map(function (l) { return l.id; }));
      parents = U.uniq(parents).filter(function (id) { return !editing || id !== editing.id; });
      body += '<div class="field"><label>上级细胞系（做分支时选）</label>' +
        '<select class="input" data-f="parent"><option value="">（无 —— 这是一个独立的细胞系）</option>' +
        parents.map(function (id) {
          var l = M.line(st, id);
          return '<option value="' + U.esc(id) + '"' + (s.parentLineId === id ? ' selected' : '') + '>' +
            U.esc(l.name) + (l.alias ? '（' + U.esc(l.alias) + '）' : '') + '</option>';
        }).join('') + '</select>' +
        '<div class="hint">' + (s.parentLineId
          ? '它会作为「' + U.esc(M.line(st, s.parentLineId).name) + '」的一个分支出现在图鉴里，参数与母系独立。'
          : '留空就是一个独立细胞系。像 iPSC 下面派生 T-iPSC、M6-iPSC 这类克隆，就选上母系。') + '</div></div>';

      /* ── 生长参数 ── */
      body += '<div class="hr"></div><div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('chart', 15) + ' 生长参数</div>';
      body += '<div class="field"><label>生长方式</label><div class="chips">' +
        ['adherent', 'suspension', 'mixed'].map(function (g) {
          return '<button class="chip' + (s.growthMode === g ? ' on' : '') + '" data-growth="' + g + '" type="button">' +
            LE.GROWTH_LABEL[g] + '</button>';
        }).join('') + '</div></div>';
      body += '<div class="row">' +
        '<div class="field"><label>倍增时间 (h)</label><input class="input" type="number" step="1" min="4" data-f="doublingTimeH" value="' + s.doublingTimeH + '"></div>' +
        (susp
          ? '<div class="field"><label>密度上限 (cells/mL)</label><input class="input" type="number" step="100000" data-f="maxDensityPerMl" value="' + s.maxDensityPerMl + '"></div>'
          : '<div class="field"><label>饱和密度 (cells/cm²)</label><input class="input" type="number" step="10000" data-f="rhoMax" value="' + s.rhoMax + '"></div>') +
        '<div class="field"><label>' + (susp ? '接种密度 (cells/mL)' : '铺板密度 (cells/cm²)') + '</label>' +
        '<input class="input" type="number" step="1000" data-f="seedDensity" value="' + s.seedDensity + '"></div>' +
        '</div>';
      body += '<div class="row">' +
        '<div class="field"><label>传代比例下限 1:</label><input class="input" type="number" min="1" data-f="splitMin" value="' + s.splitMin + '"></div>' +
        '<div class="field"><label>上限 1:</label><input class="input" type="number" min="2" data-f="splitMax" value="' + s.splitMax + '"></div>' +
        '<div class="field"><label>建议最高代次 P</label><input class="input" type="number" min="1" data-f="maxPassage" value="' + s.maxPassage + '"></div>' +
        '<div class="field"><label>换液次数/周</label><input class="input" type="number" min="1" max="14" data-f="mediumChangePerWeek" value="' + s.mediumChangePerWeek + '"></div>' +
        '</div>';
      body += '<div class="row">' +
        '<div class="field"><label>消化方式</label><select class="input" data-f="detachBy">' +
        Object.keys(LE.DETACH_LABEL).map(function (d) {
          return '<option value="' + d + '"' + (s.detachBy === d ? ' selected' : '') + '>' + LE.DETACH_LABEL[d] + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>生物安全等级</label><select class="input" data-f="bsl">' +
        [1, 2].map(function (b) { return '<option value="' + b + '"' + (s.bsl === b ? ' selected' : '') + '>BSL-' + b + '</option>'; }).join('') +
        '</select></div>' +
        '</div>';

      /* ── 培养基 ── */
      body += '<div class="hr"></div><div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('beaker', 15) + ' 培养基</div>';
      body += '<div class="field"><label>用哪种培养基</label>' + W.mediumPickerRow(s.mediumId).replace('data-role="medium"', 'data-role="medium" data-f="medium"') + '</div>';
      body += '<div class="row">' +
        '<div class="field"><label>血清类型</label><select class="input" data-f="serumType">' +
        R.SERUMS.map(function (x) { return '<option value="' + x.id + '"' + (s.serumType === x.id ? ' selected' : '') + '>' + U.esc(x.name) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label>血清浓度 (%)</label><input class="input" type="number" min="0" max="50" step="1" data-f="serumPct" value="' + s.serumPct + '"></div>' +
        '</div>';
      body += '<div class="field"><label>添加剂</label><div class="chips">' +
        CC.Data.SUPPLEMENT_LIST.map(function (id) {
          var sp = CC.Data.SUPPLEMENT_BY_ID(id);
          var on = s.supplements.indexOf(id) >= 0;
          return '<button class="chip' + (on ? ' on' : '') + '" data-supp="' + id + '" type="button" title="' + U.esc(sp.conc) + '">' +
            U.esc(sp.short || sp.name) + (on ? ' ✓' : '') + '</button>';
        }).join('') + '</div></div>';
      body += '<div class="field"><label>配方备注（手动填写，会显示在图鉴档案里）</label>' +
        '<textarea class="input" data-f="mediumNote" placeholder="例如：DMEM/F12 + 1% N2 + 2% B27 + 20 ng/mL bFGF + 20 ng/mL EGF，每 2 天半换液">' + U.esc(s.mediumNote) + '</textarea></div>';

      /* ── 冻存 ── */
      body += '<div class="hr"></div><div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('freeze', 15) + ' 冻存</div>';
      body += '<div class="row">' +
        '<div class="field"><label>冻存浓度 (cells/mL)</label><input class="input" type="number" step="100000" data-f="cryoDensity" value="' + s.cryoDensity + '"></div>' +
        '<div class="field"><label>预期复苏活力 (%)</label><input class="input" type="number" min="5" max="99" data-f="thawViability" value="' + s.thawViability + '"></div>' +
        '</div>';

      /* ── 文字描述 ── */
      body += '<div class="hr"></div><div class="mb6" style="font-size:12.5px;font-weight:800">' + W.ico('book', 15) + ' 描述</div>';
      body += '<div class="field"><label>性格（图鉴里的一句话，可爱一点）</label>' +
        '<input class="input" data-f="personality" placeholder="例如：一株被反复传代仍然精神抖擞的顽主" value="' + U.esc(s.personality) + '"></div>';
      body += '<div class="field"><label>注意事项（会显示在复苏/传代向导里）</label>' +
        '<textarea class="input" data-f="quirk" placeholder="例如：贴壁不牢，消化时间不超过 2 分钟；不要长到 100% 汇合">' + U.esc(s.quirk) + '</textarea></div>';
      body += '<div class="field"><label>备注</label>' +
        '<textarea class="input" data-f="notes" placeholder="来源、引入日期、工作库位置…">' + U.esc(s.notes) + '</textarea></div>';

      return body;
    }

    var api = W.modal({
      title: editing ? ('编辑细胞系 · ' + editing.name) : (opts.parentLineId ? '新建分支细胞系' : '新建细胞系'),
      ico: 'cells', wide: true, body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        (isCustom ? '<button class="btn red" data-del type="button">删除</button>' : '') +
        '<button class="btn green" data-save type="button">' + (editing ? '保存修改' : '创建') + '</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'input', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        if (k === 'name' || k === 'alias' || k === 'species' || k === 'tissue' ||
          k === 'quirk' || k === 'notes' || k === 'mediumNote' || k === 'personality') {
          s[k] = t.value;
          if (k === 'name') refresh();
          return;
        }
        if (k === 'parent') { s.parentLineId = t.value; refresh(); return; }
        s[k] = t.type === 'number' ? Number(t.value) : t.value;
        if (k === 'growthMode') refresh();
      });
      U.on(a.el, 'change', '[data-f]', function (e, t) {
        var k = t.getAttribute('data-f');
        if (k === 'detachBy' || k === 'bsl' || k === 'serumType' || k === 'parent') { s[k] = k === 'bsl' ? Number(t.value) : t.value; refresh(); }
      });
      U.on(a.el, 'change', '[data-f="medium"]', function (e, t) { s.mediumId = t.value; });
      U.on(a.el, 'click', '[data-morph]', function (e, t) { s.morphology = t.getAttribute('data-morph'); refresh(); });
      U.on(a.el, 'click', '[data-color]', function (e, t) {
        s.color = t.getAttribute('data-color'); s.accent = U.lighten(s.color, 0.42); refresh();
      });
      U.on(a.el, 'click', '[data-acc]', function (e, t) { s.accessory = t.getAttribute('data-acc'); refresh(); });
      U.on(a.el, 'click', '[data-growth]', function (e, t) { s.growthMode = t.getAttribute('data-growth'); refresh(); });
      U.on(a.el, 'click', '[data-rand]', function () {
        avatarSeed = Math.floor(Math.random() * 1e9);
        var av = LE.randomAvatar(avatarSeed);
        s.morphology = av.morphology; s.color = av.color; s.accent = av.accent; s.accessory = av.accessory;
        refresh();
      });
      U.on(a.el, 'click', '[data-supp]', function (e, t) {
        var id = t.getAttribute('data-supp');
        var i = s.supplements.indexOf(id);
        if (i >= 0) s.supplements.splice(i, 1); else s.supplements.push(id);
        refresh();
      });
      U.on(a.el, 'click', '[data-newformula]', function () { WZ_mediumForm(); });
      U.on(a.el, 'click', '[data-reagents]', function () { WZ_reagentBrowser(function (mid) { if (mid) s.mediumId = mid; refresh(); }); });
      U.on(a.el, 'click', '[data-save]', function () {
        if (!s.name.trim()) { W.toast('给细胞系起个名字', 'warn'); return; }
        var payload = {
          name: s.name.trim(), alias: s.alias.trim(), species: s.species.trim(), tissue: s.tissue.trim(),
          parentLineId: s.parentLineId || null,
          morphology: s.morphology, color: s.color, accent: s.accent, accessory: s.accessory,
          growthMode: s.growthMode, doublingTimeH: s.doublingTimeH,
          rhoMax: s.growthMode === 'suspension' ? null : s.rhoMax,
          maxDensityPerMl: s.growthMode === 'suspension' ? s.maxDensityPerMl : (s.maxDensityPerMl || null),
          mediumId: s.mediumId, mediumNote: s.mediumNote, serumType: s.serumType, serumPct: s.serumPct,
          supplements: s.supplements, splitMin: s.splitMin, splitMax: s.splitMax, seedDensity: s.seedDensity,
          maxPassage: s.maxPassage, bsl: s.bsl, detachBy: s.detachBy,
          mediumChangePerWeek: s.mediumChangePerWeek, cryoDensity: s.cryoDensity,
          thawViability: s.thawViability, quirk: s.quirk.trim(), personality: s.personality.trim(),
          notes: s.notes, custom: true
        };
        var rec;
        if (editing && isCustom) {
          rec = M.updateLine(st, editing.id, payload);
          S.log('system', '修改了细胞系「' + rec.name + '」');
        } else if (editing && !isCustom) {
          /* 内建细胞系不能改，但可以"另存为"一个自己的版本 */
          payload.parentLineId = editing.id;
          rec = M.createLine(st, payload);
          S.log('system', '以内建系「' + editing.name + '」为母系，新建了分支「' + rec.name + '」');
        } else {
          rec = M.createLine(st, payload);
          S.log('system', '新建细胞系「' + rec.name + '」' +
            (rec.parentLineId ? '（母系 ' + M.line(st, rec.parentLineId).name + '）' : ''), { lineId: rec.id });
        }
        if (!rec) { W.toast('保存失败', 'bad'); return; }
        S.saveSoon(); S.emit('change', { reason: 'line' });
        api.close();
        W.toast((editing && isCustom ? '已保存' : '已创建') + '：' + rec.name, 'good');
        if (CC.Shell.current() === 'lines') CC.Shell.renderNow(true);
      });
      U.on(a.el, 'click', '[data-del]', function () {
        var kids = M.branchCount(st, editing.id);
        W.confirm({
          title: '删除这个细胞系？', danger: true, okText: '删除', ico: 'warning',
          body: '「' + U.esc(editing.name) + '」' + (kids ? ' 下面还有 <b>' + kids + '</b> 个分支，需要先删分支。' : ' 会被从图鉴里移除（历史记录不受影响）。')
        }).then(function (ok) {
          if (!ok) return;
          var r = M.deleteLine(st, editing.id);
          if (!r.ok) { W.toast(r.error, 'bad'); return; }
          S.log('system', '删除了细胞系「' + editing.name + '」');
          S.saveSoon(); S.emit('change', { reason: 'line' });
          api.close();
          W.toast('已删除', 'info');
        });
      });
    }
  };

  /* 延迟取用，避免和 wizards.js 的加载顺序耦合 */
  function WZ_mediumForm(id) { CC.Wizards.mediumForm(id); }
  function WZ_reagentBrowser(cb) { CC.Wizards.reagentBrowser(cb); }

  CC.LineEditor = LE;
})();
