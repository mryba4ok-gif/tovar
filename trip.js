let tripData = { headers: [], rows: [] }, eTripRow = null, ptT = null;
let isTF = localStorage.getItem('inTF') === 'true';

$('tPhoneIn').addEventListener('input', function() {
  let d = this.value.replace(/\D/g, '');
  if (!d.startsWith('38')) d = '38' + d.replace(/^3?8?/, '');
  this.value = d.slice(0, 12);
});

$('tPassIn').addEventListener('input', function() {
  this.value = this.value.replace(/\D/g, '').slice(0, 5);
});

function uiT() {
  const s = !isTF;
  if (!s && eTripRow) cancelEdT();
  $('tfBox').classList.toggle('hid', !s);
  $('tFinBtn').classList.toggle('hid', !s);
  $('ttBox').classList.toggle('hid', s);
  document.querySelectorAll('#tripList .del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) {
    $('ttSum').innerText = (tripData.rows ? tripData.rows.length : 0);
  }
}

function finT() { isTF = true; localStorage.setItem('inTF', 'true'); uiT(); }
function resT() { isTF = false; localStorage.setItem('inTF', 'false'); uiT(); }

function sPT(i, el) {
  if (isTF) return;
  clearTimeout(ptT);
  ptT = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); selT(i, el); }, 1000);
}
function cPT() { clearTimeout(ptT); }

function selT(i, el) {
  const obj = tripData.rows[i]; if (!obj) return;
  const r = Array.isArray(obj) ? obj : obj.vals;
  eTripRow = obj.row || (i + 2);
  $('tNameIn').value = r[1] || '';
  let ph = String(r[2] || '38').replace(/\D/g, '');
  if (!ph.startsWith('38')) ph = '38' + ph;
  $('tPhoneIn').value = ph.slice(0, 12);
  $('tPassIn').value = String(r[3] || '').replace(/\D/g, '').slice(0, 5);
  document.querySelectorAll('#tripList .t-card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('tfBox').classList.add('ed');
  $('taBtn').innerText = 'Зберегти зміни'; $('taBtn').classList.add('sv');
  $('tcBtn').classList.remove('hid');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdT() {
  eTripRow = null; $('tNameIn').value = ''; $('tPhoneIn').value = '38'; $('tPassIn').value = '';
  document.querySelectorAll('#tripList .t-card').forEach(c => c.classList.remove('sel'));
  $('tfBox').classList.remove('ed');
  $('taBtn').innerText = 'Додати'; $('taBtn').classList.remove('sv');
  $('tcBtn').classList.add('hid');
}

function renderTrip() {
  const el = $('tripList');
  if (!tripData.rows || !tripData.rows.length) {
    el.innerHTML = '<div class="st">На Листі 2 поки немає даних</div>';
    uiT();
    return;
  }
  const h = isTF ? 'hid' : '';
  el.innerHTML = tripData.rows.map((obj, rIdx) => {
    const row = Array.isArray(obj) ? obj : obj.vals;
    const realRow = obj.row || (rIdx + 2);
    const numVal = (row[0] !== "" && row[0] !== null && row[0] !== undefined) ? row[0] : (rIdx + 1);
    const titleVal = (row[1] !== "" && row[1] !== null && row[1] !== undefined) ? String(row[1]) : 'Без імені';
    
    let gridHtml = '';
    for (let i = 2; i < row.length; i++) {
      if (row[i] === "" || row[i] === null || row[i] === undefined) continue;
      const lbl = (tripData.headers[i] || ('Поле ' + (i + 1))).trim();
      const isRight = (i === row.length - 1 || lbl.toLowerCase().includes('парол'));
      gridHtml += '<div class="t-cell' + (isRight ? ' t-right' : '') + '">' +
        '<span class="t-lbl">' + lbl + '</span><span class="t-val">' + row[i] + '</span>' +
      '</div>';
    }

    return '<div class="t-card" onmousedown="sPT(' + rIdx + ',this)" onmouseup="cPT()" onmouseleave="cPT()" ontouchstart="sPT(' + rIdx + ',this)" ontouchend="cPT()" ontouchmove="cPT()">' +
      '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + numVal + '</span><span class="t-title">' + titleVal + '</span></div>' +
      '<button class="del ' + h + '" onclick="delTrip(' + realRow + ',\'' + titleVal.replace(/'/g, "\\'") + '\')">✕</button></div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '') +
    '</div>';
  }).join('');
  uiT();
}

async function saveTrip() {
  if (isTF) return;
  const nm = $('tNameIn').value.trim();
  const ph = $('tPhoneIn').value.trim();
  const ps = $('tPassIn').value.trim();
  const b = $('taBtn');

  if (!nm) return alert("Введіть ім'я!");
  if (!/^38\d{10}$/.test(ph)) return alert('Телефон має починатися з 38 і містити 12 цифр!');
  if (!/^\d{5}$/.test(ps)) return alert('Пароль має містити рівно 5 цифр!');

  b.disabled = true; b.innerText = 'Збереження...';
  const d = eTripRow
    ? { sheet: 'trip', action: 'edit', row: Number(eTripRow), name: nm, phone: ph, pass: ps }
    : { sheet: 'trip', name: nm, phone: ph, pass: ps };
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) });
    cancelEdT(); setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); b.disabled = false; b.innerText = eTripRow ? 'Зберегти зміни' : 'Додати'; }
}

async function delTrip(row, nm) {
  if (isTF || !confirm('Видалити запис «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ sheet: 'trip', action: 'delete', row: Number(row) }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); }
}

uiT();
