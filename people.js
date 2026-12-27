let peopleList = [];
let editPersonRow = null, pTimerP = null;
let isPF = localStorage.getItem('inPF') === 'true';
let uncheckedPeople = JSON.parse(localStorage.getItem('uncheckedPeople') || '{}');

function isPersonChecked(name) {
  return !uncheckedPeople[String(name).trim()];
}

function togglePersonCheck(idx) {
  const p = peopleList[idx];
  if (!p || closedTripDate) return;
  const key = p.name.trim();
  if (uncheckedPeople[key]) {
    delete uncheckedPeople[key];
  } else {
    uncheckedPeople[key] = true;
  }
  localStorage.setItem('uncheckedPeople', JSON.stringify(uncheckedPeople));
  renderPeople();
}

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
  document.querySelectorAll('#peopleList .del, #peopleList .mv-btn').forEach(b => b.classList.toggle('hid', !s));
  document.querySelectorAll('#peopleList .p-chk').forEach(c => { c.disabled = locked; });
  if (!s) {
    const activeCount = peopleList.filter(p => isPersonChecked(p.name)).length;
    $('ppSum').innerText = activeCount + ' / ' + peopleList.length;
  }
  renderNameSuggestions();
  if (typeof checkReadyToSend === 'function') checkReadyToSend();
}

function finPeople() {
  isPF = true;
  localStorage.setItem('inPF', 'true');
  if (typeof isGF !== 'undefined') {
    isGF = true;
    localStorage.setItem('inF', 'true');
    if (typeof uiGoods === 'function') uiGoods();
  }
  uiPeople();
}

function resPeople() {
  if (closedTripDate) return;
  isPF = false;
  localStorage.setItem('inPF', 'false');
  if (typeof isGF !== 'undefined') {
    isGF = false;
    localStorage.setItem('inF', 'false');
    if (typeof uiGoods === 'function') uiGoods();
  }
  uiPeople();
}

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
  const disChk = closedTripDate ? 'disabled' : '';

  $('peopleList').innerHTML = peopleList.map((p, i) => {
    const checked = isPersonChecked(p.name);
    const isFirst = (i === 0);
    const cardCls = 'card' + (isFirst ? ' resp-person' : '') + (!checked ? ' unchecked-person' : '');
    const respBadge = isFirst ? '<span class="resp-tag">Відповідальний</span>' : '';

    return '<div class="' + cardCls + '" onmousedown="startPressP(' + i + ',this)" onmouseup="cancelPressP()" onmouseleave="cancelPressP()" ontouchstart="startPressP(' + i + ',this)" ontouchend="cancelPressP()" ontouchmove="cancelPressP()">' +
      '<div class="cl"><div class="num">' + (i + 1) + '.</div><div class="nm">' + p.name + respBadge + '</div></div>' +
      '<div class="cr">' +
        '<button class="mv-btn ' + h + '" onclick="event.stopPropagation();movePerson(' + i + ',-1)"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button class="mv-btn ' + h + '" onclick="event.stopPropagation();movePerson(' + i + ',1)"' + (i === peopleList.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button class="del ' + h + '" onclick="event.stopPropagation();delPerson(' + p.row + ',\'' + p.name.replace(/'/g, "\\'") + '\')">✕</button>' +
        '<input type="checkbox" class="p-chk" ' + (checked ? 'checked' : '') + ' ' + disChk + ' onclick="event.stopPropagation()" onchange="togglePersonCheck(' + i + ')">' +
      '</div>' +
    '</div>';
  }).join('');
  uiPeople();
}

async function movePerson(idx, dir) {
  if (isPF || closedTripDate) return;
  const targetIdx = idx + dir;
  if (targetIdx < 0 || targetIdx >= peopleList.length) return;

  const rIdx1 = peopleList[idx].rowIdx;
  const rIdx2 = peopleList[targetIdx].rowIdx;

  const temp = fullMatrix[rIdx1];
  fullMatrix[rIdx1] = fullMatrix[rIdx2];
  fullMatrix[rIdx2] = temp;

  renderPeople();
  if (typeof renderTrip === 'function') renderTrip();

  const updatedRows = peopleList.map((p, i) => {
    const rowCopy = fullMatrix[p.rowIdx].slice();
    rowCopy[0] = i + 1;
    return rowCopy;
  });

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'reorderPeople', rows: updatedRows })
    });
  } catch (e) {
    alert('Помилка збереження порядку');
  }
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
