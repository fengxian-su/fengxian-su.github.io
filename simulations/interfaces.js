// This control reveals two actual endpoints. It never interpolates stress or
// computes a third path, and the native slider also works from the keyboard.
(() => {
  const root = document.querySelector('.stress-compare');
  if (!root) return;
  const slider = root.querySelector('input');
  const frames = root.querySelector('.stress-frames');
  const divider = root.querySelector('.stress-divider');
  const buttons = Array.from(root.querySelectorAll('[data-reveal]'));
  const caption = root.querySelector('.stress-mode');
  const value = () => {
    const split = Number(slider.value);
    frames.style.setProperty('--reveal',split+'%');
    divider.hidden = split===0 || split===100;
    slider.setAttribute('aria-valuetext', split===0 ? '65 psi only' : split===100 ? '2 psi only' :
      'Left '+split+'% at 2 psi. Right '+(100-split)+'% at 65 psi.');
    const mode = split===0 ? 0 : split===100 ? 100 : 50;
    const text = mode===50 ? 'Two simulations. Drag to compare 2 psi (left) and 65 psi (right).' :
      mode===0 ? 'Final frame at 65 psi. Both tips cross directly.' :
      'Final frame at 2 psi. Both tips turn before crossing.';
    if (caption.textContent!==text) caption.textContent=text;
    for (const btn of buttons) {
      btn.setAttribute('aria-pressed',String(Number(btn.dataset.reveal)===mode));
    }
  };
  for (const btn of buttons) btn.addEventListener('click',()=>{
    slider.value=btn.dataset.reveal;
    value();
  });
  slider.addEventListener('input',value);
  value();
  frames.classList.add('is-ready');
  slider.hidden = false;
  root.querySelector('.stress-views').hidden = false;
  caption.hidden = false;
})();
