/* 细胞小屋 · 手账版 — 表单与选择器 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U;
  var UI = NB.UI;
  var Data = NB.Data;
  var S = NB.Store;
  var F = {};

  function toInput(ms) {
    var d = new Date(ms == null ? Date.now() : ms);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromInput(v) {
    var t = new Date(v).getTime();
    return isFinite(t) ? t : Date.now();
  }
  F.toInput = toInput;

  function currentCulture(opts) {
    if (opts.cultureId) return Data.culture(opts.cultureId);
    return null;
  }

  function optionsForVessels(selected) {
    var groups = [
      { name: '培养瓶', ids: ['flask-t25', 'flask-t75', 'flask-t175', 'flask-t225'] },
      { name: '培养皿', ids: ['dish-35', 'dish-60', 'dish-100', 'dish-150'] },
      { name: '多孔板', ids: ['plate-6', 'plate-12', 'plate-24', 'plate-48', 'plate-96', 'plate-384'] },
      { name: '多层 / 转瓶', ids: ['stack-1', 'stack-2', 'stack-4', 'stack-10', 'spinner-125', 'spinner-250', 'spinner-500'] }
    ];
    return groups.map(function (g) {
      return '<optgroup label="' + g.name + '">' + g.ids.map(function (id) {
        var v = Data.vessel(id);
        return '<option value="' + id + '"' + (id === selected ? ' selected' : '') + '>' + U.esc(v.name) + ' · ' + (v.volumeMl || v.volumePerWellMl || 0) + ' mL</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }
  F.optionsForVessels = optionsForVessels;

  function optionsForMedia(selected) {
    return Data.media().map(function (m) {
      return '<option value="' + m.id + '"' + (m.id === selected ? ' selected' : '') + '>' + U.esc(m.name) + '</option>';
    }).join('');
  }
  F.optionsForMedia = optionsForMedia;

  function optionsForProjects(selected) {
    return '<option value="">未分项目</option>' + Data.projects(true).map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === selected ? ' selected' : '') + '>' + U.esc(p.name) + '</option>';
    }).join('');
  }

  function optionsForLines(selected) {
    return Data.lineGroups().map(function (g) {
      return '<optgroup label="' + U.esc(g.name) + '">' + g.lines.map(function (l) {
        return '<option value="' + l.id + '"' + (l.id === selected ? ' selected' : '') + '>' + U.esc(l.name) + (l.alias ? ' · ' + U.esc(l.alias) : '') + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }

  /* ── 通用表单壳 ── */
  F.formSheet = function (opts) {
    var body = '<form class="form" id="sheet-form" novalidate>' + opts.body + '</form>';
    var footer = '<button class="btn btn--ghost" data-cancel>取消</button>' +
      (opts.deleteLabel ? '<button class="btn btn--danger btn--quiet" data-delete>' + U.esc(opts.deleteLabel) + '</button>' : '') +
      '<button class="btn btn--primary" data-submit>' + U.esc(opts.submitLabel || '保存') + '</button>';
    var sheet = UI.sheet({
      title: opts.title, sub: opts.sub, body: body, footer: footer,
      full: opts.full, tall: opts.tall, onClose: opts.onClose
    });
    var form = U.$('#sheet-form', sheet.root);
    if (opts.mount) opts.mount(form, sheet);
    U.on(sheet.root, 'click', function (e) {
      if (e.target.closest('[data-cancel]')) sheet.close();
      if (e.target.closest('[data-submit]')) {
        if (form.reportValidity && !form.reportValidity()) return;
        var res = opts.onSubmit(form, sheet);
        if (res !== false) sheet.close();
      }
      if (e.target.closest('[data-delete]')) {
        if (opts.onDelete) opts.onDelete(sheet);
      }
    });
    U.on(form, 'submit', function (e) {
      e.preventDefault();
      if (form.reportValidity && !form.reportValidity()) return;
      var res = opts.onSubmit(form, sheet);
      if (res !== false) sheet.close();
    });
    return sheet;
  };

  F.data = function (form) {
    var fd = new FormData(form);
    var out = {};
    fd.forEach(function (v, k) { out[k] = v; });
    return out;
  };

  F.num = function (v, d) {
    if (v === '' || v == null) return d == null ? null : d;
    var n = Number(v);
    return isFinite(n) ? n : (d == null ? null : d);
  };

  /* ── 选培养物 ── */
  F.pickCulture = function (opts) {
    opts = opts || {};
    var list = Data.activeCultures().sort(function (a, b) {
      return (Data.projectName(a.projectId) || '').localeCompare(Data.projectName(b.projectId) || '') || a.label.localeCompare(b.label);
    });
    var body = '<div class="picker-search">' + UI.icon('search', 18) + '<input class="input" id="pick-q" placeholder="搜索培养物 / 细胞系 / 项目" autocomplete="off"></div>' +
      '<div class="picker-list" id="pick-list"></div>';
    var s = UI.sheet({ title: opts.title || '选择培养物', body: body, tall: true });
    function paint(q) {
      q = String(q || '').toLowerCase();
      var rows = list.filter(function (c) {
        var t = (c.label + ' ' + Data.lineName(c.lineId) + ' ' + (Data.projectName(c.projectId) || '')).toLowerCase();
        return !q || t.indexOf(q) >= 0;
      });
      var host = U.$('#pick-list', s.root);
      if (!rows.length) {
        host.innerHTML = '<div class="picker-empty">没有匹配的培养物。<br><button class="btn btn--small" data-new-culture>新建一个</button></div>';
      } else {
        host.innerHTML = rows.map(function (c) {
          var line = Data.line(c.lineId);
          return '<button class="picker-row" data-pick="' + c.id + '">' +
            '<span class="picker-face">' + UI.face(line, 38, c.passage + 3) + '</span>' +
            '<span class="picker-main"><b>' + U.esc(c.label) + '</b><small>P' + c.passage + ' · ' + U.esc(Data.projectName(c.projectId) || '未分项目') + ' · ' + U.fmtSince(c.lastFedAt) + '换液</small></span>' +
            UI.icon('chevron-right', 18) + '</button>';
        }).join('');
      }
    }
    paint('');
    U.on(s.root, 'input', function (e) {
      if (e.target.id === 'pick-q') paint(e.target.value);
    });
    U.on(s.root, 'click', function (e) {
      var b = e.target.closest('[data-pick]');
      if (b) {
        var c = Data.culture(b.getAttribute('data-pick'));
        s.close();
        if (opts.onPick) opts.onPick(c);
      }
      if (e.target.closest('[data-new-culture]')) {
        s.close();
        setTimeout(function () { F.openCulture({}); }, 180);
      }
    });
    return s;
  };

  /* ── 选细胞系 ── */
  F.pickLine = function (opts) {
    opts = opts || {};
    var body = '<div class="picker-search">' + UI.icon('search', 18) + '<input class="input" id="pick-q" placeholder="搜索名称 / 组织 / 别名" autocomplete="off"></div>' +
      '<div class="picker-list picker-list--lines" id="pick-list"></div>';
    var s = UI.sheet({ title: opts.title || '选择细胞系', body: body, tall: true });
    function paint(q) {
      q = String(q || '').toLowerCase();
      var groups = Data.lineGroups();
      var html = '';
      groups.forEach(function (g) {
        var rows = g.lines.filter(function (l) {
          return !q || (l.name + ' ' + (l.alias || '') + ' ' + (l.tissue || '')).toLowerCase().indexOf(q) >= 0;
        });
        if (!rows.length) return;
        html += '<div class="picker-group">' + U.esc(g.name) + '</div>';
        html += rows.map(function (l) {
          return '<button class="picker-row" data-pick="' + l.id + '">' +
            '<span class="picker-face">' + UI.face(l, 36, 5) + '</span>' +
            '<span class="picker-main"><b>' + U.esc(l.name) + '</b><small>' + U.esc(l.tissue || '') + ' · ' + (l.growthMode === 'suspension' ? '悬浮' : '贴壁') + '</small></span>' +
            UI.icon('chevron-right', 18) + '</button>';
        }).join('');
      });
      if (!html) html = '<div class="picker-empty">没有找到。<br><button class="btn btn--small" data-new-line>添加自定义细胞系</button></div>';
      U.$('#pick-list', s.root).innerHTML = html;
    }
    paint('');
    U.on(s.root, 'input', function (e) { if (e.target.id === 'pick-q') paint(e.target.value); });
    U.on(s.root, 'click', function (e) {
      var b = e.target.closest('[data-pick]');
      if (b) {
        var l = Data.line(b.getAttribute('data-pick'));
        s.close();
        if (opts.onPick) opts.onPick(l);
      }
      if (e.target.closest('[data-new-line]')) {
        s.close();
        setTimeout(function () { F.openLine({}); }, 180);
      }
    });
    return s;
  };

  /* ── 记一笔 ── */
  F.openRecord = function (opts) {
    opts = opts || {};
    var type = opts.type || 'observe';
    if (opts.reminder && opts.reminder.action && Data.OPS[opts.reminder.action]) type = opts.reminder.action;
    var c = currentCulture(opts);
    var at = opts.at || Date.now();
    var fromReminder = opts.fromReminder || (opts.reminder ? opts.reminder.id : '');

    function opGrid() {
      return '<div class="op-grid">' + Data.OP_ORDER.map(function (t) {
        var op = Data.OPS[t];
        if (t === 'thaw' && c) return '';
        return '<button type="button" class="op-btn' + (t === type ? ' is-on' : '') + '" data-op="' + t + '" style="--c:' + op.color + '">' +
          '<span>' + UI.icon(op.icon, 20) + '</span><small>' + U.esc(op.label) + '</small></button>';
      }).join('') + '</div>';
    }

    function cultureSection() {
      if (type === 'thaw') return '<div class="form-note">复苏会新建一个培养物；选好细胞系和器皿即可。</div>';
      return '<div class="form-section" id="cult-section">' +
        '<div class="form-label">培养物' + (type === 'note' ? '（可选）' : '') + '</div>' +
        '<input type="hidden" name="cultureId" id="culture-id" value="' + (c ? c.id : '') + '">' +
        '<button type="button" class="picker-trigger" id="pick-culture">' +
        (c ? '<span class="picker-face">' + UI.face(Data.line(c.lineId), 36, c.passage + 1) + '</span><span class="picker-main"><b>' + U.esc(c.label) + '</b><small>P' + c.passage + ' · ' + U.esc(Data.projectName(c.projectId) || '未分项目') + '</small></span>'
          : '<span class="picker-main picker-main--empty"><b>选择培养物</b><small>这笔记在哪个培养物上</small></span>') +
        UI.icon('chevron-down', 18) + '</button></div>';
    }

    function confluenceField(label, value, hint) {
      var has = !(value == null || value === '');
      return '<div class="form-section">' +
        '<div class="form-label">' + label + '<span class="label-val"><output id="conf-out">' + (has ? value + '%' : '未测') + '</output></span></div>' +
        '<input class="range" type="range" name="confluence" id="conf-range" min="0" max="100" step="1" value="' + (has ? value : 0) + '" data-empty="' + (has ? '0' : '1') + '">' +
        '<div class="range-ticks"><span>0</span><span>50</span><span>80</span><span>100</span></div>' +
        '<div class="quick-chips" data-range-for="conf-range">' +
        [30, 50, 70, 80, 90].map(function (v) { return '<button type="button" data-v="' + v + '"' + (String(v) === String(value) ? ' class="is-on"' : '') + '>' + v + '%</button>'; }).join('') +
        '<button type="button" data-v=""' + (has ? '' : ' class="is-on"') + '>未测</button>' +
        '</div><p class="form-note">' + (hint || '没测就点「未测」或留空；不填不会触发汇合度提醒。') + '</p></div>';
    }

    function dynFields() {
      var html = '';
      if (type === 'observe') {
        html += confluenceField('汇合度', '', c && c.confluence != null
          ? '上次记录 ' + c.confluence + '%。不拖动滑块就记「未测」，避免把旧值当成新测量。'
          : '');
        html += UI.field({ label: '形态 / 异常（可选）', name: 'morphology', placeholder: '如：贴壁良好、少量漂浮、颗粒增多…' });
      } else if (type === 'feed') {
        html += '<div class="form-grid">' +
          UI.field({ label: '培养基', name: 'mediumId', type: 'select', options: optionsForMedia(c ? c.mediumId : 'dmem-hg') }) +
          UI.field({ label: '体积（mL）', name: 'volumeMl', type: 'number', inputmode: 'decimal', step: '0.1', value: c ? c.volumeMl : Data.vessel('flask-t25').volumeMl }) +
          '</div>';
        var batches = c ? Data.mediaBatches(c.mediumId) : Data.mediaBatches();
        html += UI.field({
          label: '培养基批号（可选）', name: 'mediumBatch', type: 'select',
          options: '<option value="">不指定</option>' + batches.map(function (m) {
            return '<option value="' + m.id + '"' + (c && c.mediumBatch === m.id ? ' selected' : '') + '>' + U.esc(m.lot + ' · ' + Data.mediumName(m.mediumId)) + '</option>';
          }).join('')
        });
        html += UI.field({ label: '顺手记一下汇合度（可选）', name: 'confluence', type: 'number', min: 0, max: 100, inputmode: 'numeric', placeholder: '不填也可以' });
      } else if (type === 'passage') {
        html += '<div class="form-grid">' +
          UI.field({ label: '传代比例', name: 'ratio', type: 'select', options: [2, 3, 4, 5, 6, 8, 10].map(function (n) { return '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>1 : ' + n + '</option>'; }).join('') }) +
          UI.field({ label: '新瓶数', name: 'vessels', type: 'number', min: 1, max: 8, value: 1 }) +
          '</div>';
        html += UI.field({ label: '新器皿', name: 'vesselId', type: 'select', options: optionsForVessels(c ? c.vesselId : 'flask-t25') });
        html += UI.field({ label: '新孔位（多孔板可选）', name: 'wells', placeholder: '如 A1,B1（逗号分隔）', optional: true });
        html += UI.switchRow({ label: '原瓶继续培养', name: 'keepParent', hint: '默认结束原瓶；打开则原瓶保留', checked: false });
      } else if (type === 'count') {
        html += '<div class="form-grid">' +
          UI.field({ label: '细胞总数', name: 'cellCount', type: 'number', inputmode: 'decimal', placeholder: '如 4650000' }) +
          UI.field({ label: '活率（%）', name: 'viability', type: 'number', min: 0, max: 100, value: c && c.viability != null ? c.viability : 95 }) +
          '</div>';
        html += '<div class="form-grid">' +
          UI.field({ label: '密度（可选）', name: 'density', type: 'number', inputmode: 'decimal', placeholder: '留空就不填' }) +
          UI.field({ label: '密度单位', name: 'perMl', type: 'select', options: '<option value="1">cells / mL</option><option value="">cells / cm²</option>' }) +
          '</div>';
        html += UI.field({ label: '方法', name: 'method', type: 'select', options: '<option>血球计数板</option><option>自动计数仪</option><option>估算</option>' });
      } else if (type === 'thaw') {
        html += '<div class="form-grid">' +
          UI.field({ label: '细胞系', name: 'lineId', type: 'select', options: optionsForLines(opts.lineId || 'hela') }) +
          UI.field({ label: '复苏后代次', name: 'passage', type: 'number', min: 1, value: 1 }) +
          '</div>';
        html += UI.field({ label: '接种器皿', name: 'vesselId', type: 'select', options: optionsForVessels(S.state.settings.defaultVessel) });
        var vials = Data.availableVials();
        html += UI.field({
          label: '从哪一管复苏（可选）', name: 'vialId', type: 'select',
          options: '<option value="">不指定 / 外部来源</option>' + vials.map(function (v) {
            var ln = Data.line(v.lineId) || {};
            return '<option value="' + v.id + '">' + U.esc((ln.name || v.lineId) + ' · P' + v.passage + ' · ' + (v.location || '未记位置') + ' · ' + v.count + ' 管') + '</option>';
          }).join('')
        });
        html += '<p class="form-note">选定冻存管后，库存会自动减 1 管。</p>';
      } else if (type === 'freeze') {
        html += '<div class="form-grid">' +
          UI.field({ label: '冻存管数', name: 'vials', type: 'number', min: 1, max: 40, value: 2 }) +
          UI.field({ label: '每管细胞数', name: 'cellsPerVial', type: 'number', inputmode: 'decimal', value: 2000000 }) +
          '</div>';
        html += UI.field({ label: '冻存位置', name: 'location', placeholder: '如 LN2-A / R1 / B2' });
        html += UI.field({ label: '冻存液', name: 'cryo', type: 'select', options: '<option>90% FBS + 10% DMSO</option><option>商品化冻存液</option><option>含 10% DMSO 完全培养基</option>' });
        html += UI.switchRow({ label: '冻存后结束这个培养物', name: 'endCulture', checked: true });
      } else if (type === 'treat') {
        html += UI.field({ label: '处理名称', name: 'name', placeholder: '如 顺铂 / LPS / 胰岛素' });
        html += '<div class="form-grid">' +
          UI.field({ label: '浓度', name: 'concentration', placeholder: '如 5 μM' }) +
          UI.field({ label: '作用时间', name: 'duration', placeholder: '如 24 h / 持续' }) +
          '</div>';
      } else if (type === 'transfect') {
        html += UI.field({ label: '转染物', name: 'name', placeholder: '如 si-EGFR / pEGFP-N1' });
        html += '<div class="form-grid">' +
          UI.field({ label: '用量', name: 'concentration', placeholder: '如 50 nM / 1 μg' }) +
          UI.field({ label: '试剂', name: 'method', placeholder: '如 Lipofectamine 3000' }) +
          '</div>';
      } else if (type === 'myco') {
        html += UI.field({ label: '检测结果', name: 'result', type: 'select', options: '<option>阴性</option><option>阳性</option><option>待定</option>' });
        html += UI.field({ label: '方法', name: 'method', type: 'select', options: '<option>PCR 试剂盒</option><option>显色法</option><option>荧光染色</option><option>其它</option>' });
      } else if (type === 'stain') {
        html += UI.field({ label: '方法', name: 'method', type: 'select', options: '<option>免疫荧光 IF</option><option>免疫组化 IHC</option><option>吉姆萨染色</option><option>结晶紫</option><option>其它</option>' });
        html += UI.field({ label: '抗体 / 染料（可选）', name: 'antibody', placeholder: '如 anti-Ki67' });
      } else if (type === 'harvest') {
        html += '<div class="form-grid">' +
          UI.field({ label: '样品类型', name: 'sample', type: 'select', options: '<option>细胞沉淀</option><option>上清</option><option>RNA</option><option>蛋白</option><option>其它</option>' }) +
          UI.field({ label: '管数 / 份数', name: 'amount', type: 'number', min: 1, value: 1 }) +
          '</div>';
      } else if (type === 'discard') {
        html += UI.field({ label: '原因', name: 'reason', type: 'select', options: '<option>实验结束</option><option>污染</option><option>老化 / 状态差</option><option>重复</option><option>其它</option>' });
      }
      return html;
    }

    var body =
      '<div class="form-section"><div class="form-label">做了什么</div><input type="hidden" name="type" id="op-type" value="' + type + '">' + opGrid() + '</div>' +
      '<div id="culture-wrap">' + cultureSection() + '</div>' +
      '<div id="dyn-wrap">' + dynFields() + '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '时间', name: 'at', type: 'datetime-local', value: toInput(at) }) +
      UI.field({ label: '项目', name: 'projectId', type: 'select', options: optionsForProjects(c ? c.projectId : '') }) +
      '</div>' +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 3, placeholder: '今天这一步有什么想记下来的？' });

    var sheet = F.formSheet({
      title: opts.title || (c ? '给 ' + c.label + ' 记一笔' : '记一笔'),
      sub: opts.sub || U.fmtDate(at) + ' · ' + U.weekday(at),
      body: body,
      submitLabel: '保存记录',
      full: true,
      tall: true,
      mount: function (form) {
        function updateDyn() {
          U.$('#dyn-wrap', form).innerHTML = dynFields();
          U.$('#culture-wrap', form).innerHTML = cultureSection();
          bindCulture();
          bindDyn();
        }
        function bindDyn() {
          var range = U.$('#conf-range', form);
          if (range) {
            range.addEventListener('input', function () {
              range.setAttribute('data-empty', '0');
              var out = U.$('#conf-out', form);
              if (out) out.textContent = range.value + '%';
            });
            U.$$('[data-range-for="conf-range"] button', form).forEach(function (b) {
              b.addEventListener('click', function () {
                var raw = b.getAttribute('data-v');
                if (raw === '' || raw == null) {
                  range.value = 0;
                  range.setAttribute('data-empty', '1');
                  var out = U.$('#conf-out', form);
                  if (out) out.textContent = '未测';
                } else {
                  range.value = raw;
                  range.setAttribute('data-empty', '0');
                  range.dispatchEvent(new Event('input'));
                }
                U.$$('[data-range-for="conf-range"] button', form).forEach(function (x) { x.classList.toggle('is-on', x === b); });
              });
            });
          }
        }
        function bindCulture() {
          var btn = U.$('#pick-culture', form);
          if (!btn) return;
          btn.addEventListener('click', function () {
            F.pickCulture({
              onPick: function (picked) {
                c = picked;
                U.$('#culture-id', form).value = picked.id;
                U.$('#culture-wrap', form).innerHTML = cultureSection();
                bindCulture();
                // 同步项目与培养基默认值
                var proj = form.querySelector('[name="projectId"]');
                if (proj && picked.projectId) proj.value = picked.projectId;
                var med = form.querySelector('[name="mediumId"]');
                if (med && picked.mediumId) med.value = picked.mediumId;
              }
            });
          });
        }
        bindDyn();
        bindCulture();
        U.on(form, 'click', function (e) {
          var op = e.target.closest('[data-op]');
          if (op) {
            type = op.getAttribute('data-op');
            U.$('#op-type', form).value = type;
            U.$$('.op-btn', form).forEach(function (x) { x.classList.toggle('is-on', x === op); });
            updateDyn();
          }
        });
      },
      onSubmit: function (form) {
        var v = F.data(form);
        var cid = v.cultureId || '';
        if (type !== 'thaw' && type !== 'note' && !cid) {
          U.toast('先选一个培养物，或者把类型改成「随手记」', { kind: 'bad' });
          return false;
        }
        var data = {};
        if (type === 'observe') {
          var confEl = form.querySelector('#conf-range');
          data.confluence = (confEl && confEl.getAttribute('data-empty') === '1') ? null : F.num(v.confluence);
          if (v.morphology) data.morphology = v.morphology;
        } else if (type === 'feed') {
          data.mediumId = v.mediumId;
          data.volumeMl = F.num(v.volumeMl);
          data.mediumBatch = v.mediumBatch || '';
          data.confluence = (v.confluence === '' || v.confluence == null) ? null : F.num(v.confluence);
        } else if (type === 'passage') {
          data.ratio = F.num(v.ratio, 3);
          data.vessels = F.num(v.vessels, 1);
          data.vesselId = v.vesselId;
          data.keepParent = v.keepParent === 'on';
          data.wells = String(v.wells || '').split(/[,，\s]+/).filter(Boolean);
        } else if (type === 'count') {
          data.cellCount = F.num(v.cellCount);
          data.viability = F.num(v.viability);
          data.density = F.num(v.density);
          data.perMl = v.perMl === '1';
          data.method = v.method;
        } else if (type === 'thaw') {
          data.lineId = v.lineId;
          data.vesselId = v.vesselId;
          data.passage = F.num(v.passage, 1);
          data.vialId = v.vialId || '';
          data.mediumId = (Data.line(v.lineId) || {}).mediumId || 'dmem-hg';
        } else if (type === 'freeze') {
          data.vials = F.num(v.vials, 1);
          data.cellsPerVial = F.num(v.cellsPerVial);
          data.location = v.location;
          data.cryo = v.cryo;
          data.endCulture = v.endCulture === 'on';
        } else if (type === 'treat' || type === 'transfect') {
          data.name = v.name;
          data.concentration = v.concentration;
          data.duration = v.duration;
          data.method = v.method;
        } else if (type === 'myco') {
          data.result = v.result;
          data.method = v.method;
        } else if (type === 'stain') {
          data.method = v.method;
          data.antibody = v.antibody;
        } else if (type === 'harvest') {
          data.sample = v.sample;
          data.amount = F.num(v.amount, 1);
        } else if (type === 'discard') {
          data.reason = v.reason;
        }
        if (!v.at) { U.toast('先选一个时间', { kind: 'warn' }); return false; }
        var entry = Data.addEntry({
          at: fromInput(v.at),
          type: type,
          cultureId: cid,
          lineId: type === 'thaw' ? v.lineId : (c ? c.lineId : ''),
          projectId: v.projectId || (c ? c.projectId : ''),
          note: v.note || '',
          data: data,
          fromReminder: fromReminder
        });
        if (fromReminder && fromReminder.indexOf('rem-') === 0) { /* custom handled elsewhere */ }
        if (entry && entry.data && entry.data.childIds && entry.data.childIds.length) {
          U.toast('已记录，新传了 ' + entry.data.childIds.length + ' 瓶', { kind: 'ok' });
        } else {
          U.toast('已记下', { kind: 'ok' });
        }
        U.haptic(12);
        if (window.NB.App) NB.App.render();
        if (entry && entry.cultureId && opts.goCulture) setTimeout(function () { location.hash = '#/culture/' + entry.cultureId; }, 60);
      }
    });
    return sheet;
  };

  /* ── 新建 / 编辑培养物 ── */
  F.openCulture = function (opts) {
    opts = opts || {};
    var c = opts.culture || (opts.id ? Data.culture(opts.id) : null);
    var isNew = !c;
    var line = c ? Data.line(c.lineId) : Data.line(opts.lineId || 'hela');
    var vessel = Data.vessel(c ? c.vesselId : (opts.vesselId || S.state.settings.defaultVessel));

    var body =
      '<div class="form-section"><div class="form-label">细胞系</div>' +
      '<input type="hidden" name="lineId" value="' + (line ? line.id : 'hela') + '">' +
      '<button type="button" class="picker-trigger" id="pick-line">' +
      '<span class="picker-face" id="line-face">' + UI.face(line, 38, 4) + '</span>' +
      '<span class="picker-main"><b id="line-name">' + U.esc(line ? line.name : '选择细胞系') + '</b><small id="line-sub">' + U.esc(line ? (line.tissue || '') + ' · ' + (line.growthMode === 'suspension' ? '悬浮' : '贴壁') : '点这里选择') + '</small></span>' +
      UI.icon('chevron-down', 18) + '</button></div>' +
      '<div class="form-grid">' +
      UI.field({ label: '培养物名称', name: 'label', value: isNew ? Data.nextLabel(line.id, vessel.id, []) : c.label }) +
      UI.field({ label: '项目', name: 'projectId', type: 'select', options: optionsForProjects(c ? c.projectId : '') }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '器皿', name: 'vesselId', type: 'select', options: optionsForVessels(vessel.id) }) +
      UI.field({ label: '孔位（可选）', name: 'wells', value: c && c.wells ? c.wells.join(',') : '', placeholder: '如 A1,B1' }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '代次 P', name: 'passage', type: 'number', min: 0, value: c ? c.passage : 1 }) +
      UI.field({ label: '接种日期', name: 'seededAt', type: 'date', value: c ? U.dateKey(c.seededAt) : U.dateKey() }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '培养基', name: 'mediumId', type: 'select', options: optionsForMedia(c ? c.mediumId : line.mediumId) }) +
      UI.field({ label: '体积（mL）', name: 'volumeMl', type: 'number', step: '0.1', value: c ? c.volumeMl : (vessel.wellCount > 1 ? vessel.volumePerWellMl : vessel.volumeMl) }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '位置（可选）', name: 'location', value: c ? c.location : '', placeholder: '如 培养箱 1 · 第 2 层' }) +
      UI.field({ label: '汇合度（可选）', name: 'confluence', type: 'number', min: 0, max: 100, value: c && c.confluence != null ? c.confluence : '' }) +
      '</div>' +
      '<div class="form-section"><div class="form-label">溯源与质控</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '来源 / 馈赠（可选）', name: 'source', value: c ? c.source : '', placeholder: '如 ATCC / 隔壁实验室王师姐' }) +
      UI.field({ label: '血清批号（可选）', name: 'serumLot', value: c ? c.serumLot : '', placeholder: '如 1234567' }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '上次支原体日期（可选）', name: 'mycoDate', type: 'date', value: c && c.mycoDate ? U.dateKey(c.mycoDate) : '' }) +
      UI.field({ label: '支原体结果（可选）', name: 'mycoResult', type: 'select', options: '<option value="">未检测</option><option' + (c && c.mycoResult === '阴性' ? ' selected' : '') + '>阴性</option><option' + (c && c.mycoResult === '阳性' ? ' selected' : '') + '>阳性</option><option' + (c && c.mycoResult === '待定' ? ' selected' : '') + '>待定</option>' }) +
      '</div>' +
      UI.field({ label: '原始数据链接（可选）', name: 'dataPath', value: c ? c.dataPath : '', placeholder: '如 NAS / 服务器路径、ELN 链接' }) +
      UI.field({ label: '偏差与处理（可选）', name: 'deviation', type: 'textarea', rows: 2, value: c ? c.deviation : '', placeholder: '如 3/12 发现轻微污染，PBS 洗 3 次后恢复' }) +
      '</div>' +
      '<div class="form-section"><div class="form-label">提醒节奏</div>' +
      '<div class="form-grid form-grid--3">' +
      UI.field({ label: '换液（天）', name: 'feedDays', type: 'number', min: 1, max: 30, value: c ? c.schedule.feedDays : Data.defaultSchedule(line).feedDays }) +
      UI.field({ label: '观察（天）', name: 'observeDays', type: 'number', min: 0, max: 30, value: c ? c.schedule.observeDays : 1, hint: '0 = 不提醒' }) +
      UI.field({ label: '传代检查（天）', name: 'passageCheckDays', type: 'number', min: 1, max: 30, value: c ? c.schedule.passageCheckDays : Data.defaultSchedule(line).passageCheckDays }) +
      '</div><p class="form-note">只是提醒节奏，不会替你预测细胞状态。</p></div>' +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 3, value: c ? c.note : '', placeholder: '特殊培养条件、实验安排、注意事项…' });

    F.formSheet({
      title: isNew ? '新建培养物' : '编辑培养物',
      sub: isNew ? '把正在养的这瓶记下来' : c.label,
      body: body,
      submitLabel: isNew ? '开始记录' : '保存',
      full: true,
      tall: true,
      deleteLabel: isNew ? '' : '删除',
      onDelete: function (sheet) {
        UI.confirm({ title: '删除培养物？', text: '它的记录会保留，但不再出现在培养列表里。', ok: '删除', danger: true }).then(function (yes) {
          if (!yes) return;
          S.state.cultures = S.state.cultures.filter(function (x) { return x.id !== c.id; });
          S.save();
          sheet.close();
          U.toast('已删除');
          location.hash = '#/cultures';
          if (NB.App) NB.App.render();
        });
      },
      mount: function (form) {
        U.$('#pick-line', form).addEventListener('click', function () {
          F.pickLine({
            onPick: function (l) {
              form.querySelector('[name="lineId"]').value = l.id;
              U.$('#line-name', form).textContent = l.name;
              U.$('#line-sub', form).textContent = (l.tissue || '') + ' · ' + (l.growthMode === 'suspension' ? '悬浮' : '贴壁');
              U.$('#line-face', form).innerHTML = UI.face(l, 38, 4);
              var med = form.querySelector('[name="mediumId"]');
              if (med && l.mediumId) med.value = l.mediumId;
              var fd = form.querySelector('[name="feedDays"]');
              if (fd) fd.value = Data.defaultSchedule(l).feedDays;
              var pd = form.querySelector('[name="passageCheckDays"]');
              if (pd) pd.value = Data.defaultSchedule(l).passageCheckDays;
              var label = form.querySelector('[name="label"]');
              if (label && isNew) label.value = Data.nextLabel(l.id, vessel.id, []);
            }
          });
        });
      },
      onSubmit: function (form) {
        var v = F.data(form);
        if (!v.lineId) { U.toast('请选择细胞系', { kind: 'bad' }); return false; }
        var wells = String(v.wells || '').split(/[,，\s]+/).filter(Boolean);
        var seededAt = U.keyToMs(v.seededAt) || Date.now();
        if (isNew) {
          var rec = Data.newCulture({
            lineId: v.lineId,
            projectId: v.projectId,
            vesselId: v.vesselId,
            wells: wells,
            passage: F.num(v.passage, 1),
            seededAt: seededAt,
            mediumId: v.mediumId,
            volumeMl: F.num(v.volumeMl),
            confluence: v.confluence === '' ? null : F.num(v.confluence),
            label: v.label,
            location: v.location,
            note: v.note,
            source: v.source,
            serumLot: v.serumLot,
            mycoDate: U.keyToMs(v.mycoDate) || 0,
            mycoResult: v.mycoResult,
            dataPath: v.dataPath,
            deviation: v.deviation,
            schedule: {
              feedDays: F.num(v.feedDays, 3),
              observeDays: F.num(v.observeDays, 1),
              passageCheckDays: F.num(v.passageCheckDays, 5)
            }
          });
          S.state.cultures.push(rec);
          S.save();
          U.toast('培养物已建立', { kind: 'ok' });
          location.hash = '#/culture/' + rec.id;
        } else {
          c.label = v.label;
          c.projectId = v.projectId;
          c.vesselId = v.vesselId;
          c.wells = wells;
          c.passage = F.num(v.passage, c.passage);
          c.seededAt = seededAt;
          c.mediumId = v.mediumId;
          c.volumeMl = F.num(v.volumeMl, c.volumeMl);
          c.confluence = v.confluence === '' ? null : F.num(v.confluence);
          c.location = v.location;
          c.note = v.note;
          c.source = v.source;
          c.serumLot = v.serumLot;
          c.mycoDate = U.keyToMs(v.mycoDate) || 0;
          c.mycoResult = v.mycoResult;
          c.dataPath = v.dataPath;
          c.deviation = v.deviation;
          c.schedule.feedDays = F.num(v.feedDays, c.schedule.feedDays);
          c.schedule.observeDays = F.num(v.observeDays, c.schedule.observeDays);
          c.schedule.passageCheckDays = F.num(v.passageCheckDays, c.schedule.passageCheckDays);
          S.save();
          U.toast('已保存', { kind: 'ok' });
        }
        if (NB.App) NB.App.render();
      }
    });
  };

  /* ── 细胞系 ── */
  F.openLine = function (opts) {
    opts = opts || {};
    var l = opts.line || null;
    var isNew = !l;
    var defaultColor = U.hashPick(['#2F8F83', '#E0715B', '#7C6BB0', '#D99A2B', '#4A7FA5', '#C26A9E'], (l && l.id ? l.id.length : 3));
    var body = '<div class="form-grid">' +
      UI.field({ label: '名称', name: 'name', value: l ? l.name : '', placeholder: '如 HeLa / 原代星形胶质细胞' }) +
      UI.field({ label: '别名 / 备注名', name: 'alias', value: l ? l.alias : '', optional: true }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '种属', name: 'species', value: l ? l.species : '人', placeholder: '人 / 小鼠 / 大鼠' }) +
      UI.field({ label: '组织来源', name: 'tissue', value: l ? l.tissue : '', placeholder: '如 宫颈腺癌' }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '形态', name: 'morphology', type: 'select', options: [
        ['epithelial', '上皮样'], ['fibroblast', '成纤维样'], ['lymphoblast', '淋巴母细胞样'],
        ['monocyte', '单核 / 巨噬样'], ['neuron', '神经元样'], ['colony', '克隆团'], ['spindle', '纺锤形']
      ].map(function (x) { return '<option value="' + x[0] + '"' + (l && l.morphology === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') }) +
      UI.field({ label: '生长方式', name: 'growthMode', type: 'select', options: '<option value="adherent"' + (l && l.growthMode === 'adherent' ? ' selected' : '') + '>贴壁</option><option value="suspension"' + (l && l.growthMode === 'suspension' ? ' selected' : '') + '>悬浮</option>' }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '倍增时间（h）', name: 'doublingTimeH', type: 'number', value: l ? l.doublingTimeH : 24 }) +
      UI.field({ label: '每周换液次数', name: 'mediumChangePerWeek', type: 'number', min: 0, max: 14, value: l ? l.mediumChangePerWeek : 3 }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '培养基', name: 'mediumId', type: 'select', options: optionsForMedia(l ? l.mediumId : 'dmem-hg') }) +
      UI.field({ label: '血清（%）', name: 'serumPct', type: 'number', value: l ? l.serumPct : 10 }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '建议传代比例下限', name: 'splitMin', type: 'number', value: l ? l.splitMin : 2 }) +
      UI.field({ label: '建议传代比例上限', name: 'splitMax', type: 'number', value: l ? l.splitMax : 5 }) +
      '</div>' +
      UI.field({ label: '颜色', name: 'color', value: l ? l.color : defaultColor, type: 'color' }) +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 3, value: l ? l.note : '', placeholder: '特殊要求、来源、注意事项…' });

    F.formSheet({
      title: isNew ? '添加细胞系' : '编辑细胞系',
      sub: isNew ? '内建 39 个常用细胞系，也可以自己加' : l.name,
      body: body,
      submitLabel: '保存',
      tall: true,
      deleteLabel: isNew ? '' : '删除',
      onDelete: function (sheet) {
        UI.confirm({ title: '删除这个自定义细胞系？', text: '已经使用它的培养物不会受影响。', ok: '删除', danger: true }).then(function (yes) {
          if (!yes) return;
          S.state.lines = S.state.lines.filter(function (x) { return x.id !== l.id; });
          S.save();
          sheet.close();
          U.toast('已删除');
          if (NB.App) NB.App.render();
        });
      },
      onSubmit: function (form) {
        var v = F.data(form);
        if (!v.name.trim()) { U.toast('名称不能为空', { kind: 'bad' }); return false; }
        var rec = {
          id: l ? l.id : U.uid('line'),
          name: v.name.trim(),
          alias: v.alias,
          species: v.species,
          tissue: v.tissue,
          morphology: v.morphology,
          growthMode: v.growthMode,
          doublingTimeH: F.num(v.doublingTimeH, 24),
          mediumId: v.mediumId,
          serumPct: F.num(v.serumPct, 10),
          serumType: 'FBS',
          mediumChangePerWeek: F.num(v.mediumChangePerWeek, 3),
          splitMin: F.num(v.splitMin, 2),
          splitMax: F.num(v.splitMax, 5),
          color: v.color || defaultColor,
          accent: U.lighten(v.color || defaultColor, 0.42),
          accessory: 'none',
          note: v.note,
          custom: true
        };
        if (l) {
          var idx = S.state.lines.map(function (x) { return x.id; }).indexOf(l.id);
          if (idx >= 0) S.state.lines[idx] = rec;
          else S.state.lines.push(rec);
        } else {
          S.state.lines.push(rec);
        }
        S.save();
        U.toast('细胞系已保存', { kind: 'ok' });
        if (NB.App) NB.App.render();
      }
    });
  };

  F.viewLine = function (line) {
    if (!line) return;
    var builtin = line.builtin;
    var rows = [
      ['种属 / 组织', (line.species || '—') + ' · ' + (line.tissue || '—')],
      ['形态', U.morphText(line.morphology)],
      ['生长方式', line.growthMode === 'suspension' ? '悬浮' : '贴壁'],
      ['倍增时间', (line.doublingTimeH || '—') + ' h'],
      ['培养基', Data.mediumName(line.mediumId) + ' · ' + U.serumText(line.serumPct, line.serumType)],
      ['换液频率', '每周 ' + (line.mediumChangePerWeek || '—') + ' 次'],
      ['建议传代', '1:' + (line.splitMin || 2) + ' – 1:' + (line.splitMax || 10)]
    ];
    var body = '<div class="line-hero" style="--c:' + (line.color || '#2F8F83') + '">' +
      '<div class="line-hero-face">' + UI.face(line, 84, 9) + '</div>' +
      '<div><h2>' + U.esc(line.name) + '</h2><p>' + U.esc(line.alias || '') + '</p>' +
      (line.quirk ? '<p class="line-quirk">' + U.esc(line.quirk) + '</p>' : '') + '</div></div>' +
      '<dl class="info-grid">' + rows.map(function (r) {
        return '<div><dt>' + U.esc(r[0]) + '</dt><dd>' + U.esc(r[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      (line.note ? '<div class="card card--flat"><p class="muted">' + U.esc(line.note) + '</p></div>' : '') +
      '<div class="sheet-actions">' +
      (builtin ? '<button class="btn btn--ghost" data-copy-line>基于此新建自定义细胞系</button>' : '<button class="btn btn--ghost" data-edit-line>编辑</button>') +
      '<button class="btn btn--primary" data-use-line>用它建培养物</button></div>';
    var s = UI.sheet({ title: '细胞系', body: body, tall: true });
    U.on(s.root, 'click', function (e) {
      if (e.target.closest('[data-use-line]')) {
        s.close();
        setTimeout(function () { F.openCulture({ lineId: line.id }); }, 180);
      }
      if (e.target.closest('[data-edit-line]')) {
        s.close();
        setTimeout(function () { F.openLine({ line: line }); }, 180);
      }
      if (e.target.closest('[data-copy-line]')) {
        s.close();
        setTimeout(function () {
          F.openLine({ line: { name: line.name + '（自定义）', alias: line.alias, species: line.species, tissue: line.tissue, morphology: line.morphology, growthMode: line.growthMode, doublingTimeH: line.doublingTimeH, mediumId: line.mediumId, serumPct: line.serumPct, mediumChangePerWeek: line.mediumChangePerWeek, splitMin: line.splitMin, splitMax: line.splitMax, color: line.color, accent: line.accent, note: line.note } });
        }, 180);
      }
    });
  };

  /* ── 项目 ── */
  F.openProject = function (opts) {
    opts = opts || {};
    var p = opts.project || null;
    var body = UI.field({ label: '课题 / 项目名称', name: 'name', value: p ? p.name : '', placeholder: '如 肺癌耐药 / 神经分化' }) +
      UI.field({ label: '颜色', name: 'color', type: 'color', value: p ? p.color : '#2F8F83' }) +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 2, value: p ? p.note : '', placeholder: '这个课题在做什么…' });
    F.formSheet({
      title: p ? '编辑项目' : '新建项目',
      body: body,
      submitLabel: '保存',
      deleteLabel: p ? '删除' : '',
      onDelete: function (sheet) {
        UI.confirm({ title: '删除项目？', text: '培养物不会删除，只会变成未分项目。', ok: '删除', danger: true }).then(function (yes) {
          if (!yes) return;
          S.state.projects = S.state.projects.filter(function (x) { return x.id !== p.id; });
          S.state.cultures.forEach(function (c) { if (c.projectId === p.id) c.projectId = ''; });
          S.save();
          sheet.close();
          if (NB.App) NB.App.render();
        });
      },
      onSubmit: function (form) {
        var v = F.data(form);
        if (!v.name.trim()) { U.toast('名称不能为空', { kind: 'bad' }); return false; }
        if (p) {
          p.name = v.name.trim(); p.color = v.color; p.note = v.note;
        } else {
          S.state.projects.push({ id: U.uid('prj'), name: v.name.trim(), color: v.color, note: v.note, archived: false });
        }
        S.save();
        if (NB.App) NB.App.render();
      }
    });
  };

  /* ── 提醒 ── */
  F.openReminder = function (opts) {
    opts = opts || {};
    var r = opts.reminder || null;
    var linked = opts.cultureId ? Data.culture(opts.cultureId) : (r && r.cultureId ? Data.culture(r.cultureId) : null);
    var due = r ? r.dueAt : U.startOfDay(Date.now()) + 9 * U.HOUR;
    var body = UI.field({ label: '提醒什么', name: 'title', value: r ? r.title : '', placeholder: '如 订 DMEM / 周五拍共聚焦' }) +
      '<div class="form-grid">' +
      UI.field({ label: '日期', name: 'date', type: 'date', value: U.dateKey(due) }) +
      UI.field({ label: '时间', name: 'time', type: 'time', value: U.fmtClock(due) }) +
      '</div>' +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 2, value: r ? r.note : '' }) +
      (linked ? '<p class="form-note">关联培养物：' + U.esc(linked.label || '培养物') + '。提醒会出现在它的时间线里。</p>' +
        '<input type="hidden" name="cultureId" value="' + U.esc(linked.id) + '">' : '');
    F.formSheet({
      title: r ? '编辑提醒' : '新建提醒',
      body: body,
      submitLabel: '保存',
      deleteLabel: r ? '删除' : '',
      onDelete: function (sheet) {
        Data.deleteReminder(r.id);
        sheet.close();
        if (NB.App) NB.App.render();
      },
      onSubmit: function (form) {
        var v = F.data(form);
        if (!v.title.trim()) { U.toast('写点什么吧', { kind: 'bad' }); return false; }
        var at = (U.keyToMs(v.date) || U.startOfDay(Date.now())) + (function () {
          var p = String(v.time || '09:00').split(':');
          return (Number(p[0]) || 0) * U.HOUR + (Number(p[1]) || 0) * 60000;
        })();
        if (r) {
          r.title = v.title.trim(); r.note = v.note; r.dueAt = at;
          if (v.cultureId) r.cultureId = v.cultureId;
          S.save();
        } else {
          Data.addReminder({ title: v.title.trim(), note: v.note, dueAt: at, cultureId: v.cultureId || '' });
        }
        if (NB.App) NB.App.render();
      }
    });
  };

  /* ── 冻存管 ── */
  F.openVial = function (opts) {
    opts = opts || {};
    var v = opts.vial || null;
    var body = '<div class="form-grid">' +
      UI.field({ label: '细胞系', name: 'lineId', type: 'select', options: optionsForLines(v ? v.lineId : 'hela') }) +
      UI.field({ label: '代次 P', name: 'passage', type: 'number', min: 0, value: v ? v.passage : 1 }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '管数', name: 'count', type: 'number', min: 1, value: v ? v.count : 1 }) +
      UI.field({ label: '每管细胞数', name: 'cellsPerVial', type: 'number', value: v ? v.cellsPerVial : 2000000 }) +
      '</div>' +
      UI.field({ label: '位置', name: 'location', value: v ? v.location : '', placeholder: '如 LN2-A / R1 / B2' }) +
      UI.field({ label: '冻存日期', name: 'frozenAt', type: 'date', value: v ? U.dateKey(v.frozenAt) : U.dateKey() }) +
      UI.field({ label: '备注', name: 'note', type: 'textarea', rows: 2, value: v ? v.note : '' });
    F.formSheet({
      title: v ? '编辑冻存管' : '登记冻存管',
      body: body,
      submitLabel: '保存',
      deleteLabel: v ? '删除' : '',
      onDelete: function (sheet) {
        S.state.vials = S.state.vials.filter(function (x) { return x.id !== v.id; });
        S.save();
        sheet.close();
        if (NB.App) NB.App.render();
      },
      onSubmit: function (form) {
        var d = F.data(form);
        var rec = {
          id: v ? v.id : U.uid('vial'),
          lineId: d.lineId, passage: F.num(d.passage, 1), count: F.num(d.count, 1),
          cellsPerVial: F.num(d.cellsPerVial), location: d.location,
          frozenAt: U.keyToMs(d.frozenAt) || Date.now(), note: d.note,
          medium: '90% FBS + 10% DMSO'
        };
        if (v) Object.assign(v, rec); else S.state.vials.push(rec);
        S.save();
        if (NB.App) NB.App.render();
      }
    });
  };

  /* ── 培养基批次 ── */
  F.openMediaBatch = function (opts) {
    opts = opts || {};
    var m = opts.batch || null;
    var body = '<div class="form-grid">' +
      UI.field({ label: '培养基', name: 'mediumId', type: 'select', options: optionsForMedia(m ? m.mediumId : 'dmem-hg') }) +
      UI.field({ label: '批号', name: 'lot', value: m ? m.lot : '' }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '配制日期', name: 'preparedAt', type: 'date', value: m ? U.dateKey(m.preparedAt) : U.dateKey() }) +
      UI.field({ label: '有效期至', name: 'expiresAt', type: 'date', value: m ? U.dateKey(m.expiresAt || Date.now() + 30 * U.DAY) : U.dateKey(Date.now() + 30 * U.DAY) }) +
      '</div>' +
      '<div class="form-grid">' +
      UI.field({ label: '体积（mL）', name: 'volumeMl', type: 'number', value: m ? m.volumeMl : 500 }) +
      UI.field({ label: '备注', name: 'note', value: m ? m.note : '', placeholder: '如 加 10% FBS + P/S' }) +
      '</div>';
    F.formSheet({
      title: m ? '编辑培养基批次' : '登记培养基批次',
      body: body,
      submitLabel: '保存',
      deleteLabel: m ? '删除' : '',
      onDelete: function (sheet) {
        S.state.mediaBatches = S.state.mediaBatches.filter(function (x) { return x.id !== m.id; });
        S.save(); sheet.close();
        if (NB.App) NB.App.render();
      },
      onSubmit: function (form) {
        var d = F.data(form);
        var rec = {
          id: m ? m.id : U.uid('mb'), mediumId: d.mediumId, lot: d.lot,
          preparedAt: U.keyToMs(d.preparedAt) || Date.now(),
          expiresAt: U.keyToMs(d.expiresAt) || (Date.now() + 30 * U.DAY),
          volumeMl: F.num(d.volumeMl), note: d.note
        };
        if (m) Object.assign(m, rec); else S.state.mediaBatches.push(rec);
        S.save();
        if (NB.App) NB.App.render();
      }
    });
  };

  /* ── 方案 ── */
  F.openProtocol = function (protocol) {
    if (!protocol) return;
    var body = '<p class="muted">' + U.esc(protocol.summary || '') + '</p><ol class="steps">' +
      protocol.steps.map(function (s) { return '<li><span>' + U.esc(s.text) + '</span></li>'; }).join('') + '</ol>' +
      '<p class="form-note">照着做的时候可以逐条点掉；这里不会记录到你的手账里。</p>';
    var s = UI.sheet({ title: protocol.name, sub: protocol.category, body: body, tall: true });
    U.on(s.root, 'click', 'li', function (e, li) { li.classList.toggle('is-done'); });
  };

  F.openCustomProtocol = function () {
    var body = UI.field({ label: '名称', name: 'name', placeholder: '如 我的类器官传代' }) +
      UI.field({ label: '分类', name: 'category', placeholder: '如 传代 / 类器官' }) +
      UI.field({ label: '一句话说明', name: 'summary', placeholder: '可选' }) +
      UI.field({ label: '步骤（每行一步）', name: 'steps', type: 'textarea', rows: 8, placeholder: '第一步…\n第二步…' });
    F.formSheet({
      title: '添加自己的方案',
      body: body,
      submitLabel: '保存',
      onSubmit: function (form) {
        var v = F.data(form);
        if (!v.name.trim() || !v.steps.trim()) { U.toast('名称和步骤都要写', { kind: 'bad' }); return false; }
        S.state.protocols.push({
          id: U.uid('proto'), name: v.name.trim(), category: v.category || '自定义', summary: v.summary,
          steps: v.steps.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { text: x }; }),
          builtin: false
        });
        S.save();
        if (NB.App) NB.App.render();
      }
    });
  };

  NB.Forms = F;
})();
