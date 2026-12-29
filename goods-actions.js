async function saveGood() {
  if (isGF || closedTripDate) return;
  if (!activeTripDoc) return alert('База ще завантажується, зачекайте секунду');
  const nm = capFirst($('nIn').value.trim()), q = $('qIn').value.trim(), b = $('aBtn');
  if (!nm || q === '') return alert('Заповніть назву та кількість!');

  let fullName = nm;
  let weightVal = 0;
  let sizeVal = 'S';
  let rostVal = 0;

  if (goodsMode === 'weight') {
    weightVal = parseFloat($('wIn').value) || 0;
    if (weightVal > 0) fullName += ' {w:' + weightVal + '}';
  } else if (goodsMode === 'size') {
    sizeVal = $('sIn').value || 'S';
    fullName += ' {s:' + sizeVal + '}';
  }

  if ($('rostChk') && $('rostChk').checked && $('rostIn')) {
    rostVal = parseInt($('rostIn').value, 10) || 0;
    if (rostVal > 1) {
      fullName += ' {r:' + rostVal + '}';
    }
  }

  b.disabled = true; b.innerText = 'Збереження...';
  const currentGoods = (activeTripDoc.goods || []).slice();

  if (editGoodCol) {
    const idx = editGoodCol - 3;
    if (currentGoods[idx]) {
      currentGoods[idx] = Object.assign({}, currentGoods[idx], {
        name: nm,
        rawName: fullName,
        qty: Number(q),
        weight: weightVal,
        size: sizeVal,
        rostovka: rostVal
      });
    }
  } else {
    currentGoods.push({
      id: 'g_' + Date.now(),
      name: nm,
      rawName: fullName,
      qty: Number(q),
      weight: weightVal,
      size: sizeVal,
      rostovka: rostVal
    });
  }

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ goods: currentGoods, goodsMode: goodsMode });
    cancelEdGood();
  } catch (e) {
    alert('Помилка збереження: ' + e.message);
  } finally {
    b.disabled = false;
    b.innerText = editGoodCol ? 'Зберегти зміни' : 'Додати';
  }
}

async function delGood(col) {
  if (isGF || closedTripDate || !activeTripDoc) return;
  if (editGoodCol === col) cancelEdGood();
  const idx = col - 3;
  const currentGoods = (activeTripDoc.goods || []).slice();
  const removed = currentGoods.splice(idx, 1)[0];
  const updatedPeople = (activeTripDoc.people || []).map(p => {
    const assigned = Object.assign({}, p.assigned || {});
    const losses = Object.assign({}, p.losses || {});
    if (removed) {
      delete assigned[removed.id];
      delete losses[removed.id];
    }
    return Object.assign({}, p, { assigned: assigned, losses: losses });
  });

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ goods: currentGoods, people: updatedPeople });
  } catch (e) {
    alert('Помилка видалення');
  }
}
