(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const btn = document.querySelector('[data-fab]');
  if (btn) btn.click();
  await sleep(700);
  return { sheet: !!document.querySelector('#sheet-form'), title: (document.querySelector('.sheet-head h2') || {}).textContent };
})()
