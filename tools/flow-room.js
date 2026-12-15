(async function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var out = {};
  var tab = document.querySelector('.tab[href="#/room"]');
  if (tab) { tab.click(); await sleep(450); }
  out.hashAfterTab = location.hash;
  out.residents = document.querySelectorAll('.resident').length;
  out.scene = !!document.querySelector('.room-scene');
  var first = document.querySelector('.resident');
  if (first) { first.click(); await sleep(500); }
  out.hashAfterResident = location.hash;
  out.cultureTitle = document.title;
  out.hasCharts = !!document.querySelector('.chart-block');
  return out;
})()
