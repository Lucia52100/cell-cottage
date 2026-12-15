(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  NB.Store.state.settings.onboarded = false;
  NB.App.onboard(false);
  await sleep(700);
  return { sheet: !!document.querySelector('#sheet-form'), title: (document.querySelector('.sheet-head h2') || {}).textContent };
})()
