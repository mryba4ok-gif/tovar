async function finTrip() {
  if (closedTripDate || !activeTripDoc) return;
  if (!confirm('Закінчити введення і зафіксувати кількість та втрати?')) return;

  const btn = $('dFinBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Збереження...'; }

  const updatedPeople = (activeTripDoc.people || []).map((p, pIdx) => {
    const assigned = {};
    const losses = {};
    goodsList.forEach(g => {
      const qtyV = parseCellData(fullMatrix[blockStartIdx + 3 + pIdx][g.colIdx]).qty;
      const lossV = getPersonLoss(pIdx, g.colIdx, qtyV);
      assigned[g.id] = qtyV;
      losses[g.id] = lossV;
    });
    return { ...p, assigned, losses };
  });

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({
      people: updatedPeople,
      isFinalized: true
    });
  } catch (e) {
    alert('Помилка збереження');
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = 'Закінчити введення'; }
  }
}

async function resTrip() {
  if (closedTripDate || !activeTripDoc) return;
  await db.collection('trips').doc(activeTripDoc.id).update({ isFinalized: false });
}

async function finishTrip() {
  if (closedTripDate || !activeTripDoc) return;
  if (!confirm('Закінчити поїздку? Після цього редагування стане неможливим.')) return;

  const btn = $('dCloseBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Збереження...'; }

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const dateStr = dd + '.' + mm + '.' + yyyy + ' ' + hh + ':' + min;

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({
      isFinalized: true,
      closedDate: dateStr
    });
  } catch (e) {
    alert('Помилка закінчення поїздки');
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = 'Закінчити поїздку'; }
  }
}

async function reopenTrip() {
  if (!closedTripDate || !activeTripDoc) return;
  if (!confirm('Повернутися до редагування цієї поїздки?')) return;

  const btn = $('dReopenBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Відкриття...'; }

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({
      closedDate: '',
      isFinalized: true
    });
  } catch (e) {
    alert('Помилка повернення');
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = 'Відкрити'; }
  }
}

async function startNewTrip() {
  if (!confirm('Створити нову поїздку? Поточна збережеться в архіві.')) return;
  const btn = $('dNewBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Створення...'; }

  try {
    await db.collection('trips').add({
      createdAt: Date.now(),
      goodsMode: 'none',
      goods: [],
      people: [],
      isFinalized: false,
      closedDate: ''
    });
    localStorage.removeItem('inF');
    localStorage.removeItem('inPF');
    localStorage.removeItem('inDF');
    localStorage.removeItem('tripPersonLosses');
    localStorage.removeItem('uncheckedPeople');
    if (typeof isGF !== 'undefined') isGF = false;
    if (typeof isPF !== 'undefined') isPF = false;
    switchTab('goods');
  } catch (e) {
    alert('Помилка створення нової поїздки');
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = 'Нова'; }
  }
}

// Вивантаження поточної поїздки у Google Таблицю
async function exportToSheets() {
  if (!activeTripDoc) return;
  if (!confirm('Вивантажити дані цієї поїздки у Google Таблицю?')) return;

  const b1 = $('exportBtn1'), b2 = $('exportBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Вивантаження...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Вивантаження...'; }

  const matrixToExport = buildBlockMatrixFromTrip(activeTripDoc);

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveMatrix', matrix: matrixToExport })
    });
    if (activeTripDoc.closedDate) {
      await fetch(URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'finishTrip', dateStr: activeTripDoc.closedDate })
      });
    }
    alert('Дані успішно вивантажено в Google Таблицю!');
  } catch (e) {
    alert('Помилка вивантаження в таблицю');
  } finally {
    if (b1) { b1.disabled = false; b1.innerText = 'В таблицю'; }
    if (b2) { b2.disabled = false; b2.innerText = 'В таблицю'; }
  }
}
