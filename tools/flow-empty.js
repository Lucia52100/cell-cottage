(async function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  NB.Store.preview = true;
  NB.Store.state = NB.Store.blank();
  NB.App.render();
  document.querySelector('.tab[href="#/room"]').click();
  await sleep(450);
  return {
    hash: location.hash,
    scene: !!document.querySelector('.room-scene'),
    residents: document.querySelectorAll('.resident').length,
    text: (document.querySelector('.room-bubble') || {}).innerText || '',
    title: (document.querySelector('.page-title') || {}).innerText || '',
    hasEmpty: !!document.querySelector('.room-empty')
  };
})()
