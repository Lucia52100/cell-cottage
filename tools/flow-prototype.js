(async function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var out = {};
  out.key = NB.Store.KEY;
  out.startsAtToday = location.hash;
  out.entriesBefore = NB.Store.state.entries.length;

  var roomTab = document.querySelector('.tab[href="#/room"]');
  if (roomTab) roomTab.click();
  await sleep(420);
  out.afterRoomTab = location.hash;
  out.hasScene = !!document.querySelector('.room-scene');
  out.hasProtoBrand = !!document.querySelector('.proto-brand');

  var todayTab = document.querySelector('.tab[href="#/today"]');
  if (todayTab) todayTab.click();
  await sleep(420);
  out.afterTodayTab = location.hash;

  var fab = document.querySelector('[data-fab]');
  if (fab) fab.click();
  await sleep(320);
  out.actionMenuOpened = !!document.querySelector('.action-item');
  var firstAction = document.querySelector('.action-item[data-i="0"]');
  if (firstAction) firstAction.click();
  await sleep(380);
  out.sheetOpened = !!document.querySelector('#sheet-form');

  var trigger = document.querySelector('#pick-culture');
  if (trigger) trigger.click();
  await sleep(300);
  var picks = document.querySelectorAll('[data-pick]');
  out.cultureChoices = picks.length;
  if (picks.length) picks[0].click();
  await sleep(320);

  var note = document.querySelector('#sheet-form [name="note"]');
  if (note) {
    note.value = '原型交互验证：这条记录由自动流程写入';
    note.dispatchEvent(new Event('input', { bubbles: true }));
  }
  out.noteFilled = !!note;
  var submit = document.querySelector('.sheet [data-submit]');
  if (submit) submit.click();
  await sleep(520);

  out.entriesAfter = NB.Store.state.entries.length;
  out.saved = NB.Store.state.entries.some(function (e) {
    return (e.note || '').indexOf('原型交互验证') >= 0;
  });
  out.storedInBrowser = false;
  try { out.storedInBrowser = !!localStorage.getItem(NB.Store.KEY); } catch (e) {}
  out.sheetClosedAfterSave = !document.querySelector('#sheet-form');

  window.confirm = function () { return true; };
  var reset = document.querySelector('#proto-reset');
  if (reset) reset.click();
  await sleep(560);
  out.entriesAfterReset = NB.Store.state.entries.length;
  out.hashAfterReset = location.hash;

  return out;
})()
