// The two experiments share the slider and the signed results tables below.
// Only the sweep is used here. The resonance dial has its own pilot readings.
(() => {
  const root = document.querySelector('.rod-pair');
  const slider = document.querySelector('#frequency');
  const tables = Array.from(document.querySelectorAll('.tables table'));
  if (!root || !slider || tables.length!==2) return;
  const samples = tables.map(table => Array.from(table.tBodies[0].rows, row =>
    Array.from(row.cells, cell => Math.abs(Number(cell.textContent.replace('−','-'))))));
  if (!samples[0].length || samples[0].length!==samples[1].length ||
      !samples[0].every((row,i) => row[0]===samples[1][i][0])) return;
  const control = root.querySelector('select');
  const bars = root.querySelectorAll('#rod-bars > div');
  const note = root.querySelector('#rod-bars p');
  for (const [i,row] of samples[0].entries()) {
    const option=document.createElement('option');
    option.value=String(i);
    option.textContent=row[0].toFixed(1)+' kHz';
    control.append(option);
  }
  function draw() {
    const i=Number(slider.value);
    control.value=slider.value;
    const column=Number(root.querySelector('input:checked').value);
    root.querySelector('.rod-settings span').textContent = column===3
      ? 'Estimated from both readings' : 'Compared with the empty coil';
    const units=['','mH','Ω','MS/m'];
    const digits=column===1 ? 2 : 1;
    const limit=[0,7,20,30][column];
    const values=samples.map(rows=>rows[i][column]);
    bars.forEach((bar,j)=>{
      bar.querySelector('i').style.setProperty('--length',100*values[j]/limit+'%');
      bar.querySelector('b').textContent=values[j].toFixed(digits)+' '+units[column];
    });
    note.textContent=column===3
      ? 'The alloy’s estimated conductivity is '+(values[0]/values[1]).toFixed(2)+' times that of brass.'
      : column===2
        ? 'Brass raises the coil’s resistance by '+(values[1]-values[0]).toFixed(1)+' Ω more.'
        : 'The alloy reduces the coil’s inductance by '+(values[0]-values[1]).toFixed(2)+' mH more.';
  }
  root.querySelector('fieldset').addEventListener('change',draw);
  control.addEventListener('change',()=>{
    slider.value=control.value;
    slider.dispatchEvent(new Event('input',{bubbles:true}));
  });
  slider.addEventListener('input',draw);
  draw();
  root.hidden=false;
})();
