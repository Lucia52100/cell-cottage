/* 细胞小屋 · 手账版 — 小屋页
 * 房间里的角色与陈设全部来自真实培养物和记录；没有记录就直说。
 */
(function () {
  'use strict';

  window.NB = window.NB || {};
  var U = NB.U, UI = NB.UI, Data = NB.Data, Room = NB.Room, Viz = NB.Viz;
  var Views = NB.Views = NB.Views || {};

  function moodOf(key) {
    return ({ happy: 'happy', hungry: 'hungry', crowded: 'stressed', sleepy: 'sleepy', sick: 'sick', unknown: 'stressed', away: 'frozen' })[key] || 'happy';
  }

  function jar(c, st, i) {
    var line = Data.line(c.lineId);
    return '<button class="room-jar" data-go="#/culture/' + U.esc(c.id) + '" aria-label="' + U.esc((line ? line.name : '培养物') + ' · ' + st.label) + '" title="' + U.esc((line ? line.name : '培养物') + ' · ' + st.label) + '">' +
      '<span class="jar-lid"></span><span class="jar-body">' + UI.face(line, 34, c.id.length + i, moodOf(st.key)) + '</span>' +
      '<i class="jar-dot jar-dot--' + U.esc(st.tone || 'soft') + '"></i></button>';
  }

  Views.room = function () {
    var now = Date.now();
    var sm = Room.summary(now);
    var care = sm.care;
    var active = sm.cultures;
    var hero = active.filter(function (x) { return x.state.key !== 'away'; })[0] || active[0];
    var heroLine = hero ? hero.line : null;
    var heroState = hero ? hero.state : { key: 'unknown', label: '还没住客', reason: '先建一个培养物，小屋才会亮起来', tone: 'soft' };
    var headline = !active.length ? '屋子还空着' : (care.due ? '有 ' + care.due + ' 件事要处理' : '今天没有到期的事');
    var sub = !active.length ? '先建一个培养物，小屋才会亮起来。' : (care.due ? '按顺序来就好，不用一次做完。' : (care.today ? '今天已经记了 ' + care.today + ' 笔。' : '今天还没有记录，先从一次观察开始。'));

    var jars = active.slice(0, 6).map(function (x, i) { return jar(x.culture, x.state, i); }).join('');
    if (active.length > 6) jars += '<span class="room-jar room-jar--more">+' + (active.length - 6) + '</span>';

    var residents = active.length ? active.map(function (x) {
      var line = x.line;
      return '<button class="resident" data-go="#/culture/' + U.esc(x.culture.id) + '">' +
        '<span class="resident-face">' + UI.face(line, 44, x.culture.id.length, moodOf(x.state.key)) + '</span>' +
        '<span class="resident-main"><b>' + U.esc(line ? line.name : '培养物') + '</b>' +
        '<small>P' + x.culture.passage + ' · ' + U.esc(Data.vesselName(x.culture.vesselId)) + ' · ' + U.esc(x.state.label) + '</small></span>' +
        '<i class="state-dot state-dot--' + U.esc(x.state.tone || 'soft') + '"></i></button>';
    }).join('') : '';

    var badges = Room.badges(now).map(function (b) {
      return '<div class="badge' + (b.earned ? ' is-earned' : '') + '">' +
        '<span class="badge-ico">' + UI.icon(b.icon, 20) + '</span>' +
        '<b>' + U.esc(b.name) + '</b><small>' + U.esc(b.earned ? '已获得' : b.text) + '</small></div>';
    }).join('');

    var heat = Room.heatmap(28, now);
    var heatCount = heat.reduce(function (s, x) { return s + x.count; }, 0);
    var ring = care.today;

    return '<section class="page page--room">' +
      '<div class="room-head"><div><div class="eyebrow">你的小屋</div>' +
      '<h2 class="page-title">' + U.esc(headline) + '</h2><p class="page-sub">' + U.esc(sub) + '</p></div>' +
      '<button class="icon-btn" data-go="#/stats" aria-label="看回顾">' + UI.icon('chart', 20) + '</button></div>' +

      '<div class="room-scene">' +
        '<div class="room-sun"></div>' +
        '<div class="room-window"><i></i><i></i><span></span></div>' +
        '<div class="room-shelf">' + jars + '</div>' +
        '<div class="room-plant"><i class="leaf leaf--a"></i><i class="leaf leaf--b"></i><i class="pot"></i></div>' +
        '<div class="room-rug"></div>' +
        '<div class="room-char">' + UI.face(heroLine, 116, hero ? hero.culture.id.length : 7, moodOf(heroState.key)) +
          '<span class="room-shadow"></span></div>' +
        '<div class="room-bubble"><b>' + U.esc(heroState.label) + '</b><span>' + U.esc(heroState.reason || '') + '</span></div>' +
        '<div class="room-plate">' + U.esc(hero ? (hero.culture.label || (hero.line ? hero.line.name : '培养物')) : '空屋子') + '</div>' +
      '</div>' +

      '<div class="care-strip">' +
        '<div class="care-ring" style="--v:' + (ring ? 100 : 0) + '" title="今天记了几笔，不是细胞状态"><b>' + ring + '</b><small>今天记录</small></div>' +
        '<div class="care-copy"><b>Lv.' + care.level + ' · ' + U.esc(care.name) + '</b>' +
          '<span>' + (care.next == null ? '已经满级，继续按自己的节奏记就好' : '再 ' + care.toNext + ' 点经验到下一级') + '</span>' +
          '<div class="care-bar"><i style="width:' + Math.round(care.progress * 100) + '%"></i></div></div>' +
        '<div class="care-mini"><b>' + care.streak + '</b><span>连续天</span></div>' +
      '</div>' +

      '<div class="room-quick">' +
        '<button class="quick" data-go="#/cultures">' + UI.icon('dish', 20) + '<span>看培养物</span></button>' +
        '<button class="quick" data-action="room-record">' + UI.icon('edit', 20) + '<span>记一笔</span></button>' +
        '<button class="quick" data-go="#/stats">' + UI.icon('chart', 20) + '<span>看趋势</span></button>' +
      '</div>' +

      '<div class="section"><div class="section-head"><h3>住客</h3><span>' + active.length + ' 个在养</span></div>' +
        (residents ? '<div class="resident-list">' + residents + '</div>' :
          '<div class="room-empty"><p>屋子还空着。建一个培养物，或者先载入一份示例手账看看。</p>' +
          '<button class="btn btn--primary btn--sm" data-go="#/cultures">去建培养物</button></div>') +
      '</div>' +

      '<div class="section"><div class="section-head"><h3>这 28 天</h3><span>' + heatCount + ' 条记录</span></div>' +
        '<div class="paper paper--tight">' + Viz.heatmap(heat) + '<div class="heat-caption">颜色越深，那天记得越多。空白不是失败，只是那天没写。</div></div>' +
      '</div>' +

      '<div class="section"><div class="section-head"><h3>成就</h3><span>' + Room.badges(now).filter(function (b) { return b.earned; }).length + ' / 7</span></div>' +
        '<div class="badge-row">' + badges + '</div>' +
      '</div>' +

      '<div class="room-note">小屋不预测细胞长成什么样。它只是把你说过的话、做过的操作，摆成一间看得见的屋子。</div>' +
    '</section>';
  };

  Views.roomMount = function (root) {
    U.on(root, 'click', '[data-action="room-record"]', function () {
      NB.Forms.openRecord({ at: Date.now() });
    });
  };

  NB.Views = Views;
})();
