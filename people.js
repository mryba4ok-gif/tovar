let peopleData = { headers: [], rows: [] }, ePeopleRow = null, ptT = null;
let isPF = localStorage.getItem('inPF') === 'true';

$('tPhoneIn').addEventListener('input', function() {
  let d = this.value.replace(/\D/g, '');
  if (!d.startsWith('38')) d = '38' + d.replace(/^3?8?/, '');
  this.value = d.slice(0, 12);
});

$('tPassIn').addEventListener('input', function() {
  this.value = this.value.replace(/\D/g, '').slice(0, 5);
});

function uiP() {
  const s = !isPF;
  if (!s && ePeopleRow) cancelEdP();
  $('tfBox').classList.toggle('hid', !s);
  $('tFinBtn').classList.toggle('hid', !s);
  $('ttBox').classList.toggle('hid', s);
  document.querySelectorAll('#peopleList .del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) {
    $('ttSum').innerText = (peopleData.rows ? peopleData.rows.length : 0);
  }
  if (typeof checkReadyToSend === 'function') checkReadyToSend();
}

function finP() { isPF = true; localStorage.setItem('inPF', 'true'); uiP(); }
function resP() { isPF = false; localStorage.setItem('inPF', 'false'); uiP(); }

function sPP(i, el) {
  if (isPF) return;
  clearTimeout(ptT);
  ptT = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); selP(i, el); }, 1000);
}
function cPP() { clearTimeout(ptT); }

function selP(i, el) {
  const obj = peopleData.rows[i]; if (!obj) return;
  const r = Array.isArray(obj) ? obj : obj.vals;
  ePeopleRow = obj.row || (i + 2);
  $('tNameIn').value = r[1] || '';
  let ph = String(r[2] || '38').replace(/\D/g, '');
  if (!ph.startsWith('38')) ph = '38' + ph;
  $('tPhoneIn').value = ph.slice(0, 12);
  $('tPassIn').value = String(r[3] || '').replace(/\D/g, '').slice(0, 5);
  document.querySelectorAll('#peopleList .t-card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('tfBox').classList.add('ed');
  $('taBtn').innerText = 'Зберегти зміни'; $('taBtn').classList.add('sv');
  $('tcBtn').classList.remove('hid');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdP() {
  ePeopleRow = null; $('tNameIn').value = ''; $('tPhoneIn').value = '38'; $('tPassIn').value = '';
  document.querySelectorAll('#peopleList .t-card').forEach(c => c.classList.remove('sel'));
  $('tfBox').classList.remove('ed');
  $('taBtn').innerText = 'Додати'; $('taBtn').classList.remove('sv');
  $('tcBtn').classList.add('hid');
}

function renderPeople() {
  const el = $('peopleList');
  if (!peopleData.rows || !peopleData.rows.length) {
    el.innerHTML = '<div class="st">На Листі 2 поки немає даних</div>';
    uiP();
    return;
  }
  const h = isPF ? 'hid' : '';
  el.innerHTML = peopleData.rows.map((obj, rIdx) => {
    const row = Array.isArray(obj) ? obj : obj.vals;
    const realRow = obj.row || (rIdx + 2);
    const numVal = (row[0] !== "" && row[0] !== null && row[0] !== undefined) ? row[0] : (rIdx + 1);
    const titleVal = (row[1] !== "" && row[1] !== null && row[1] !== undefined) ? String(row[1]) : 'Без імені';
    
    let gridHtml = '';
    for (let i = 2; i < row.length; i++) {
      if (row[i] === "" || row[i] === null || row[i] === undefined) continue;
      const lbl = (peopleData.headers[i] || ('Поле ' + (i + 1))).trim();
      const isRight = (i === row.length - 1 || lbl.toLowerCase().includes('парол'));
      gridHtml += '<div class="t-cell' + (isRight ? ' t-right' : '') + '">' +
        '<span class="t-lbl">' + lbl + '</span><span class="t-val">' + row[i] + '</span>' +
      '</div>';
    }

    return '<div class="t-card" onmousedown="sPP(' + rIdx + ',this)" onmouseup="cPP()" onmouseleave="cPP()" ontouchstart="sPP(' + rIdx + ',this)" ontouchend="cPP()" ontouchmove="cPP()">' +
      '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + numVal + '</span><span class="t-title">' + titleVal + '</span></div>' +
      '<button class="del ' + h + '" onclick="delPeople(' + realRow + ',\'' + titleVal.replace(/'/g, "\\'") + '\')">✕</button></div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '') +
    '</div>';
  }).join('');
  uiP();
}

async function savePeople() {
  if (isPF) return;
  const nm = $('tNameIn').value.trim();
  const ph = $('tPhoneIn').value.trim();
  const ps = $('tPassIn').value.trim();
  const b = $('taBtn');

  if (!nm) return alert("Введіть ім'я!");
  if (!/^38\d{10}$/.test(ph)) return alert('Телефон має починатися з 38 і містити 12 цифр!');
  if (!/^\d{5}$/.test(ps)) return alert('Пароль має містити рівно 5 цифр!');

  b.disabled = true; b.innerText = 'Збереження...';
  const d = ePeopleRow
    ? { sheet: 'trip', action: 'edit', row: Number(ePeopleRow), name: nm, phone: ph, pass: ps }
    : { sheet: 'trip', name: nm, phone: ph, pass: ps };
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) });
    cancelEdP(); setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); b.disabled = false; b.innerText = ePeopleRow ? 'Зберегти зміни' : 'Додати'; }
}

async function delPeople(row, nm) {
  if (isPF || !confirm('Видалити запис «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ sheet: 'trip', action: 'delete', row: Number(row) }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); }
}

uiP();
