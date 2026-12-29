// Допоміжна функція: розбиває загальну кількість товару на неподільні пакети (ростовки + залишок)
function buildGoodPacks(qty, rostovka) {
  const packs = [];
  let rem = qty;
  const packSize = (rostovka && rostovka > 1) ? rostovka : 1;
  while (rem > 0) {
    const take = Math.min(packSize, rem);
    packs.push(take);
    rem -= take;
  }
  return packs;
}

async function distributeAndSend() {
  if (closedTripDate) return;
  if (!goodsList.length || !peopleList.length) return alert('Перевірте наявність товарів та людей!');

  const activeIndices = [];
  peopleList.forEach((p, idx) => {
    if (typeof isPersonChecked !== 'function' || isPersonChecked(p.name)) {
      activeIndices.push(idx);
    }
  });

  if (!activeIndices.length) return alert('Оберіть хоча б одну людину галочкою!');
  if (!confirm('Сформувати розподіл товарів по обраних людях (' + activeIndices.length + ') і записати в таблицю?')) return;

  const b1 = $('sendBtn1'), b2 = $('sendBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Розрахунок...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Розрахунок...'; }

  const N = activeIndices.length;
  const colsCount = Math.max(2, ...goodsList.map(g => g.colIdx + 1));

  const r1 = new Array(colsCount).fill('');
  const r2 = new Array(colsCount).fill('');
  const r3 = new Array(colsCount).fill('');
  r3[1] = 'Загальна кількість';

  goodsList.forEach((g, idx) => {
    r1[g.colIdx] = idx + 1;
    r2[g.colIdx] = g.rawName || g.name;
    r3[g.colIdx] = g.qty;
  });

  const personRows = peopleList.map((p, idx) => {
    const row = new Array(colsCount).fill(0);
    row[0] = idx + 1;
    row[1] = p.name;
    return row;
  });

  if (goodsMode === 'weight') {
    // РЕЖИМ 1: Балансування за вагою з урахуванням цілих ростовок
    const currentWeights = new Array(N).fill(0);
    const sortedByWeight = [...goodsList].sort((a, b) => {
      const wa = (a.weight || 0) * ((a.rostovka > 1) ? a.rostovka : 1);
      const wb = (b.weight || 0) * ((b.rostovka > 1) ? b.rostovka : 1);
      return wb - wa;
    });

    sortedByWeight.forEach(g => {
      const w = g.weight || 0;
      const packs = buildGoodPacks(g.qty, g.rostovka);

      packs.forEach(packQty => {
        let minW = Infinity;
        for (let a = 0; a < N; a++) {
          if (currentWeights[a] < minW) minW = currentWeights[a];
        }
        const candidates = [];
        for (let a = 0; a < N; a++) {
          if (Math.abs(currentWeights[a] - minW) < 0.0001) candidates.push(a);
        }
        const chosenActive = candidates[Math.floor(Math.random() * candidates.length)];
        personRows[activeIndices[chosenActive]][g.colIdx] += packQty;
        currentWeights[chosenActive] += w * packQty;
      });
    });

  } else if (goodsMode === 'size') {
    // РЕЖИМ 2: Розподіл за розміром (L -> S -> M) з урахуванням цілих ростовок
    const sizeScore = { L: 3, S: 1, M: 2 };
    const sizeOrder = { L: 1, S: 2, M: 3 };
    const currentLoad = new Array(N).fill(0);
    const hasL = new Array(N).fill(0);

    const sortedBySize = [...goodsList].sort((a, b) => (sizeOrder[a.size] || 3) - (sizeOrder[b.size] || 3));

    sortedBySize.forEach(g => {
      const sz = g.size || 'S';
      const unitScore = sizeScore[sz] || 1;
      const packs = buildGoodPacks(g.qty, g.rostovka);

      packs.forEach(packQty => {
        let candidates = [];

        if (sz === 'S') {
          let minLoadWithL = Infinity;
          for (let a = 0; a < N; a++) {
            if (hasL[a] > 0 && currentLoad[a] < minLoadWithL) minLoadWithL = currentLoad[a];
          }
          if (minLoadWithL < Infinity) {
            for (let a = 0; a < N; a++) {
              if (hasL[a] > 0 && currentLoad[a] === minLoadWithL) candidates.push(a);
            }
          }
        }

        if (!candidates.length) {
          let minLoad = Infinity;
          for (let a = 0; a < N; a++) {
            if (currentLoad[a] < minLoad) minLoad = currentLoad[a];
          }
          for (let a = 0; a < N; a++) {
            if (currentLoad[a] === minLoad) candidates.push(a);
          }
        }

        const chosenActive = candidates[Math.floor(Math.random() * candidates.length)];
        personRows[activeIndices[chosenActive]][g.colIdx] += packQty;
        currentLoad[chosenActive] += unitScore * packQty;
        if (sz === 'L') hasL[chosenActive] += packQty;
      });
    });

  } else {
    // РЕЖИМ 3: Звичайний розподіл (ростовки йдуть цілком одній людині, решта — рівномірно)
    const hasAnyRostovka = goodsList.some(g => g.rostovka && g.rostovka > 1);

    if (hasAnyRostovka) {
      const currentTotals = new Array(N).fill(0);
      // Спочатку роздаємо великі ростовки, потім дрібніші товари
      const sortedGoods = [...goodsList].sort((a, b) => {
        const pa = (a.rostovka > 1) ? a.rostovka : 1;
        const pb = (b.rostovka > 1) ? b.rostovka : 1;
        if (pb !== pa) return pb - pa;
        return b.qty - a.qty;
      });

      sortedGoods.forEach(g => {
        const packs = buildGoodPacks(g.qty, g.rostovka);
        packs.forEach(packQty => {
          let minLoad = Infinity;
          for (let a = 0; a < N; a++) {
            if (currentTotals[a] < minLoad) minLoad = currentTotals[a];
          }
          const candidates = [];
          for (let a = 0; a < N; a++) {
            if (currentTotals[a] === minLoad) candidates.push(a);
          }
          const chosenActive = candidates[Math.floor(Math.random() * candidates.length)];
          personRows[activeIndices[chosenActive]][g.colIdx] += packQty;
          currentTotals[chosenActive] += packQty;
        });
      });

    } else {
      // Класичний рівномірний розподіл без ростовок (відповідальний має пріоритет квоти)
      const totalAllItems = goodsList.reduce((acc, g) => acc + g.qty, 0);
      const baseTotal = Math.floor(totalAllItems / N);
      let extraPeople = totalAllItems % N;

      const targetTotals = new Array(N).fill(baseTotal);
      if (extraPeople > 0) {
        targetTotals[0] += 1;
        extraPeople -= 1;
        const otherIndices = [];
        for (let p = 1; p < N; p++) otherIndices.push(p);
        for (let i = otherIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [otherIndices[i], otherIndices[j]] = [otherIndices[j], otherIndices[i]];
        }
        for (let k = 0; k < extraPeople; k++) {
          targetTotals[otherIndices[k]] += 1;
        }
      }

      const currentTotals = new Array(N).fill(0);
      const sortedGoods = [...goodsList].sort((a, b) => b.qty - a.qty);

      sortedGoods.forEach(g => {
        const base = Math.floor(g.qty / N);
        let rem = g.qty % N;

        for (let a = 0; a < N; a++) {
          const realIdx = activeIndices[a];
          personRows[realIdx][g.colIdx] = base;
          currentTotals[a] += base;
        }

        const usedForThisGood = new Set();
        while (rem > 0) {
          let candidates = [];
          for (let a = 0; a < N; a++) {
            if (!usedForThisGood.has(a) && currentTotals[a] < targetTotals[a]) {
              candidates.push(a);
            }
          }
          if (!candidates.length) {
            for (let a = 0; a < N; a++) {
              if (!usedForThisGood.has(a)) candidates.push(a);
            }
          }
          let maxDeficit = -Infinity;
          candidates.forEach(a => {
            const def = targetTotals[a] - currentTotals[a];
            if (def > maxDeficit) maxDeficit = def;
          });
          const bestCandidates = candidates.filter(a => (targetTotals[a] - currentTotals[a]) === maxDeficit);
          const chosenActive = bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
          const realChosenIdx = activeIndices[chosenActive];

          personRows[realChosenIdx][g.colIdx] += 1;
          currentTotals[chosenActive] += 1;
          usedForThisGood.add(chosenActive);
          rem -= 1;
        }
      });
    }
  }

  const lossRow = new Array(colsCount).fill(0); lossRow[0] = ''; lossRow[1] = 'Втрачено';
  const stockRow = new Array(colsCount).fill(0); stockRow[0] = ''; stockRow[1] = 'Склад';
  goodsList.forEach(g => { stockRow[g.colIdx] = g.qty; });

  const blockMatrix = [r1, r2, r3].concat(personRows).concat([lossRow, stockRow]);

  try {
    await fetch(URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveMatrix', matrix: blockMatrix, mode: goodsMode, goodsMeta: goodsList })
    });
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
