let distData = { headers: [], rows: [] };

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
    localStorage.setItem('activeTab', 'trip');
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка під час відправки розподілу');
    if (b1) { b1.disabled = false; b1.innerText = 'Відправити'; }
    if (b2) { b2.disabled = false; b2.innerText = 'Відправити'; }
  }
}

function renderTrip() {
  const el = $('tripList');
  if (!distData.rows || !distData.rows.length) {
    el.innerHTML = '<div class="st">Список поїздки ще не сформовано.<br>Натисніть «Закінчити введення» у вкладках «Товар» та «Люди», а потім — «Відправити».</div>';
    return;
  }

  const lastIdx = distData.headers.length - 1;
  const hasTotalW = lastIdx >= 2 && String(distData.headers[lastIdx]).toLowerCase().includes('загальна вага');
  const endIdx = hasTotalW ? lastIdx : distData.headers.length;

  el.innerHTML = distData.rows.map((row, rIdx) => {
    const numVal = (row[0] !== "" && row[0] !== null && row[0] !== undefined) ? row[0] : (rIdx + 1);
    const nameVal = (row[1] !== "" && row[1] !== null && row[1] !== undefined) ? String(row[1]) : 'Без імені';
    const totalW = hasTotalW ? (Number(row[lastIdx]) || 0) : 0;

    let gridHtml = '';
    for (let i = 2; i < endIdx; i += 2) {
      const cnt = Number(row[i]) || 0;
      const wt = Number(row[i + 1]) || 0;
      if (cnt === 0) continue;

      const rawHeader = String(distData.headers[i] || ('Товар ' + (i / 2)));
      const cleanName = rawHeader.replace(/\s*\(шт\.?\)\s*$/i, '').trim();
      const wtText = wt > 0 ? ' (' + wt + ' кг)' : '';

      gridHtml += '<div class="t-cell">' +
        '<span class="t-lbl">' + cleanName + '</span>' +
        '<span class="t-val">' + cnt + ' шт.' + wtText + '</span>' +
      '</div>';
    }

    const totalBadge = hasTotalW ? '<span class="qty">~' + totalW + ' кг</span>' : '';

    return '<div class="t-card">' +
      '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + numVal + '</span><span class="t-title">' + nameVal + '</span></div>' + totalBadge + '</div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '<div class="t-lbl">Немає розподілених товарів</div>') +
    '</div>';
  }).join('');
}
