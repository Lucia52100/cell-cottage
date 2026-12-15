(async function () {
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  NB.Forms.openCulture({});
  await wait(220);
  var s = document.querySelector('.sheet-backdrop');
  var sel = s && s.querySelector('select[name="projectId"]');
  var label = s && s.querySelector('input[name="label"]');
  window.__probe = {
    sheet: !!s,
    project: sel ? { value: sel.value, text: sel.options[sel.selectedIndex].textContent } : null,
    label: label ? label.value : null
  };
  return window.__probe;
})();
