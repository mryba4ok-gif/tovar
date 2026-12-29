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
  if (closedTripDate || !activeTripDoc) return;
  if (!goodsList.length || !peopleList.length) return alert('Перевірте наявність товарів та людей!');

  const activeIndices = [];
  peopleList.forEach((p, idx) => {
    if (typeof isPersonChecked !== 'function' || isPersonChecked(p.name)) {
      activeIndices.push(idx);
    }
  });

  if (!activeIndices.length) return alert('Оберіть хоча б одну людину галочкою!');
  if (!confirm('Сформувати розподіл товарів по обраних людях (' + activeIndices.length + ')?')) return;

  const b1 = $('sendBtn1'), b2 = $('sendBtn2');
  if (b1) { b1.disabled = true; b1.innerText = 'Розрахунок...'; }
  if (b2) { b2.disabled = true; b2.innerText = 'Розрахунок...'; }

  const N = activeIndices.length;
  const assignedMatrix = peopleList.map(() => {
    const obj = {};
    goodsList.forEach(g => { obj[g.id] = 0; });
    return obj;
  });

  if (goodsMode === 'weight') {
    // Покращений розподіл за вагою: баланс кілограмів + вирівнювання кількості одиниць (без пріоритету відповідального)
    const currentWeights = new Array(N).fill(0);
    const currentItems = new Array(N).fill(0);
    const currentPacks = new Array(N).fill(0);

    // Формуємо список усіх неподільних пакетів (ростовок або одиниць) і сортуємо від найважчих до найлегших
    const allPacks = [];
    goodsList.forEach(g => {
      const unitW = Number(g.weight) || 0;
      const packs = buildGoodPacks(g.qty, g.rostovka);
      packs.forEach(packQty => {
        allPacks.push({
          goodId: g.id,
          packQty: packQty,
          packWeight: unitW * packQty
        });
      });
    });

    allPacks.sort((a, b) => {
      if (Math.abs(b.packWeight - a.packWeight) > 0.0001) {
        return b.packWeight - a.packWeight;
      }
      return b.packQty - a.packQty;
    });

    allPacks.forEach(pk => {
      let candidates = [];
      for (let a = 0; a < N; a++) candidates.push(a);

      // 1. Обираємо учасників із найменшою набраною вагою (кг)
      const minW = Math.min(...candidates.map(a => currentWeights[a]));
      candidates = candidates.filter(a => Math.abs(currentWeights[a] - minW) < 0.0001);

      // 2. При рівній вазі (або для товарів 0 кг) обираємо того, у кого менше пакетів у руках
      const minP = Math.min(...candidates.map(a => currentPacks[a]));
      candidates = candidates.filter(a => currentPacks[a] === minP);

      // 3. Далі — того, у кого менше загальних одиниць товару
      const minI = Math.min(...candidates.map(a => currentItems[a]));
      candidates = candidates.filter(a => currentItems[a] === minI);

      const chosenActive = candidates[Math.floor(Math.random() * candidates.length)];
      assignedMatrix[activeIndices[chosenActive]][pk.goodId] += pk.packQty;
      currentWeights[chosenActive] += pk.packWeight;
      currentPacks[chosenActive] += 1;
      currentItems[chosenActive] += pk.packQty;
    });

  } else if (goodsMode === 'size') {
    // Строгий розподіл по категоріях L -> M -> S без пріоритету відповідального
    const sizeOrder = { L: 1, M: 2, S: 3 };
    const sizeScore = { L: 3, M: 2, S: 1 };
    const countBySize = {
      L: new Array(N).fill(0),
      M: new Array(N).fill(0),
      S: new Array(N).fill(0)
    };
    const totalVolume = new Array(N).fill(0);
    const totalItems = new Array(N).fill(0);

    const sortedBySize = [...goodsList].sort((a, b) => {
      const oa = sizeOrder[a.size || 'S'] || 3;
      const ob = sizeOrder[b.size || 'S'] || 3;
      if (oa !== ob) return oa - ob;
      const pa = (a.rostovka > 1) ? a.rostovka : 1;
      const pb = (b.rostovka > 1) ? b.rostovka : 1;
      if (pb !== pa) return pb - pa;
      return b.qty - a.qty;
    });

    sortedBySize.forEach(g => {
      const sz = (g.size && countBySize[g.size]) ? g.size : 'S';
      const volWeight = sizeScore[sz] || 1;
      const packs = buildGoodPacks(g.qty, g.rostovka);

      packs.forEach(packQty => {
        let candidates = [];
        for (let a = 0; a < N; a++) candidates.push(a);

        if (sz === 'L') {
          const minL = Math.min(...candidates.map(a => countBySize.L[a]));
          candidates = candidates.filter(a => countBySize.L[a] === minL);

          const minVol = Math.min(...candidates.map(a => totalVolume[a]));
          candidates = candidates.filter(a => totalVolume[a] === minVol);

        } else if (sz === 'M') {
          const minM = Math.min(...candidates.map(a => countBySize.M[a]));
          candidates = candidates.filter(a => countBySize.M[a] === minM);

          const minL = Math.min(...candidates.map(a => countBySize.L[a]));
          candidates = candidates.filter(a => countBySize.L[a] === minL);

          const minVol = Math.min(...candidates.map(a => totalVolume[a]));
          candidates = candidates.filter(a => totalVolume[a] === minVol);

        } else {
          const minVol = Math.min(...candidates.map(a => totalVolume[a]));
          candidates = candidates.filter(a => totalVolume[a] === minVol);

          const minS = Math.min(...candidates.map(a => countBySize.S[a]));
          candidates = candidates.filter(a => countBySize.S[a] === minS);

          const minItems = Math.min(...candidates.map(a => totalItems[a]));
          candidates = candidates.filter(a => totalItems[a] === minItems);
        }

        const chosenActive = candidates[Math.floor(Math.random() * candidates.length)];
        assignedMatrix[activeIndices[chosenActive]][g.id] += packQty;
        countBySize[sz][chosenActive] += packQty;
        totalVolume[chosenActive] += volWeight * packQty;
        totalItems[chosenActive] += packQty;
      });
    });

  } else {
    const hasAnyRostovka = goodsList.some(g => g.rostovka && g.rostovka > 1);

    if (hasAnyRostovka) {
      const currentTotals = new Array(N).fill(0);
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
          assignedMatrix[activeIndices[chosenActive]][g.id] += packQty;
          currentTotals[chosenActive] += packQty;
        });
      });

    } else {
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
          assignedMatrix[realIdx][g.id] = base;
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

          assignedMatrix[realChosenIdx][g.id] += 1;
          currentTotals[chosenActive] += 1;
          usedForThisGood.add(chosenActive);
          rem -= 1;
        }
      });
    }
  }

  const updatedPeople = (activeTripDoc.people || []).map((p, idx) => ({
    ...p,
    assigned: assignedMatrix[idx] || {},
    losses: {}
  }));

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({
      people: updatedPeople,
      isFinalized: false
    });
    personLosses = {};
    localStorage.removeItem('tripPersonLosses');
    switchTab('trip');
  } catch (e) {
    alert('Помилка збереження розподілу');
  } finally {
    if (b1) { b1.disabled = false; b1.innerText = 'Відправити'; }
    if (b2) { b2.disabled = false; b2.innerText = 'Відправити'; }
  }
}
