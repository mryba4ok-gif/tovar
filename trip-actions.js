async function distributeAndSend() {
  if (closedTripDate) return;
  if (!goodsList.length || !peopleList.length) return alert('Перевірте наявність товарів та людей!');
  if (!confirm('Сформувати рівномірний розподіл товарів по людях і записати в таблицю?')) return;

  const b1 = $('sendBtn1'), b2 = $('sendBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Розрахунок...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Розрахунок...'; }

  const N = peopleList.length;
  const colsCount = Math.max(2, ...goodsList.map(g => g.colIdx + 1));

  const r1 = new Array(colsCount).fill('');
  const r2 = new Array(colsCount).fill('');
  const r3 = new Array(colsCount).fill('');
  r3[1] = 'Загальна кількість';

  goodsList.forEach((g, idx) => {
    r1[g.colIdx] = idx + 1;
    r2[g.colIdx] = g.name;
    r3[g.colIdx] = g.qty;
  });

  const personRows = peopleList.map((p, idx) => {
    const row = new Array(colsCount).fill(0);
    row[0] = idx + 1;
    row[1] = p.name;
    return row;
  });

  goodsList.forEach((g, gIdx) => {
    const base = Math.floor(g.qty / N);
    const rem = g.qty % N;
    for (let p = 0; p < N; p++) personRows[p][g.colIdx] = base;
    for (let r = 0; r < rem; r++) {
      const pIdx = (gIdx + r) % N;
      personRows[pIdx][g.colIdx] += 1;
    }
  });

  const lossRow = new Array(colsCount).fill(0); lossRow[0] = ''; lossRow[1] = 'Втрачено';
  const stockRow = new Array(colsCount).fill(0); stockRow[0] = ''; stockRow[1] = 'Склад';
  goodsList.forEach(g => { stockRow[g.colIdx] = g.qty; });

  const blockMatrix = [r1, r2, r3].concat(personRows).concat([lossRow, stockRow]);

  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'saveMatrix', matrix: blockMatrix }) });
    isDF = false;
    personLosses = {};
    localStorage.removeItem('tripPersonLosses');
    localStorage.setItem('inDF', 'false');
    localStorage.setItem('activeTab', 'trip');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка відправки');
    if (b1) { b1.disabled = false; b1.innerText = 'Відправити'; }
    if (b2) { b2.disabled = false; b2.innerText = 'Відправити'; }
  }
}

async function finTrip() {
  if (closedTripDate) return;
  if (!confirm('Закінчити введення і записати фінальні дані (разом із втратами біля кожної людини, рядками «Втрачено» та «Склад») у таблицю?')) return;

  const btn = $('dFinBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Збереження...'; }

  const totalsMap = getTotalLossesMap();
  const colsCount = Math.max(2, ...goodsList.map(g => g.colIdx + 1));

  const r1 = new Array(colsCount).fill('');
  const r2 = new Array(colsCount).fill('');
  const r3 = new Array(colsCount).fill('');
  r3[1] = 'Загальна кількість';
  goodsList.forEach((g, idx) => { r1[g.colIdx] = idx + 1; r2[g.colIdx] = g.name; r3[g.colIdx] = g.qty; });

  const personRows = peopleList.map((p, pIdx) => {
    const row = new Array(colsCount).fill(0);
    row[0] = pIdx + 1;
    row[1] = p.name;
    goodsList.forEach(g => {
      const qtyV = parseCellData(fullMatrix[p.rowIdx][g.colIdx]).qty;
      const lossV = getPersonLoss(pIdx, g.colIdx, qtyV);
      const cellVal = lossV > 0 ? (qtyV + ' (' + lossV + ')') : qtyV;
      row[g.colIdx] = cellVal;
      fullMatrix[p.rowIdx][g.colIdx] = cellVal;
    });
    return row;
  });

  const lossRow = new Array(colsCount).fill(0); lossRow[0] = ''; lossRow[1] = 'Втрачено';
  const stockRow = new Array(colsCount).fill(0); stockRow[0] = ''; stockRow[1] = 'Склад';

  goodsList.forEach(g => {
    const colLoss = Math.min(g.qty, Math.max(0, Number(totalsMap[g.colIdx]) || 0));
    lossRow[g.colIdx] = colLoss;
    stockRow[g.colIdx] = Math.max(0, g.qty - colLoss);
  });

  const blockMatrix = [r1, r2, r3].concat(personRows).concat([lossRow, stockRow]);

  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'saveMatrix', matrix: blockMatrix }) });
    isDF = true;
    localStorage.setItem('inDF', 'true');
    renderTrip();
  } catch (e) {
    alert('Помилка збереження');
    if (btn) { btn.disabled = false; btn.innerText = 'Закінчити введення'; }
  }
}

async function finishTrip() {
  if (closedTripDate) return;
  if (!confirm('Завершити поїздку? Після цього редагування стане неможливим, а в таблицю запишеться дата та час завершення.')) return;

  const btn = $('dCloseBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Завершення...'; }

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const dateStr = dd + '.' + mm + '.' + yyyy + ' ' + hh + ':' + min;

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'finishTrip', dateStr: dateStr })
    });
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка завершення поїздки');
    if (btn) { btn.disabled = false; btn.innerText = 'Завершити поїздку'; }
  }
}

async function reopenTrip() {
  if (!closedTripDate) return;
  if (!confirm('Повернутися до редагування цієї поїздки? Дата завершення в таблиці буде видалена.')) return;

  const btn = $('dReopenBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Відкриття...'; }

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'reopenTrip' })
    });
    localStorage.setItem('inDF', 'true');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка повернення');
    if (btn) { btn.disabled = false; btn.innerText = 'Повернутися'; }
  }
}

async function startNewTrip() {
  if (!confirm('Створити нову поїздку? Нижче через порожній рядок створиться нова таблиця.')) return;
  const btn = $('dNewBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Створення...'; }

  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'newTrip' }) });
    localStorage.removeItem('inF');
    localStorage.removeItem('inPF');
    localStorage.removeItem('inDF');
    localStorage.removeItem('tripPersonLosses');
    localStorage.setItem('activeTab', 'goods');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка створення нової поїздки');
    if (btn) { btn.disabled = false; btn.innerText = 'Нова поїздка'; }
  }
}
