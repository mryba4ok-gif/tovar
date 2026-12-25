let distData = { headers: [], rows: [] };
let isDF = localStorage.getItem('inDF') === 'true';
let collapsedRows = {};

function toggleTripCard(rIdx) {
  collapsedRows[rIdx] = !collapsedRows[rIdx];
  renderTrip();
}

function updateTripBar() {
  const isTripTab = (localStorage.getItem('activeTab') === 'trip');
  const hasRows = distData.rows && distData.rows.length > 0;
  if ($('tripDistBar')) {
    $('tripDistBar').classList.toggle('hid', !isTripTab || !hasRows);
  }
  if ($('dFinBtn')) {
    $('dFinBtn').classList.toggle('hid', isDF);
    $('dFinBtn').disabled = false;
    $('dFinBtn').innerText = 'Закінчити введення';
  }
  if ($('dDoneBox')) {
    $('dDoneBox').classList.toggle('hid', !isDF);
  }
}

function resTrip() {
  isDF = false;
  localStorage.setItem('inDF', 'false');
  renderTrip();
}

async function distributeAndSend() {
  if (!items.length || !peopleData.rows || !peopleData.rows.length) {
    return alert('Перевірте, чи заповнені товари та список людей!');
  }
  if (!confirm('Сформувати розподіл товарів по людях і записати на Лист 3?')) return;

  const b1 = $('sendBtn1'), b2 = $('sendBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Розрахунок...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Розрахунок...'; }

  const people = peopleData.rows.map((obj, idx) => {
    const r = Array.isArray(obj) ? obj : obj.vals;
    return {
      num: r[0] || (idx + 1),
      name: String(r[1] || 'Без імені'),
      counts: new Array(items.length).fill(0),
      weights: new Array(items.length).fill(0),
      totalWeight: 0
    };
  });

  const sortedItemIndices = items.map((_, i) => i).sort((a, b) => {
    return (Number(items[b].weight) || 0) - (Number(items[a].weight) || 0);
  });

  const N = people.length;

  sortedItemIndices.forEach(itemIdx => {
    const qty = Math.max(0, Math.round(Number(items[itemIdx].item) || 0));
    const unitW = Number(items[itemIdx].weight) || 0;
    const base = Math.floor(qty / N);
    const rem = qty % N;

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
  items.forEach(it => {
    const title = String(it.id || 'Товар').trim();
    headers.push(title + ' (шт.)');
    headers.push(title + ' (кг)');
  });
  headers.push('Загальна вага (кг)');

  const matrix = [headers];
  people.forEach(p => {
    const row = [p.num, p.name];
    for (let i = 0; i < items.length; i++) {
      row.push(p.counts[i]);
      row.push(p.weights[i]);
    }
    row.push(Math.round(p.totalWeight * 100) / 100);
    matrix.push(row);
  });

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'distribute', matrix: matrix })
    });
    isDF = false;
    localStorage.setItem('inDF', 'false');
    localStorage.setItem('activeTab', 'trip');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка під час відправки розподілу');
    if (b1) { b1.disabled = false; b1.innerText = 'Відправити'; }
    if (b2) { b2.disabled = false; b2.innerText = 'Відправити'; }
  }
}

function getSurplusMap() {
  const surplus = {};
  if (!distData.headers || !distData.rows) return surplus;

  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;

  for (let i = 2; i < endIdx; i += 2) {
    const rawHeader = String(distData.headers[i] || '');
    const cleanName = rawHeader.replace(/\s*\(шт\.?\)\s*$/i, '').trim();
    let distSum = 0;
    distData.rows.forEach(r => { distSum += (Number(r[i]) || 0); });

    const foundItem = items.find(it => String(it.id || '').trim() === cleanName);
    const totalAvail = foundItem ? Math.max(0, Math.round(Number(foundItem.item) || 0)) : distSum;
    const unitW = foundItem ? (Number(foundItem.weight) || 0) : 0;

    surplus[i] = {
      name: cleanName,
      rem: Math.max(0, totalAvail - distSum),
      unitW: unitW
    };
  }
  return surplus;
}

function adjTrip(rIdx, colIdx, delta) {
  if (isDF) return;
  const surplusMap = getSurplusMap();
  const info = surplusMap[colIdx];
  if (!info) return;

  const row = distData.rows[rIdx];
  const curCnt = Number(row[colIdx]) || 0;

  if (delta < 0 && curCnt <= 0) return;
  if (delta > 0 && info.rem <= 0) return;

  const newCnt = curCnt + delta;
  row[colIdx] = newCnt;
  row[colIdx + 1] = Math.round(newCnt * info.unitW * 1000) / 1000;

  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  if (hasTotalW) {
    let sumW = 0;
    for (let i = 2; i < lastIdx; i += 2) {
      sumW += (Number(row[i + 1]) || 0);
    }
    row[lastIdx] = Math.round(sumW * 100) / 100;
  }

  renderTrip();
}

async function finTrip() {
  const surplusMap = getSurplusMap();
  const remList = Object.values(surplusMap).filter(x => x.rem > 0);
  if (remList.length > 0) {
    const txt = remList.map(x => x.name + ': ' + x.rem + ' шт.').join(', ');
    if (!confirm('Увага! Залишився нерозподілений товар (' + txt + '). Все одно закінчити введення і зберегти на Лист 3?')) return;
  } else {
    if (!confirm('Закінчити введення і зберегти фінальний розподіл на Лист 3?')) return;
  }

  const btn = $('dFinBtn');
  if (btn) { btn.disabled = true; btn.innerText = 'Збереження...'; }

  const matrix = [distData.headers].concat(distData.rows);
  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'distribute', matrix: matrix })
    });
    isDF = true;
    localStorage.setItem('inDF', 'true');
    renderTrip();
  } catch (e) {
    alert('Помилка збереження');
    if (btn) { btn.disabled = false; btn.innerText = 'Закінчити введення'; }
  }
}

function renderTrip() {
  const el = $('tripList');
  const remBox = $('tripRemBox');
  updateTripBar();

  if (!distData.rows || !distData.rows.length) {
    if (remBox) remBox.classList.add('hid');
    el.innerHTML = '<div class="st">Список поїздки ще не сформовано.<br>Натисніть «Закінчити введення» у вкладках «Товар» та «Люди», а потім — «Відправити».</div>';
    return;
  }

  const surplusMap = getSurplusMap();
  const remItems = Object.values(surplusMap).filter(x => x.rem > 0);

  if (remBox) {
    if (!isDF && remItems.length > 0) {
      remBox.innerHTML = '<div class="rem-title">Залишок (нерозподілено):</div>' +
        '<div class="rem-chips">' + remItems.map(x => '<span class="rem-chip">' + x.name + ': ' + x.rem + ' шт.</span>').join('') + '</div>';
      remBox.classList.remove('hid');
    } else {
      remBox.classList.add('hid');
    }
  }

  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;

  el.innerHTML = distData.rows.map((row, rIdx) => {
    const numVal = (row[0] !== "" && row[0] !== null && row[0] !== undefined) ? row[0] : (rIdx + 1);
    const nameVal = (row[1] !== "" && row[1] !== null && row[1] !== undefined) ? String(row[1]) : 'Без імені';
    const totalW = hasTotalW ? (Number(row[lastIdx]) || 0) : 0;
    const isCollapsed = !!collapsedRows[rIdx];

    let gridHtml = '';
    for (let i = 2; i < endIdx; i += 2) {
      const cnt = Number(row[i]) || 0;
      const wt = Number(row[i + 1]) || 0;
      const info = surplusMap[i] || { name: 'Товар', rem: 0 };

      if (isDF && cnt === 0) continue;
      if (!isDF && cnt === 0 && info.rem === 0) continue;

      const wtText = wt > 0 ? ' (' + wt + ' кг)' : '';
      const pmHtml = !isDF
        ? '<div class="pm-btns">' +
            '<button class="pm-btn" onclick="adjTrip(' + rIdx + ',' + i + ',-1)"' + (cnt <= 0 ? ' disabled' : '') + '>−</button>' +
            '<button class="pm-btn" onclick="adjTrip(' + rIdx + ',' + i + ',1)"' + (info.rem <= 0 ? ' disabled' : '') + '>+</button>' +
          '</div>'
        : '';

      gridHtml += '<div class="t-cell">' +
        '<span class="t-lbl">' + info.name + '</span>' +
        '<div class="pm-row"><span class="t-val">' + cnt + ' шт.' + wtText + '</span>' + pmHtml + '</div>' +
      '</div>';
    }

    const totalBadge = hasTotalW ? '<span class="qty">~' + totalW + ' кг<span class="t-arrow">▼</span></span>' : '<span class="t-arrow">▼</span>';

    return '<div class="t-card' + (isCollapsed ? ' collapsed' : '') + '">' +
      '<div class="t-head clickable" onclick="toggleTripCard(' + rIdx + ')"><div class="t-head-l"><span class="t-badge">' + numVal + '</span><span class="t-title">' + nameVal + '</span></div>' + totalBadge + '</div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '<div class="t-lbl t-empty">Немає розподілених товарів</div>') +
    '</div>';
  }).join('');
}
