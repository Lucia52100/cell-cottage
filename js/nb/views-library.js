/* 细胞小屋 · 手账版 — 资料库（细胞系 / 流程 / 试剂） */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = NB.Forms;
  var Views = NB.Views = NB.Views || {};
  var CD = window.CC.Data;

  var lineFilter = 'all';
  var reagentCat = 'all';
  var reagentShown = 40;

  Views.library = function (kind) {
    if (kind === 'protocols') return protocolsPage();
    if (kind === 'reagents') return reagentsPage();
    if (kind === 'vials') return vialsPage();
    return linesPage();
  };

  /* ────────── 液氮冻存管 ────────── */
  function vialsPage() {
    var all = S.state.vials.slice().sort(function (a, b) { return (b.frozenAt || 0) - (a.frozenAt || 0); });
    var active = all.filter(function (v) { return !v.usedUp && v.count > 0; });
    var tubes = active.reduce(function (n, v) { return n + (v.count || 0); }, 0);
    var html = '<div class="page">' +
      '<div class="page-head"><p class="eyebrow">资料库</p><h1 class="display">液氮冻存管</h1>' +
      '<p class="lede">' + tubes + ' 管在用（' + active.length + ' 条记录）。复苏时从这里扣减，库存才不会被忘记。</p></div>' +
      '<button class="btn btn--ghost" id="new-vial" style="margin-bottom:14px">' + UI.icon('plus', 16) + ' 登记一管</button>';
    if (!all.length) {
      html += '<div class="empty"><div class="empty-art">' + UI.icon('snowflake', 44) + '</div>' +
        '<h2>还没有冻存管</h2><p>冻存时记一笔，或者在这里手动登记。位置、代次和管数都会留在手账里。</p></div>';
    } else {
      var byLine = {};
      all.forEach(function (v) { (byLine[v.lineId] = byLine[v.lineId] || []).push(v); });
      Object.keys(byLine).forEach(function (lid) {
        var l = Data.line(lid) || {};
        html += '<div class="group-label">' + U.esc(l.name || lid || '未命名细胞系') + '</div>';
        byLine[lid].forEach(function (v) {
          var spent = v.usedUp || v.count <= 0;
          html += '<button class="line-row" data-vial="' + v.id + '"' + (spent ? ' style="opacity:.55"' : '') + '>' +
            '<span class="line-face">' + UI.icon('snowflake', 24) + '</span>' +
            '<span class="line-main"><b>' + U.esc(v.location || '未记位置') + '</b>' +
            '<small>P' + v.passage + ' · ' + (v.cellsPerVial ? U.fmtCells(v.cellsPerVial) + ' 个/管' : '未记细胞数') + ' · ' + U.fmtDate(v.frozenAt) + '</small></span>' +
            '<span class="line-meta">' + (spent ? '已用完' : v.count + ' 管') + '</span>' +
            UI.icon('chevron-right', 16) + '</button>';
        });
      });
    }
    html += '<div class="page-end">— 液氮账本 —</div></div>';
    return {
      html: html,
      mount: function (root) {
        U.on(root, 'click', function (e) {
          if (e.target.closest('#new-vial')) { F.openVial({}); return; }
          var row = e.target.closest('[data-vial]');
          if (row) {
            var v = Data.vial(row.getAttribute('data-vial'));
            if (v) F.openVial({ vial: v });
          }
        });
      }
    };
  }

  /* ────────── 细胞系 ────────── */
  var MORPH = {
    epithelial: '上皮样', fibroblast: '成纤维样', 'fibroblast-like': '成纤维样',
    endothelial: '内皮样', neuronal: '神经元样', glial: '胶质样', 'epithelial-like': '上皮样',
    lymphoblast: '淋巴母细胞样', 'B lymphocyte': 'B 淋巴细胞', monocyte: '单核细胞',
    hepatocyte: '肝细胞样', myoblast: '肌母细胞样', keratinocyte: '角质形成细胞',
    'stem cell': '干细胞', organoid: '类器官', suspension: '悬浮'
  };
  function morphText(m) { return m ? (MORPH[m] || m) : ''; }

  function linesPage() {
    var groups = Data.lineGroups();
    var html = '<div class="page">' +
      '<div class="page-head"><p class="eyebrow">资料库</p><h1 class="display">细胞系图鉴</h1>' +
      '<p class="lede">' + Data.lines().length + ' 个常用系。不同方向可以各养各的，手账只记录你实际做的。</p></div>' +
      '<div class="search-bar"><span class="search-ico">' + UI.icon('search', 18) + '</span>' +
      '<input id="line-search" type="search" placeholder="搜名字、组织、别名" autocomplete="off"></div>' +
      '<div class="chips chips--filter" id="line-filter">' +
      [['all', '全部'], ['adherent', '贴壁'], ['suspension', '悬浮'], ['stem', '干细胞']].map(function (p) {
        return '<button class="chip' + (lineFilter === p[0] ? ' is-on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div><div id="line-list">';

    groups.forEach(function (g) {
      html += '<div class="group-label">' + U.esc(g.name) + '</div>';
      g.lines.forEach(function (l) {
        var search = (l.name + ' ' + (l.alias || '') + ' ' + (l.tissue || '') + ' ' + (l.species || '')).toLowerCase();
        var grow = l.growthMode === 'suspension' ? 'suspension' : (l.stem ? 'stem' : 'adherent');
        html += '<button class="line-row" data-line="' + l.id + '" data-search="' + U.esc(search) + '" data-growth="' + grow + '">' +
          '<span class="line-face">' + UI.face(l, 48, l.id.length + 5) + '</span>' +
          '<span class="line-main"><b>' + U.esc(l.name) + (l.builtin ? '' : ' <em class="tag tag--tiny">自建</em>') + '</b>' +
          '<small>' + U.esc([l.species, l.tissue, morphText(l.morphology)].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="line-meta">P≤' + (l.maxPassage || 30) + '<small>' + (l.doublingTimeH ? l.doublingTimeH + ' h' : '') + '</small></span>' +
          UI.icon('chevron-right', 16) + '</button>';
      });
    });
    html += '</div><p class="list-empty-hint" id="line-empty" hidden>没有匹配的细胞系</p>' +
      '<div class="page-end">— 资料库 —</div></div>';

    return {
      html: html,
      mount: function (root) {
        var search = root.querySelector('#line-search');
        function apply() {
          var q = (search.value || '').trim().toLowerCase();
          var n = 0;
          root.querySelectorAll('.line-row').forEach(function (el) {
            var okQ = !q || el.getAttribute('data-search').indexOf(q) >= 0;
            var okF = lineFilter === 'all' || el.getAttribute('data-growth') === lineFilter;
            el.hidden = !(okQ && okF);
            if (okQ && okF) n++;
          });
          var empty = root.querySelector('#line-empty');
          if (empty) empty.hidden = n > 0;
        }
        if (search) search.addEventListener('input', U.debounce(apply, 100));
        U.on(root, 'click', function (e) {
          var f = e.target.closest('[data-filter]');
          if (f) {
            lineFilter = f.getAttribute('data-filter');
            root.querySelectorAll('#line-filter .chip').forEach(function (x) { x.classList.toggle('is-on', x === f); });
            apply();
            return;
          }
          var row = e.target.closest('[data-line]');
          if (row) openLine(row.getAttribute('data-line'));
        });
      }
    };
  }

  function openLine(id) {
    var l = Data.line(id);
    if (!l) return;
    var mine = S.state.cultures.filter(function (c) { return c.lineId === id && c.status === 'active'; });
    var body = '<div class="line-detail">' +
      '<div class="line-hero">' + UI.face(l, 84, id.length + 2) +
      '<div><h2>' + U.esc(l.name) + '</h2><p>' + U.esc([l.species, l.tissue].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="muted">' + U.esc([l.morphology, l.growthMode === 'suspension' ? '悬浮' : '贴壁'].filter(Boolean).join(' · ')) + '</p></div></div>' +
      '<dl class="info-grid">' +
      '<div><dt>倍增时间</dt><dd>' + (l.doublingTimeH ? '约 ' + l.doublingTimeH + ' h' : '—') + '</dd></div>' +
      '<div><dt>传代比例</dt><dd>1:' + (l.splitMin || 2) + ' – 1:' + (l.splitMax || 4) + '</dd></div>' +
      '<div><dt>培养基</dt><dd>' + U.esc(Data.mediumName(l.mediumId)) + '</dd></div>' +
      '<div><dt>血清</dt><dd>' + (l.serumPct ? l.serumPct + '% ' + (l.serumType || 'FBS') : '无 / 特殊') + '</dd></div>' +
      '<div><dt>换液频率</dt><dd>' + (l.mediumChangePerWeek ? l.mediumChangePerWeek + ' 次 / 周' : '—') + '</dd></div>' +
      '<div><dt>最高代次</dt><dd>P' + (l.maxPassage || 30) + '</dd></div>' +
      '<div><dt>冻存密度</dt><dd>' + (l.cryoDensity ? U.fmtCells(l.cryoDensity) + ' / mL' : '—') + '</dd></div>' +
      '<div><dt>生物安全</dt><dd>BSL-' + (l.bsl || 2) + '</dd></div>' +
      '</dl>' +
      (l.supplements && l.supplements.length ? '<div class="line-supp"><b>添加物</b><p>' + U.esc(l.supplements.join('、')) + '</p></div>' : '') +
      (l.quirk ? '<div class="quote-note">' + U.esc(l.quirk) + '</div>' : '') +
      (mine.length ? '<p class="muted">在养：' + mine.map(function (c) { return U.esc(c.label); }).join('、') + '</p>' : '') +
      '<div class="sheet-actions"><button class="btn btn--primary" data-new-from-line>用它建培养物</button>' +
      '<button class="btn btn--ghost" data-custom-line>在它基础上自建</button></div></div>';
    var s = UI.sheet({ title: '细胞系', body: body, tall: true });
    U.on(s.root, 'click', function (e) {
      if (e.target.closest('[data-new-from-line]')) { s.close(); setTimeout(function () { F.openCulture({ lineId: id }); }, 180); }
      if (e.target.closest('[data-custom-line]')) {
        s.close();
        setTimeout(function () {
          F.openLine({ line: { name: l.name + '（自定义）', alias: l.alias, species: l.species, tissue: l.tissue, morphology: l.morphology, growthMode: l.growthMode, doublingTimeH: l.doublingTimeH, mediumId: l.mediumId, serumPct: l.serumPct, mediumChangePerWeek: l.mediumChangePerWeek, splitMin: l.splitMin, splitMax: l.splitMax, color: l.color, accent: l.accent, note: l.note } });
        }, 180);
      }
    });
  }

  /* ────────── 流程 ────────── */
  function protocolsPage() {
    var list = Data.protocols();
    var cats = {};
    list.forEach(function (p) { (cats[p.category || '其它'] = cats[p.category || '其它'] || []).push(p); });
    var html = '<div class="page">' +
      '<div class="page-head"><p class="eyebrow">资料库</p><h1 class="display">实验流程</h1>' +
      '<p class="lede">不用背步骤。做之前扫一眼，做完顺手记一笔。</p></div>' +
      '<div class="protocol-grid">' + Object.keys(cats).map(function (cat) {
        return '<div class="group-label">' + U.esc(cat) + '</div>' + cats[cat].map(function (p) {
          return '<button class="protocol-card" data-protocol="' + p.id + '">' +
            '<span class="proto-ico">' + UI.icon(p.icon || 'book', 22) + '</span>' +
            '<span class="proto-main"><b>' + U.esc(p.name) + '</b><small>' + U.esc(p.summary || (p.steps ? p.steps.length + ' 步' : '')) + '</small></span>' +
            UI.icon('chevron-right', 17) + '</button>';
        }).join('');
      }).join('') + '</div>' +
      '<button class="btn btn--ghost btn--block" data-new-protocol>+ 写一个自己的流程</button>' +
      '<div class="page-end">— 资料库 —</div></div>';
    return {
      html: html,
      mount: function (root) {
        U.on(root, 'click', function (e) {
          var p = e.target.closest('[data-protocol]');
          if (p) { F.openProtocol(Data.protocol(p.getAttribute('data-protocol'))); return; }
          if (e.target.closest('[data-new-protocol]')) F.openCustomProtocol();
        });
      }
    };
  }

  /* ────────── 试剂 ────────── */
  function reagentsPage() {
    var cats = CD.REAGENT_CATEGORIES || [];
    var all = CD.REAGENTS || [];
    var html = '<div class="page">' +
      '<div class="page-head"><p class="eyebrow">资料库</p><h1 class="display">试剂速查</h1>' +
      '<p class="lede">' + all.length + ' 个常用产品，含厂商与货号。价格只作量级参考。</p></div>' +
      '<div class="search-bar"><span class="search-ico">' + UI.icon('search', 18) + '</span>' +
      '<input id="reagent-search" type="search" placeholder="搜名称、货号、用途" autocomplete="off"></div>' +
      '<div class="chips chips--scroll" id="reagent-cats">' +
      '<button class="chip' + (reagentCat === 'all' ? ' is-on' : '') + '" data-cat="all">全部</button>' +
      cats.map(function (c) { return '<button class="chip' + (reagentCat === c.id ? ' is-on' : '') + '" data-cat="' + c.id + '">' + c.name + '</button>'; }).join('') + '</div>' +
      '<div id="reagent-list"></div><p class="list-empty-hint" id="reagent-empty" hidden>没有匹配的试剂</p>' +
      '<div class="page-end">— 资料库 —</div></div>';

    return {
      html: html,
      mount: function (root) {
        var search = root.querySelector('#reagent-search');
        var listEl = root.querySelector('#reagent-list');
        function render() {
          var q = (search.value || '').trim();
          var rows = all.filter(function (r) {
            if (reagentCat !== 'all' && r.category !== reagentCat) return false;
            if (!q) return true;
            var text = (r.name + ' ' + (r.nameEn || '') + ' ' + (r.cat || '') + ' ' + (r.aliases || []).join(' ') + ' ' + (r.note || '')).toLowerCase();
            return text.indexOf(q.toLowerCase()) >= 0;
          });
          listEl.innerHTML = rows.slice(0, reagentShown).map(function (r) {
            return '<button class="reagent-row" data-reagent="' + r.id + '">' +
              '<span class="reagent-main"><b>' + U.esc(r.name) + '</b><small>' + U.esc([r.vendor, r.cat ? '货号 ' + r.cat : '', r.size].filter(Boolean).join(' · ')) + '</small></span>' +
              '<span class="reagent-price">' + (r.priceUsd ? '$' + r.priceUsd : '') + '</span></button>';
          }).join('') + (rows.length > reagentShown ? '<button class="btn btn--ghost btn--block" data-more-reagents>再显示 ' + Math.min(40, rows.length - reagentShown) + ' 个</button>' : '');
          var empty = root.querySelector('#reagent-empty');
          if (empty) empty.hidden = rows.length > 0;
          listEl.setAttribute('data-total', rows.length);
        }
        if (search) search.addEventListener('input', U.debounce(function () { reagentShown = 40; render(); }, 100));
        U.on(root, 'click', function (e) {
          var cat = e.target.closest('[data-cat]');
          if (cat) {
            reagentCat = cat.getAttribute('data-cat');
            reagentShown = 40;
            root.querySelectorAll('#reagent-cats .chip').forEach(function (x) { x.classList.toggle('is-on', x === cat); });
            render();
            return;
          }
          if (e.target.closest('[data-more-reagents]')) { reagentShown += 40; render(); return; }
          var row = e.target.closest('[data-reagent]');
          if (row) openReagent(row.getAttribute('data-reagent'));
        });
        render();
      }
    };
  }

  function openReagent(id) {
    var r = (CD.REAGENTS || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var cat = (CD.REAGENT_CATEGORIES || []).filter(function (c) { return c.id === r.category; })[0];
    var used = (r.usedFor || []).map(function (x) { return Data.lineName(x); }).filter(Boolean);
    var body = '<div class="reagent-detail"><h2>' + U.esc(r.name) + '</h2>' +
      (r.nameEn ? '<p class="muted">' + U.esc(r.nameEn) + '</p>' : '') +
      '<dl class="info-grid"><div><dt>厂商</dt><dd>' + U.esc(r.vendor || '—') + '</dd></div>' +
      '<div><dt>货号</dt><dd>' + U.esc(r.cat || '待核实') + '</dd></div>' +
      '<div><dt>规格</dt><dd>' + U.esc(r.size || '—') + '</dd></div>' +
      '<div><dt>分类</dt><dd>' + U.esc(cat ? cat.name : r.category || '—') + '</dd></div>' +
      '<div><dt>参考价</dt><dd>' + (r.priceUsd ? '$' + r.priceUsd : '—') + '</dd></div>' +
      '<div><dt>适用</dt><dd>' + U.esc(used.length ? used.slice(0, 5).join('、') : '—') + '</dd></div></dl>' +
      (r.note ? '<div class="quote-note">' + U.esc(r.note) + '</div>' : '') +
      (r.url ? '<p><a class="link" href="' + U.esc(r.url) + '" target="_blank" rel="noopener">打开产品页</a></p>' : '') +
      '</div>';
    UI.sheet({ title: '试剂', body: body, tall: true });
  }
})();
