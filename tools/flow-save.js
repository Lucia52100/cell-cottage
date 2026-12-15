(async function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('[data-fab]').click();
  await sleep(350);
  document.querySelector('.action-item[data-i="0"]').click();
  await sleep(450);
  document.querySelector('#pick-culture').click();
  await sleep(500);
  document.querySelector('.picker-row').click();
  await sleep(500);
  const note = document.querySelector('#sheet-form [name="note"]');
  if (note) note.value = '自动化测试：换液后状态良好，继续观察。';
  const before = NB.Data.entries().length;
  const submit = [...document.querySelectorAll('.sheet [data-submit]')].pop();
  if (submit) submit.click();
  await sleep(700);
  return {
    before,
    after: NB.Data.entries().length,
    last: NB.Data.entries()[0] && NB.Data.entries()[0].note,
    toast: (document.querySelector('.toast') || {}).textContent
  };
})()
