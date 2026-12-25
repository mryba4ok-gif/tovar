let distData = { headers: [], rows: [] };
let isDF = localStorage.getItem('inDF') === 'true';
let collapsedRows = {};
let initCounts = JSON.parse(localStorage.getItem('tripInitCounts') || 'null');

function toggleTripCard(rIdx) {
  collapsedRows[rIdx] = !collapsedRows[rIdx];
  renderTrip();
}

function getCleanDistRows() {
  if (!distData.rows) return [];
  return distData.rows.filter(r => String(r[1] || '').trim().toLowerCase() !== 'втрачено');
}

function updateTripBar() {
  const isTripTab = (localStorage.getItem('activeTab') === 'trip');
  const cleanRows = getCleanDistRows();
  if ($('tripDistBar')) $('tripDistBar').classList.toggle('hid', !isTripTab || !cleanRows.length);
  if ($('dFinBtn')) {
    $('dFinBtn').classList.toggle('hid', isDF);
    $('dFinBtn').disabled = false;
    $('dFinBtn').innerText = 'Закінчити введення';
  }
  if ($('dDoneBox')) $('dDoneBox').classList.toggle('hid', !isDF);
}

function resTrip() {
  isDF = false;
  localStorage.setItem('inDF', 'false');
  renderTrip();
}

function syncInitCounts() {
  const cleanRows = getCleanDistRows();
  if (!cleanRows.length) return;
  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;
  if (!initCounts || initCounts.length !== cleanRows.length) {
    initCounts = cleanRows.map(r => {
      const obj = {};
      for (let i = 2; i < endIdx; i += 2) obj[i] = Number(r[i]) || 0;
      return obj;
    });
    localStorage.setItem('tripInitCounts', JSON.stringify(initCounts));
  }
}

function getItemsMeta() {
  const meta = {};
  if (!distData.headers) return meta;
  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;
  for (let i = 2; i < endIdx; i += 2) {
    const cleanName = String(distData.headers[i] || '').replace(/\s*\(шт\.?\)\s*$/i, '').trim();
    const foundItem = items.find(it => String(it.id || '').trim() === cleanName);
    meta[i] = {
      name: cleanName,
      unitW: foundItem ? (Number(foundItem.weight) || 0) : 0,
      totalAvail: foundItem ? Math.max(0, Math.round(Number(foundItem.item) || 0)) : 0
    };
  }
  return meta;
}

function getSurplusMap() {
  syncInitCounts();
  const meta = getItemsMeta();
  const surplus = {};
  Object.keys(meta).forEach(k => {
    const colIdx = Number(k);
    let sumInit = 0;
    initCounts.forEach(obj => { sumInit += (Number(obj[colIdx]) || 0); });
    const avail = meta[colIdx].totalAvail > 0 ? meta[colIdx].totalAvail : sumInit;
    surplus[colIdx] = { name: meta[colIdx].name, unitW: meta[colIdx].unitW, rem: Math.max(0, avail - sumInit) };
  });
  return surplus;
}

async function distributeAndSend() {
  if (!items.length || !peopleData.rows || !peopleData.rows.length) return alert('Перевірте товари та список людей!');
  if (!confirm('Сформувати розподіл товарів по людях і записати на Лист 3?')) return;
  const b1 = $('sendBtn1'), b2 = $('sendBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Розрахунок...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Розрахунок...'; }

  const people = peopleData.rows.map((obj, idx) => {
    const r = Array.isArray(obj) ? obj : obj.vals;
    return { num: r[0] || (idx + 1), name: String(r[1] || 'Без імені'), counts: new Array(items.length).fill(0), weights: new Array(items.length).fill(0), totalWeight: 0 };
  });

  const sorted = items.map((_, i) => i).sort((a, b) => (Number(items[b].weight) || 0) - (Number(items[a].weight) || 0));
  const N = people.length;

  sorted.forEach(itemIdx => {
    const qty = Math.max(0, Math.round(Number(items[itemIdx].item) || 0));
    const unitW = Number(items[itemIdx].weight) || 0;
    const base = Math.floor(qty / N), rem = qty % N;
    for (let p = 0; p < N; p++) {
      people[p].counts[itemIdx] = base;
      people[p].weights[itemIdx] = Math.round(base * unitW * 1000) / 1000;
      people[p].totalWeight += base * unitW;
    }
    if (rem > 0) {
      const order = people.map((_, pIdx) => pIdx).sort((a, b) => people[a].totalWeight - people[b].totalWeight);
      for (let r = 0; r < rem; r++) {
        const pIdx = order[r];
        people[pIdx].counts[itemIdx] += 1;
        people[pIdx].weights[itemIdx] = Math.round(people[pIdx].counts[itemIdx] * unitW * 1000) / 1000;
        people[pIdx].totalWeight += unitW;
      }
    }
  });

  const headers = ['№', "Ім'я"];
  items.forEach(it => { const t = String(it.id || 'Товар').trim(); headers.push(t + ' (шт.)', t + ' (кг)'); });
  headers.push('Загальна вага (кг)');

  const matrix = [headers], newInit = [];
  people.forEach(p => {
    const row = [p.num, p.name], initObj = {};
    for (let i = 0; i < items.length; i++) {
      initObj[2 + i * 2] = p.counts[i];
      row.push(p.counts[i], p.weights[i]);
    }
    newInit.push(initObj);
    row.push(Math.round(p.totalWeight * 100) / 100);
    matrix.push(row);
  });

  const lossRow = ['', 'Втрачено'];
  for (let i = 0; i < items.length; i++) lossRow.push(0, 0);
  lossRow.push(0);
  matrix.push(lossRow);

  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'distribute', matrix: matrix }) });
    isDF = false;
    localStorage.setItem('inDF', 'false');
    localStorage.setItem('tripInitCounts', JSON.stringify(newInit));
    localStorage.setItem('activeTab', 'trip');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка відправки');
    if (b1) { b1.disabled = false; b1.innerText = 'Відправити'; }
    if (b2) { b2.disabled = false; b2.innerText = 'Відправити'; }
  }
}

function recalcRowWeight(row, unitW, colIdx, factVal) {
  row[colIdx] = factVal;
  row[colIdx + 1] = Math.round(factVal * unitW * 1000) / 1000;
  const lastIdx = distData.headers.length - 1;
  if (lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага')) {
    let sumW = 0;
    for (let i = 2; i < lastIdx; i += 2) sumW += (Number(row[i + 1]) || 0);
    row[lastIdx] = Math.round(sumW * 100) / 100;
  }
}

function adjInit(rIdx, colIdx, delta) {
  if (isDF) return;
  const row = getCleanDistRows()[rIdx];
  if (!row) return;
  syncInitCounts();
  const info = getSurplusMap()[colIdx];
  if (!info) return;
  const curInit = Number(initCounts[rIdx][colIdx]) || 0;
  const nextInit = curInit + delta;
  if (nextInit < 0 || (delta > 0 && info.rem <= 0)) return;
  const lossDiff = Math.max(0, curInit - (Number(row[colIdx]) || 0));
  initCounts[rIdx][colIdx] = nextInit;
  localStorage.setItem('tripInitCounts', JSON.stringify(initCounts));
  recalcRowWeight(row, info.unitW, colIdx, Math.max(0, nextInit - lossDiff));
  renderTrip();
}

function adjFact(rIdx, colIdx, delta) {
  if (isDF) return;
  const row = getCleanDistRows()[rIdx];
  if (!row) return;
  syncInitCounts();
  const info = getItemsMeta()[colIdx] || { unitW: 0 };
  const initVal = (initCounts[rIdx] && initCounts[rIdx][colIdx] !== undefined) ? initCounts[rIdx][colIdx] : (Number(row[colIdx]) || 0);
  const nextFact = (Number(row[colIdx]) || 0) + delta;
  if (nextFact < 0 || nextFact > initVal) return;
  recalcRowWeight(row, info.unitW, colIdx, nextFact);
  renderTrip();
}

async function finTrip() {
  const remList = Object.values(getSurplusMap()).filter(x => x.rem > 0);
  const msg = remList.length > 0
    ? 'Увага! Залишився товар (' + remList.map(x => x.name + ': ' + x.rem + ' шт.').join(', ') + '). Все одно зберегти на Лист 3?'
    : 'Закінчити введення і зберегти дані на Лист 3?';
  if (!confirm(msg)) return;

  const btn = $('dFinBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Збереження...'; }

  syncInitCounts();
  const cleanRows = getCleanDistRows(), meta = getItemsMeta();
  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;

  const lossRow = ['', 'Втрачено'];
  let totalLossW = 0;
  for (let i = 2; i < endIdx; i += 2) {
    let colLossCnt = 0;
    cleanRows.forEach((r, rIdx) => {
      const initVal = (initCounts[rIdx] && initCounts[rIdx][i] !== undefined) ? initCounts[rIdx][i] : (Number(r[i]) || 0);
      const factVal = Number(r[i]) || 0;
      if (initVal > factVal) colLossCnt += (initVal - factVal);
    });
    const colLossW = Math.round(colLossCnt * (meta[i] ? meta[i].unitW : 0) * 1000) / 1000;
    totalLossW += colLossW;
    lossRow.push(colLossCnt, colLossW);
  }
  if (hasTotalW) lossRow.push(Math.round(totalLossW * 100) / 100);

  const matrix = [distData.headers].concat(cleanRows).concat([lossRow]);
  distData.rows = cleanRows.concat([lossRow]);

  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'distribute', matrix: matrix }) });
    isDF = true;
    localStorage.setItem('inDF', 'true');
    renderTrip();
  } catch (e) {
    alert('Помилка збереження');
    if (btn) { btn.disabled = false; btn.innerText = 'Закінчити введення'; }
  }
}
