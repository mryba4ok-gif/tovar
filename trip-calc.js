let isDF = localStorage.getItem('inDF') === 'true';
let collapsedRows = {};
let goodsCardCollapsed = false;
let manualLosses = {};
let isHistoryMode = false;
let selectedHistoryIdx = null;
let histCollapsed = {};

function toggleGoodsCard() {
  goodsCardCollapsed = !goodsCardCollapsed;
  renderTrip();
}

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

function syncManualLosses() {
  if (!goodsList.length) return;
  let lossRowIdx = -1;
  for (let r = blockStartIdx + 3; r <= blockEndIdx; r++) {
    if (String(fullMatrix[r][1] || '').trim() === 'Втрачено') {
      lossRowIdx = r;
      break;
    }
  }
  goodsList.forEach(g => {
    if (manualLosses[g.colIdx] === undefined) {
      const sheetVal = lossRowIdx !== -1 ? (Number(fullMatrix[lossRowIdx][g.colIdx]) || 0) : 0;
      manualLosses[g.colIdx] = Math.min(g.qty, Math.max(0, sheetVal));
    }
  });
}

function getUnassignedMap() {
  const rem = {};
  goodsList.forEach(g => {
    let sumAssigned = 0;
    peopleList.forEach(p => { sumAssigned += (Number(fullMatrix[p.rowIdx][g.colIdx]) || 0); });
    rem[g.colIdx] = Math.max(0, g.qty - sumAssigned);
  });
  return rem;
}

function adjPersonQty(pIdx, colIdx, delta) {
  if (isDF || closedTripDate) return;
  const p = peopleList[pIdx]; if (!p) return;
  const remMap = getUnassignedMap();
  const cur = Number(fullMatrix[p.rowIdx][colIdx]) || 0;
  const next = cur + delta;
  if (next < 0 || (delta > 0 && (remMap[colIdx] || 0) <= 0)) return;
  fullMatrix[p.rowIdx][colIdx] = next;
  renderTrip();
}

function adjGoodLoss(colIdx, delta) {
  if (isDF || closedTripDate) return;
  const g = goodsList.find(item => item.colIdx === colIdx);
  if (!g) return;
  syncManualLosses();
  const cur = Number(manualLosses[colIdx]) || 0;
  const next = Math.min(g.qty, Math.max(0, cur + delta));
  if (next === cur) return;
  manualLosses[colIdx] = next;
  renderTrip();
}

function setGoodLoss(colIdx, rawVal) {
  if (isDF || closedTripDate) return;
  const g = goodsList.find(item => item.colIdx === colIdx);
  if (!g) return;
  syncManualLosses();
  let val = parseInt(String(rawVal).replace(/\D/g, ''), 10);
  if (isNaN(val)) val = 0;
  if (val > g.qty) val = g.qty;
  if (val < 0) val = 0;
  manualLosses[colIdx] = val;
  renderTrip();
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
