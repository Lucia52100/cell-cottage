(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-fab]').click();
  await sleep(500);
  const rec = document.querySelector('.action-item[data-i="0"]');
  if (rec) rec.click();
  await sleep(500);
  const feed = [...document.querySelectorAll('[data-op]')].find(b => b.getAttribute('data-op') === 'feed');
  if (feed) feed.click();
  await sleep(500);
  return {
    sheet: !!document.querySelector('#sheet-form'),
    ops: document.querySelectorAll('[data-op]').length,
    title: (document.querySelector('.sheet-head h2') || {}).textContent
  };
})()
