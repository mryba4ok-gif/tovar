let peopleList = [];
let editPersonRow = null, pTimerP = null;
let isPF = localStorage.getItem('inPF') === 'true';
let uncheckedPeople = JSON.parse(localStorage.getItem('uncheckedPeople') || '{}');

function capFirstPerson(str) {
  const s = String(str || '');
  return s.length > 0 ? (s.charAt(0).toUpperCase() + s.slice(1)) : '';
}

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
  if (typeof allTripsDocs !== 'undefined' && Array.isArray(allTripsDocs)) {
    allTripsDocs.forEach(t => {
      (t.people || []).forEach(p => {
        const nm = String(p.name || '').trim();
        if (nm && !currentNames.has(nm.toLowerCase())) {
          unique.add(nm);
        }
      });
    });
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
  $('pNameIn').addEventListener('input', function() {
    const pos = this.selectionStart;
    const val = this.value;
    const capped = capFirstPerson(val);
    if (val !== capped) {
      this.value = capped;
      this.setSelectionRange(pos, pos);
    }
    renderNameSuggestions();
  });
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
  editPersonRow = idx + 1;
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
  if (!activeTripDoc || !activeTripDoc.people) return;
  const baseRowIdx = blockStartIdx + 3;
  activeTripDoc.people.forEach((p, idx) => {
    peopleList.push({
      id: p.id,
      row: baseRowIdx + idx + 1,
      rowIdx: baseRowIdx + idx,
      num: idx + 1,
      name: p.name
    });
  });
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
    const upBtn = !isFirst
      ? '<button class="mv-btn ' + h + '" title="Зробити відповідальним" onclick="event.stopPropagation();makeResponsible(' + i + ')">↑</button>'
      : '';

    return '<div class="' + cardCls + '" onmousedown="startPressP(' + i + ',this)" onmouseup="cancelPressP()" onmouseleave="cancelPressP()" ontouchstart="startPressP(' + i + ',this)" ontouchend="cancelPressP()" ontouchmove="cancelPressP()">' +
      '<div class="cl"><div class="num">' + (i + 1) + '.</div><div class="nm">' + p.name + respBadge + '</div></div>' +
      '<div class="cr">' +
        upBtn +
        '<button class="del ' + h + '" onclick="event.stopPropagation();delPerson(' + (i + 1) + ')">✕</button>' +
        '<input type="checkbox" class="p-chk" ' + (checked ? 'checked' : '') + ' ' + disChk + ' onclick="event.stopPropagation()" onchange="togglePersonCheck(' + i + ')">' +
      '</div>' +
    '</div>';
  }).join('');
  uiPeople();
}

async function makeResponsible(idx) {
  if (isPF || closedTripDate || !activeTripDoc) return;
  if (idx <= 0 || idx >= peopleList.length) return;

  const currentPeople = (activeTripDoc.people || []).slice();
  const moved = currentPeople.splice(idx, 1)[0];
  currentPeople.unshift(moved);

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ people: currentPeople });
  } catch (e) {
    alert('Помилка збереження порядку');
  }
}

async function savePerson() {
  if (isPF || closedTripDate) return;
  if (!activeTripDoc) return alert('База ще завантажується, зачекайте секунду');
  const nm = capFirstPerson($('pNameIn').value.trim()), b = $('paBtn');
  if (!nm) return alert("Введіть ім'я!");
  b.disabled = true; b.innerText = 'Збереження...';

  const currentPeople = (activeTripDoc.people || []).slice();
  if (editPersonRow) {
    const idx = editPersonRow - 1;
    if (currentPeople[idx]) {
      currentPeople[idx] = Object.assign({}, currentPeople[idx], { name: nm });
    }
  } else {
    currentPeople.push({
      id: 'p_' + Date.now(),
      name: nm,
      assigned: {},
      losses: {}
    });
  }

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ people: currentPeople });
    cancelEdPerson();
  } catch (e) {
    alert('Помилка збереження: ' + e.message);
  } finally {
    b.disabled = false;
    b.innerText = editPersonRow ? 'Зберегти зміни' : 'Додати';
  }
}

async function delPerson(idxOneBased) {
  if (isPF || closedTripDate || !activeTripDoc) return;
  if (editPersonRow === idxOneBased) cancelEdPerson();
  const currentPeople = (activeTripDoc.people || []).slice();
  currentPeople.splice(idxOneBased - 1, 1);
  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ people: currentPeople });
  } catch (e) { alert('Помилка видалення'); }
}

uiPeople();
