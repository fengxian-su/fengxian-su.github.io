(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const tabs = document.querySelector('.field-switch');
  const text = document.querySelector('.field-explain');
  const captions = [text.textContent, tr('Faint bands trace the sound field in air.', '空气中的浅色条纹显示出声场的分布。')];
  const buttons = Array.from(tabs.querySelectorAll('button'));
  tabs.hidden = false;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const option of buttons) {
        option.setAttribute('aria-pressed', String(option === button));
        document.getElementById(option.getAttribute('aria-controls')).hidden = option !== button;
      }
      text.textContent = captions[buttons.indexOf(button)];
    });
  }
  document.querySelector('.watch').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const film = document.querySelector('.player video');
    if (film.paused) document.querySelector('.player .play').click();
  });
  if (location.protocol === 'file:') {
    for (const link of document.querySelectorAll('a[href^="../"]')) {
      if (link.pathname.endsWith('/')) link.pathname += 'index.html';
    }
  }
})();
