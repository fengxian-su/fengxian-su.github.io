// Figure 4 of the course report. Marker centers use the original image dimensions.
(() => {
  const box = document.querySelector('.bench-tour');
  const photo = box.querySelector('.bench-photo');
  const image = photo.querySelector('img');
  const list = box.querySelector('.bench-parts');
  const parts = Array.from(list.children);
  const pager = box.querySelector('.bench-pager');
  const count = parts.length;

  // The source photograph already contains the numbers. Place transparent
  // controls over them and leave a complete numbered list without scripting.
  const markers = parts.map((item, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role','radio');
    b.setAttribute('aria-label',(i+1)+'. '+item.querySelector('b').textContent);
    b.style.left = 100 * Number(item.dataset.x) / Number(image.getAttribute('width')) + '%';
    b.style.top = 100 * Number(item.dataset.y) / Number(image.getAttribute('height')) + '%';
    b.addEventListener('click',() => select(i));
    photo.append(b);
    return b;
  });
  let current;
  function select(i) {
    current = (i + count) % count;
    markers.forEach((marker, n) => {
      const active = n === current;
      marker.tabIndex = active ? 0 : -1;
      marker.setAttribute('aria-checked', String(active));
      parts[n].hidden = !active;
    });
    pager.querySelector('span').textContent = (current+1)+' / '+count;
  }
  photo.setAttribute('role', 'radiogroup');
  photo.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = {ArrowLeft:current-1, ArrowUp:current-1, ArrowRight:current+1,
      ArrowDown:current+1, Home:0, End:count-1}[event.key];
    if (!Number.isInteger(target)) return;
    event.preventDefault();
    select(target);
    markers[current].focus({preventScroll:true});
  });
  const [previous,next] = pager.querySelectorAll('button');
  previous.addEventListener('click',() => select(current-1));
  next.addEventListener('click',() => select(current+1));
  select(0);
  list.setAttribute('aria-live','polite');
  list.setAttribute('aria-atomic','true');
  photo.classList.add('mapped');
  pager.hidden = false;
  box.querySelector('.bench-hint').hidden = false;
})();
