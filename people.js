let peopleList = [];
let editPersonRow = null, pTimerP = null;
let isPF = localStorage.getItem('inPF') === 'true';

function getHistoryNames() {
  const unique = new Set();
  const currentNames = new Set(peopleList.map(p => p.name.toLowerCase()));
  if (!fullMatrix || !fullMatrix.length) return [];

  for (let r = 0; r < fullMatrix.length; r++) {
    const colA = String(fullMatrix[r][0] || '').trim();
    const colB = String(fullMatrix[r][1] || '').trim();
    if (!colB || colB === 'Загальна кількість' || colB === 'Втрачено' || colB === 'Склад') continue;
    if (/^\d+$/.test(colA) && !currentNames.has(colB.toLowerCase())) {
      unique.add(colB);
    }
  }
  return Array.from(unique);
}

function renderNameSuggestions() {
  const box = $('pSuggestions');
  if (!box) return;
  if (isPF || closedTripDate || editPersonRow) {
    box.classList.add('hid');
    return;
  }
  const query = ($('pNameIn').value || '').trim().toLowerCase();
  const allNames = getHistoryNames();
  const filtered = query
    ? allNames.filter(nm => nm.toLowerCase().includes(query))
    : allNames;

  if (!filtered.length) {
    box.classList.add('hid');
    return;
  }

  box.innerHTML = filtered.map(nm => {
    const safe = nm.replace(/'/g, "\\'");
    return '<span class="sug-chip" onclick="pickSuggestedName(\'' + safe + '\')">+ ' + nm + '</span>';
  }).join('');
  box.classList.remove('hid');
}

function pickSuggestedName(nm) {
  $('pNameIn').value = nm;
  savePerson();
}

if ($('pNameIn')) {
  $('pNameIn').addEventListener('input', renderNameSuggestions);
  $('pNameIn').addEventListener('focus', renderNameSuggestions);
}

function uiPeople() {
  const locked = !!closedTripDate;
  const s = !locked && !isPF;
  if (!s && editPersonRow) cancelEdPerson();
  $('pfBox').classList.toggle('hid', !s);
  $('pFinBtn').classList.toggle('hid', !s);
  $('ppBox').classList.toggle('hid', s);
  document.querySelectorAll('#peopleList .del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) $('ppSum').innerText = peopleList.length;
  renderNameSuggestions();
  if (typeof checkReadyToSend === 'function') checkReadyToSend();
}

function finPeople() { isPF = true; localStorage.setItem('inPF', 'true'); uiPeople(); }
function resPeople() { if (!closedTripDate) { isPF = false; localStorage.setItem('inPF', 'false'); uiPeople(); } }

function startPressP(idx, el) {
  if (isPF || closedTripDate) return;
  clearTimeout(pTimerP);
  pTimerP = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); selectPerson(idx, el); }, 1000);
}
function cancelPressP() { clearTimeout(pTimerP); }

function selectPerson(idx, el) {
  const p = peopleList[idx]; if (!p) return;
  editPersonRow = p.row;
  $('pNameIn').value = p.name;
  document.querySelectorAll('#peopleList .card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('pfBox').classList.add('ed');
  $('paBtn').innerText = 'Зберегти зміни';
  $('paBtn').classList.add('sv');
  $('pcBtn').classList.remove('hid');
  renderNameSuggestions();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdPerson() {
  editPersonRow = null;
  $('pNameIn').value = '';
  document.querySelectorAll('#peopleList .card').forEach(c => c.classList.remove('sel'));
  $('pfBox').classList.remove('ed');
  $('paBtn').innerText = 'Додати';
  $('paBtn').classList.remove('sv');
  $('pcBtn').classList.add('hid');
  renderNameSuggestions();
}

function parseMatrixPeople() {
  peopleList = [];
  if (fullMatrix.length <= blockStartIdx + 3) return;
  for (let r = blockStartIdx + 3; r <= blockEndIdx; r++) {
    const nm = String(fullMatrix[r][1] || '').trim();
    if (!nm || nm === 'Втрачено' || nm === 'Склад') continue;
    peopleList.push({
      row: r + 1,
      rowIdx: r,
      num: fullMatrix[r][0] || (peopleList.length + 1),
      name: nm
    });
  }
}

function renderPeople() {
  parseMatrixPeople();
  if (!peopleList.length) { $('peopleList').innerHTML = '<div class="st">Немає учасників</div>'; uiPeople(); return; }
  const h = (isPF || closedTripDate) ? 'hid' : '';
  $('peopleList').innerHTML = peopleList.map((p, i) => {
    return '<div class="card" onmousedown="startPressP(' + i + ',this)" onmouseup="cancelPressP()" onmouseleave="cancelPressP()" ontouchstart="startPressP(' + i + ',this)" ontouchend="cancelPressP()" ontouchmove="cancelPressP()">' +
      '<div class="cl"><div class="num">' + p.num + '.</div><div class="nm">' + p.name + '</div></div>' +
      '<div class="cr"><button class="del ' + h + '" onclick="delPerson(' + p.row + ',\'' + p.name.replace(/'/g, "\\'") + '\')">✕</button></div>' +
    '</div>';
  }).join('');
  uiPeople();
}

async function savePerson() {
  if (isPF || closedTripDate) return;
  const nm = $('pNameIn').value.trim(), b = $('paBtn');
  if (!nm) return alert("Введіть ім'я!");
  b.disabled = true; b.innerText = 'Збереження...';
  const payload = editPersonRow
    ? { action: 'editPerson', row: editPersonRow, name: nm }
    : { action: 'addPerson', name: nm };
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    cancelEdPerson();
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка збереження');
    b.disabled = false;
    b.innerText = editPersonRow ? 'Зберегти зміни' : 'Додати';
  }
}

async function delPerson(row, nm) {
  if (isPF || closedTripDate || !confirm('Видалити «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'deletePerson', row: row }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка видалення'); }
}

uiPeople();
