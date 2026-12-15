(async function () {
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var c = NB.Data.createCulture({ lineId: 'hela', passage: 5, seededAt: Date.now() - 5 * 86400000, label: '谱系探针母瓶' });
  NB.Data.addEntry({ type: 'passage', cultureId: c.id, at: Date.now(), data: { vessels: 2, keepParent: true, ratio: 3, vesselId: 'flask-t25' } });
  location.hash = '#/culture/' + c.id;
  NB.App.render();
  await wait(150);
  var body = document.body.innerText;
  return {
    hasLineage: /传代关系/.test(body),
    hasChild: /P6/.test(body),
    parentText: /由上一瓶传代/.test(body),
    snippet: body.slice(body.indexOf('传代关系'), body.indexOf('传代关系') + 160)
  };
})();
