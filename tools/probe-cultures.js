(function () {
  return NB.Store.state.cultures.filter(function (c) { return c.status === 'active'; }).map(function (c) {
    return { id: c.id, label: c.label, lineId: c.lineId, status: c.status };
  });
})();
