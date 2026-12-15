(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-fab]').click();
  await sleep(400);
  const rec = document.querySelector('.action-item[data-i="0"]');
  if (rec) rec.click();
  await sleep(500);
  const pick = document.querySelector('#pick-culture');
  if (pick) pick.click();
  await sleep(600);
  return { picker: !!document.querySelector('.picker-row'), search: !!document.querySelector('#pick-q') };
})()
