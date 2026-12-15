// Read directly from the report table. Keep the written result available if
// the table changes shape or progressive enhancement is unavailable.
(() => {
  const control = document.getElementById('study-item');
  const entries = Array.from(document.querySelectorAll('#ratings tbody tr'));
  const rows = entries.map(
    row => Array.from(row.cells, cell => cell.textContent.trim()));
  if (!control || !rows.length || rows.some(([label, a, b, ...extra]) =>
    !label || extra.length || ![a, b].every(value => /^\d+\.\d$/.test(value)))) return;

  const panel = document.getElementById('study-measure');
  const prompted = panel.querySelector('[data-mean="prompted"]');
  const blank = panel.querySelector('[data-mean="blank"]');
  for (const [label] of rows) {
    const option = document.createElement('option');
    option.textContent = label;
    control.append(option);
  }
  function compare() {
    const index = rows[control.selectedIndex] ? control.selectedIndex : 0;
    const [, withQuestions, withoutQuestions] = rows[index];
    prompted.textContent = withQuestions;
    blank.textContent = withoutQuestions;
    entries.forEach((row, i) => row.toggleAttribute('data-current', i === index));
  }
  control.addEventListener('change', compare);
  window.addEventListener('pageshow', compare);
  compare();
  document.getElementById('study-default').hidden = true;
  panel.hidden = false;
})();
