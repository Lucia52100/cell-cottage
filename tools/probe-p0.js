(async function () {
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  NB.App.render();
  NB.App.render();
  NB.App.render();
  await wait(60);
  var fab = document.querySelector('[data-fab]');
  fab.click();
  await wait(120);
  var sheets = document.querySelectorAll('.sheet-backdrop').length;
  var titles = Array.prototype.map.call(document.querySelectorAll('.sheet-title, .sheet h3, .sheet h2'), function (x) { return x.textContent.trim(); });
  NB.UI.closeAllSheets();
  await wait(260);
  var back = document.querySelector('[data-back]');
  if (back) back.click();
  await wait(80);
  return {
    sheetsAfterOneClick: sheets,
    sheetTitles: titles,
    hashAfterBack: location.hash,
    hasBack: !!back,
    handleBackType: typeof NB.handleBack()
  };
})();
