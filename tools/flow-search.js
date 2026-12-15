(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-search]').click();
  await sleep(500);
  const q = document.querySelector('#global-search');
  if (q) { q.value = 'HeLa'; q.dispatchEvent(new Event('input', { bubbles: true })); }
  await sleep(700);
  return { rows: document.querySelectorAll('.search-row').length, title: (document.querySelector('.sheet-head h2') || {}).textContent };
})()
