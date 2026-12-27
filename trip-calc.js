let isDF = localStorage.getItem('inDF') === 'true';
let collapsedRows = {};
let personLosses = JSON.parse(localStorage.getItem('tripPersonLosses') || '{}');
let isHistoryMode = false;
let selectedHistoryIdx = null;
let histCollapsed = {};
let stockPressTimer = null;

function toggleTripCard(idx) {
  collapsedRows[idx] = !collapsedRows[idx];
  renderTrip();
}

function openMyTrips() {
  isHistoryMode = true;
  selectedHistoryIdx = null;
  renderTrip();
}

function closeMyTrips() {
  isHistoryMode = false;
  selectedHistoryIdx = null;
  renderTrip();
}

function selectHistoryTrip(idx) {
  selectedHistoryIdx = idx;
  histCollapsed = {};
  renderTrip();
}

function toggleHistCard(idx) {
  histCollapsed[idx] = !histCollapsed[idx];
  renderTrip();
}

function startStockPress(histIdx) {
  clearTimeout(stockPressTimer);
  stockPressTimer = setTimeout(() => {
    if (navigator.vibrate) navigator.vibrate(40);
    copyStockTable(histIdx);
  }, 1000);
}

function cancelStockPress() {
  clearTimeout(stockPressTimer);
}

async function copyStockTable(histIdx) {
  let items = [];
  let titleDate = '';

  if (histIdx !== null && histIdx !== undefined) {
    const trips = parseAllHistoryTrips();
    const t = trips[histIdx];
    if (!t) return;
    titleDate = t.dateStr ? (' (' + t.dateStr + ')') : (' (Поїздка #' + t.index + ')');
    items = t.goods.map(g => {
      const minus = t.lossRow ? (Number(t.lossRow[g.colIdx]) || 0) : 0;
      const rem = t.stockRow ? (Number(t.stockRow[g.colIdx]) || 0) : Math.max(0, g.qty - minus);
      return { name: g.name, minus: minus, rem: rem };
    });
  } else {
    const totalsMap = getTotalLossesMap();
    titleDate = closedTripDate ? (' (' + closedTripDate + ')') : '';
    items = goodsList.map(g => {
      const minus = Number(totalsMap[g.colIdx]) || 0;
      const rem = Math.max(0, g.qty - minus);
      return { name: g.name, minus: minus, rem: rem };
    });
  }

  if (!items.length) return alert('Склад порожній!');
  if (!confirm('Скопіювати таблицю «Склад» у буфер обміну для відправки через месенджер?')) return;

  let maxNameLen = 5;
  items.forEach(it => { if (it.name.length > maxNameLen) maxNameLen = it.name.length; });
  if (maxNameLen > 24) maxNameLen = 24;

  const padR = (s, l) => String(s).slice(0, l).padEnd(l, ' ');
  const padL = (s, l) => String(s).padStart(l, ' ');

  const header = padR('Товар', maxNameLen) + ' | ' + padL('Мін', 3) + ' | ' + padL('Зал', 4);
  const sep = '-'.repeat(maxNameLen) + '-+-----+-----';
  const rows = items.map(it => padR(it.name, maxNameLen) + ' | ' + padL(it.minus, 3) + ' | ' + padL(it.rem, 4));

  const text = '📦 СКЛАД' + titleDate + '\n```\n' + header + '\n' + sep + '\n' + rows.join('\n') + '\n```';

  try {
    await navigator.clipboard.writeText(text);
    alert('Таблицю «Склад» скопійовано! Тепер вставте її у месенджер.');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    alert('Таблицю «Склад» скопійовано! Тепер вставте її у месенджер.');
  }
}

function updateTripBar() {
  const isTripTab = (localStorage.getItem('activeTab') === 'trip');
  const locked = !!closedTripDate;

  if ($('tripDistBar')) $('tripDistBar').classList.toggle('hid', !isTripTab);
  if ($('dHistoryBox')) $('dHistoryBox').classList.toggle('hid', !isHistoryMode);

  if (isHistoryMode) {
    if ($('dStage1')) $('dStage1').classList.add('hid');
    if ($('dDoneBox')) $('dDoneBox').classList.add('hid');
    if ($('dClosedBox')) $('dClosedBox').classList.add('hid');
    return;
  }

  if ($('dStage1')) {
    $('dStage1').classList.toggle('hid', locked || isDF);
    if ($('dFinBtn')) {
      $('dFinBtn').disabled = false;
      $('dFinBtn').innerText = 'Закінчити введення';
    }
  }
  if ($('dDoneBox')) $('dDoneBox').classList.toggle('hid', locked || !isDF);
  if ($('dClosedBox')) $('dClosedBox').classList.toggle('hid', !locked);
  if ($('closedDate') && locked) $('closedDate').innerText = closedTripDate;
}

function resTrip() {
  if (closedTripDate) return;
  isDF = false;
  localStorage.setItem('inDF', 'false');
  renderTrip();
}

function getUnassignedMap() {
  const rem = {};
  goodsList.forEach(g => {
    let sumAssigned = 0;
    peopleList.forEach(p => { sumAssigned += parseCellData(fullMatrix[p.rowIdx][g.colIdx]).qty; });
    rem[g.colIdx] = Math.max(0, g.qty - sumAssigned);
  });
  return rem;
}

function adjPersonQty(pIdx, colIdx, delta) {
  if (isDF || closedTripDate) return;
  const p = peopleList[pIdx]; if (!p) return;
  const remMap = getUnassignedMap();
  const cur = parseCellData(fullMatrix[p.rowIdx][colIdx]).qty;
  const next = cur + delta;
  if (next < 0 || (delta > 0 && (remMap[colIdx] || 0) <= 0)) return;
  fullMatrix[p.rowIdx][colIdx] = next;
  if (personLosses[pIdx] && (Number(personLosses[pIdx][colIdx]) || 0) > next) {
    personLosses[pIdx][colIdx] = next;
    localStorage.setItem('tripPersonLosses', JSON.stringify(personLosses));
  }
  renderTrip();
}

function setPersonQty(pIdx, colIdx, rawVal) {
  if (isDF || closedTripDate) return;
  const p = peopleList[pIdx]; if (!p) return;
  const remMap = getUnassignedMap();
  const cur = parseCellData(fullMatrix[p.rowIdx][colIdx]).qty;
  const maxAllowed = cur + (remMap[colIdx] || 0);
  let val = parseInt(String(rawVal).replace(/\D/g, ''), 10);
  if (isNaN(val)) val = 0;
  if (val > maxAllowed) val = maxAllowed;
  if (val < 0) val = 0;
  fullMatrix[p.rowIdx][colIdx] = val;
  if (personLosses[pIdx] && (Number(personLosses[pIdx][colIdx]) || 0) > val) {
    personLosses[pIdx][colIdx] = val;
    localStorage.setItem('tripPersonLosses', JSON.stringify(personLosses));
  }
  renderTrip();
}

function getPersonLoss(pIdx, colIdx, maxQty) {
  if (personLosses[pIdx] && personLosses[pIdx][colIdx] !== undefined) {
    let val = Number(personLosses[pIdx][colIdx]) || 0;
    return Math.min(maxQty, Math.max(0, val));
  }
  const p = peopleList[pIdx];
  if (p && fullMatrix[p.rowIdx]) {
    const parsed = parseCellData(fullMatrix[p.rowIdx][colIdx]);
    return Math.min(maxQty, Math.max(0, parsed.loss));
  }
  return 0;
}

function adjPersonLoss(pIdx, colIdx, delta) {
  if (isDF || closedTripDate) return;
  const p = peopleList[pIdx]; if (!p) return;
  const maxQty = parseCellData(fullMatrix[p.rowIdx][colIdx]).qty;
  const cur = getPersonLoss(pIdx, colIdx, maxQty);
  const next = Math.min(maxQty, Math.max(0, cur + delta));
  if (next === cur) return;
  if (!personLosses[pIdx]) personLosses[pIdx] = {};
  personLosses[pIdx][colIdx] = next;
  localStorage.setItem('tripPersonLosses', JSON.stringify(personLosses));
  renderTrip();
}

function setPersonLoss(pIdx, colIdx, rawVal) {
  if (isDF || closedTripDate) return;
  const p = peopleList[pIdx]; if (!p) return;
  const maxQty = parseCellData(fullMatrix[p.rowIdx][colIdx]).qty;
  let val = parseInt(String(rawVal).replace(/\D/g, ''), 10);
  if (isNaN(val)) val = 0;
  if (val > maxQty) val = maxQty;
  if (val < 0) val = 0;
  if (!personLosses[pIdx]) personLosses[pIdx] = {};
  personLosses[pIdx][colIdx] = val;
  localStorage.setItem('tripPersonLosses', JSON.stringify(personLosses));
  renderTrip();
}

function getTotalLossesMap() {
  const totals = {};
  goodsList.forEach(g => {
    let sum = 0;
    peopleList.forEach((p, pIdx) => {
      const maxQty = parseCellData(fullMatrix[p.rowIdx][g.colIdx]).qty;
      sum += getPersonLoss(pIdx, g.colIdx, maxQty);
    });
    totals[g.colIdx] = sum;
  });
  return totals;
}

function parseAllHistoryTrips() {
  const trips = [];
  if (!fullMatrix || !fullMatrix.length) return trips;

  for (let i = 0; i < fullMatrix.length; i++) {
    if (String(fullMatrix[i][1] || '').trim() === 'Загальна кількість') {
      const sRow = Math.max(0, i - 2);
      const namesRow = fullMatrix[sRow + 1] || [];
      const qtysRow = fullMatrix[sRow + 2] || [];
      const goods = [];
      for (let c = 2; c < namesRow.length; c++) {
        const nm = String(namesRow[c] || '').trim();
        if (nm) goods.push({ colIdx: c, name: nm, qty: Number(qtysRow[c]) || 0 });
      }

      const people = [];
      let lossRow = null, stockRow = null, dateStr = '';

      for (let r = sRow + 3; r < fullMatrix.length; r++) {
        const bVal = String(fullMatrix[r][1] || '').trim();
        if (bVal === 'Загальна кількість') break;
        if (bVal === 'Втрачено') { lossRow = fullMatrix[r]; continue; }
        if (bVal === 'Склад') {
          stockRow = fullMatrix[r];
          if (r + 1 < fullMatrix.length) {
            const dt = String(fullMatrix[r + 1][0] || '').trim();
            if (dt) dateStr = dt;
          }
          break;
        }
        if (bVal) {
          people.push({ num: fullMatrix[r][0] || (people.length + 1), name: bVal, row: fullMatrix[r] });
        }
      }

      if (goods.length || people.length) {
        trips.push({
          index: trips.length + 1,
          goods: goods,
          people: people,
          lossRow: lossRow,
          stockRow: stockRow,
          dateStr: dateStr
        });
      }
    }
  }
  return trips.reverse();
}
