(async function () {
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  NB.Forms.openCulture({});
  await wait(180);
  var s = document.querySelector('.sheet-backdrop');
  var bad = [];
  if (s) {
    var range = s.querySelector('input[type=range]');
    var out = s.querySelector('#conf-out');
    if (range) bad.push({ range: range.value, step: range.step, empty: range.getAttribute('data-empty') });
    if (out) bad.push({ out: out.textContent });
  }
  return { sheet: !!s, height: s ? s.offsetHeight : 0, values: bad, body: s ? s.innerText.slice(0, 220) : '' };
})();
