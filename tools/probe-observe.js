(async function () {
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  NB.Forms.openRecord({ type: 'observe', cultureId: 'demo-hela' });
  await wait(180);
  var s = document.querySelector('.sheet-backdrop');
  var range = s && s.querySelector('#conf-range');
  var out = s && s.querySelector('#conf-out');
  return {
    sheet: !!s,
    range: range ? { value: range.value, step: range.step, empty: range.getAttribute('data-empty') } : null,
    out: out ? out.textContent : null,
    toast: document.querySelector('.toast') ? document.querySelector('.toast').textContent : ''
  };
})();
