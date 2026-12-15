  /* ═══════════════════════════════════════════════════════════
     试剂目录浏览器 —— 按名称或真实货号搜索，直接加到库存
     ═══════════════════════════════════════════════════════════ */
  WZ.reagentBrowser = function (onPick) {
    var R = CC.Registry;
    if (!R.hasReagentCatalog()) {
      W.modal({
        title: '试剂目录', ico: 'beaker', narrow: true,
        body: '<p class="small" style="line-height:1.8">试剂目录数据文件 <span class="mono">js/data/reagents.js</span> 没有加载，' +
          '所以现在不能按货号搜索。<br><br>你仍然可以：</p>' +
          '<div class="btn-row mt10"><button class="btn sm green" data-close="1" type="button">关闭</button>' +
          '<button class="btn sm ghost" data-mf type="button">自己写一个配方</button></div>',
        onMount: function (a) {
          U.on(a.el, 'click', '[data-mf]', function () { a.close(); WZ.mediumForm(); });
        }
      });
      return;
    }

    var s = { q: '', vendor: '', category: '', limit: 60 };

    function results() {
      return R.searchReagents(s.q, { vendor: s.vendor || null, category: s.category || null, limit: s.limit });
    }

    function render() {
      var list = results();
      var body = '';

      body += '<div class="row mb10">' +
        '<div class="field f1" style="min-width:220px"><label>搜索（名称或货号）</label>' +
        '<input class="input" data-q placeholder="例如 mTeSR1 / 100-0013 / D2650 / trypsin" value="' + U.esc(s.q) + '"></div>' +
        '<div class="field"><label>品牌</label><select class="input" data-vendor>' +
        '<option value="">全部</option>' +
        CC.Data.REAGENT_VENDORS.map(function (v) { return '<option' + (s.vendor === v ? ' selected' : '') + '>' + U.esc(v) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label>类别</label><select class="input" data-cat>' +
        '<option value="">全部</option>' +
        CC.Data.REAGENT_CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (s.category === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>'; }).join('') +
        '</select></div>' +
        '</div>';

      body += '<div class="small muted mb8">共 ' + CC.Data.REAGENTS.length + ' 个真实产品 · 匹配 <b>' + list.length + '</b> 个' +
        (list.length >= s.limit ? '（只显示前 ' + s.limit + ' 个，再输入几个字缩小范围）' : '') + '</div>';

      if (!list.length) {
        body += '<p class="small muted">没找到。换个关键词，或者清空品牌/类别筛选。</p>';
      } else {
        body += '<div class="tbl-wrap" style="max-height:min(56vh,560px);overflow-y:auto">' +
          '<table class="tbl"><thead><tr><th>产品</th><th>货号</th><th class="num">规格</th><th class="num">目录价</th><th></th></tr></thead><tbody>' +
          list.map(function (rg) {
            return '<tr><td><b>' + U.esc(rg.name) + '</b>' +
              '<div class="small muted">' + U.esc(rg.vendor) + ' · ' + U.esc(rg.nameEn || '') + '</div>' +
              (rg.note ? '<div class="small muted clamp2">' + U.esc(rg.note) + '</div>' : '') + '</td>' +
              '<td class="mono small">' + U.esc(rg.cat || '—') + '</td>' +
              '<td class="num small">' + U.esc(rg.size || '—') + '</td>' +
              '<td class="num small">' + (rg.priceUsd ? '$' + rg.priceUsd : '—') + '</td>' +
              '<td class="nowrap"><button class="btn xs" data-use="' + U.esc(rg.id) + '" type="button">选用</button>' +
              '<button class="btn xs ghost" data-stock="' + U.esc(rg.id) + '" type="button">入库</button></td></tr>';
          }).join('') + '</tbody></table></div>';
      }

      body += '<div class="card flat tight small mt10" style="line-height:1.8">' +
        '<b>' + W.ico('info', 14) + ' 说明</b><br>' +
        '· 货号来自各厂商公开目录，价格是量级参考，请以你自己的采购价为准<br>' +
        '· 「选用」会把这一项当作当前用的培养基；「入库」按体积建一个批次，之后换液会自动扣减<br>' +
        '· 找不到的产品可以自己写配方，或者用「手动添加」把它录进来</div>';

      return body;
    }

    var api = W.modal({
      title: '试剂目录 · 按货号或名称搜索', ico: 'beaker', wide: true,
      body: render(),
      footer: '<button class="btn ghost" data-close="1" type="button">关闭</button>' +
        '<button class="btn ghost" data-newformula type="button">自己写配方</button>',
      onMount: function (a) { bind(a); }
    });
    function refresh() { api.setBody(render()); bind(api); }

    function bind(a) {
      if (a._ccBound) return; a._ccBound = true;
      U.on(a.el, 'input', '[data-q]', U.debounce(function (e, t) {
        s.q = t.value; refresh();
        var inp = U.$('[data-q]', api.el);
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }, 260));
      U.on(a.el, 'change', '[data-vendor]', function (e, t) { s.vendor = t.value; refresh(); });
      U.on(a.el, 'change', '[data-cat]', function (e, t) { s.category = t.value; refresh(); });
      U.on(a.el, 'click', '[data-newformula]', function () { api.close(); WZ.mediumForm(); });
      U.on(a.el, 'click', '[data-use]', function (e, t) {
        var rg = R.reagentById(t.getAttribute('data-use'));
        if (!rg) return;
        var mid = R.reagentMediumId(rg.id);
        api.close();
        if (onPick) onPick(mid);
        else W.toast('已选用：' + rg.name, 'good');
      });
      U.on(a.el, 'click', '[data-stock]', function (e, t) {
        var rg = R.reagentById(t.getAttribute('data-stock'));
        if (!rg) return;
        api.close();
        WZ.reagentStockForm(rg, onPick);
      });
    }
  };

  /** 把一个目录试剂按体积入库存 */
  WZ.reagentStockForm = function (rg, onPick) {
    var R = CC.Registry;
    var mid = R.reagentMediumId(rg.id);
    var guessMl = 500;
    if (rg.sizeMl) guessMl = rg.sizeMl;
    else if (rg.size) {
      var mm = /([\d.]+)\s*(L|mL|ml)/.exec(rg.size);
      if (mm) guessMl = mm[2].toLowerCase() === 'l' ? parseFloat(mm[1]) * 1000 : parseFloat(mm[1]);
    }
    W.modal({
      title: '入库 · ' + rg.name, ico: 'beaker',
      body: '<div class="card flat tight mb10">' +
        '<div style="font-size:13px;font-weight:800">' + U.esc(rg.name) + '</div>' +
        '<div class="small muted">' + U.esc(rg.vendor) + (rg.cat ? ' · 货号 ' + U.esc(rg.cat) : '') +
        (rg.size ? ' · 规格 ' + U.esc(rg.size) : '') + '</div>' +
        (rg.note ? '<div class="small mt6" style="line-height:1.7">' + U.esc(rg.note) + '</div>' : '') + '</div>' +
        '<div class="row">' +
        '<div class="field"><label>入库体积 (mL)</label><input class="input" type="number" step="10" value="' + guessMl + '" data-v></div>' +
        '<div class="field"><label>批次号</label><input class="input" data-l placeholder="自动生成"></div>' +
        '<div class="field"><label>有效期（天）</label><input class="input" type="number" value="' + (rg.category === 'serum' ? 365 : 28) + '" data-e></div>' +
        '</div>' +
        '<div class="small muted">入库后会出现在所有「选择培养基」的下拉框里，换液和传代时自动扣减。</div>',
      footer: '<button class="btn ghost" data-close="1" type="button">取消</button>' +
        '<button class="btn green" data-go type="button">入库并选用</button>',
      onMount: function (a) {
        U.on(a.el, 'click', '[data-go]', function () {
          var b = A.addMediumBatch({
            mediumId: mid,
            volumeMl: Number(U.$('[data-v]', a.el).value) || guessMl,
            lot: U.$('[data-l]', a.el).value || undefined,
            expiresDays: Number(U.$('[data-e]', a.el).value) || 28
          });
          a.close();
          W.toast('已入库：' + rg.name + ' ' + b.volumeMl + ' mL', 'good');
          if (onPick) onPick(mid);
        });
      }
    });
  };
