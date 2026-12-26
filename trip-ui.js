function renderHistoryView() {
  const histEl = $('historyView');
  const trips = parseAllHistoryTrips();

  if (!trips.length) {
    histEl.innerHTML = '<div class="st">Історія поїздок порожня</div>';
    return;
  }

  if (selectedHistoryIdx === null) {
    histEl.innerHTML = trips.map((t, idx) => {
      const statusTxt = t.dateStr ? ('Завершено: ' + t.dateStr) : 'Активна (не завершена)';
      return '<div class="hist-item' + (t.dateStr ? ' closed' : '') + '" onclick="selectHistoryTrip(' + idx + ')">' +
        '<div>' +
          '<div class="hist-title">Поїздка #' + t.index + '</div>' +
          '<div class="hist-sub">' + statusTxt + ' • Людей: ' + t.people.length + ' • Позицій: ' + t.goods.length + '</div>' +
        '</div>' +
        '<span class="qty">Перегляд &gt;</span>' +
      '</div>';
    }).join('');
    return;
  }

  const t = trips[selectedHistoryIdx];
  if (!t) { selectedHistoryIdx = null; renderHistoryView(); return; }

  const backBtn = '<button class="hist-back" onclick="selectHistoryTrip(null)">&lt; До списку всіх поїздок</button>';
  const headerInfo = '<div class="t-card goods-summary-card" style="margin-bottom:10px">' +
    '<div class="t-head"><div class="t-head-l"><span class="t-badge">Поїздка #' + t.index + '</span><span class="t-title">' + (t.dateStr || 'Активна') + '</span></div></div>' +
    '<div class="t-grid">' + t.goods.map(g => '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact">' + g.qty + '</span></div>').join('') + '</div>' +
  '</div>';

  const peopleHtml = t.people.map((p, pIdx) => {
    const isCol = !!histCollapsed[pIdx];
    const itemsHtml = t.goods.map(g => {
      const cnt = Number(p.row[g.colIdx]) || 0;
      if (cnt === 0) return '';
      return '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact">' + cnt + '</span></div>';
    }).join('');

    return '<div class="t-card' + (isCol ? ' collapsed' : '') + '" style="margin-bottom:8px">' +
      '<div class="t-head clickable" onclick="toggleHistCard(' + pIdx + ')">' +
        '<div class="t-head-l"><span class="t-badge">' + p.num + '</span><span class="t-title">' + p.name + '</span></div>' +
        '<span class="t-arrow">v</span>' +
      '</div>' +
      (itemsHtml ? '<div class="t-grid">' + itemsHtml + '</div>' : '<div class="t-lbl t-empty">Немає товарів</div>') +
    '</div>';
  }).join('');

  let lossHtml = '';
  if (t.lossRow) {
    const lCells = t.goods.map(g => {
      const cnt = Number(t.lossRow[g.colIdx]) || 0;
      return cnt > 0 ? '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact loss">' + cnt + '</span></div>' : '';
    }).join('');
    lossHtml = '<div class="t-card' + (lCells ? ' has-loss' : '') + '" style="margin-bottom:8px">' +
      '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + (t.people.length + 1) + '</span><span class="t-title">Втрачено</span></div></div>' +
      (lCells ? '<div class="t-grid">' + lCells + '</div>' : '<div class="t-lbl t-empty">Втрат немає</div>') +
    '</div>';
  }

  let stockHtml = '';
  if (t.stockRow) {
    const sCells = t.goods.map(g => {
      const cnt = Number(t.stockRow[g.colIdx]) || 0;
      return cnt > 0 ? '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact">' + cnt + '</span></div>' : '';
    }).join('');
    stockHtml = '<div class="t-card stock-card">' +
      '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + (t.people.length + 2) + '</span><span class="t-title">Склад</span></div></div>' +
      (sCells ? '<div class="t-grid">' + sCells + '</div>' : '<div class="t-lbl t-empty">На складі порожньо</div>') +
    '</div>';
  }

  histEl.innerHTML = backBtn + headerInfo + peopleHtml + lossHtml + stockHtml;
}

function renderTrip() {
  const el = $('tripList');
  const remBox = $('tripRemBox');
  const histEl = $('historyView');
  updateTripBar();

  if (isHistoryMode) {
    if (remBox) remBox.classList.add('hid');
    if (el) el.classList.add('hid');
    if (histEl) histEl.classList.remove('hid');
    renderHistoryView();
    return;
  }

  if (histEl) histEl.classList.add('hid');
  if (el) el.classList.remove('hid');

  if (!peopleList.length || !goodsList.length) {
    if (remBox) remBox.classList.add('hid');
    el.innerHTML = '<div class="st">Список поїздки порожній.<br>Заповніть вкладки «Товар» і «Люди», натисніть «Закінчити введення», а потім — «Відправити».</div>';
    return;
  }

  const locked = !!closedTripDate;
  const canEdit = !locked && !isDF;
  const remMap = getUnassignedMap();
  const totalsMap = getTotalLossesMap();

  const unassignedGoods = goodsList.filter(g => (remMap[g.colIdx] || 0) > 0);
  if (remBox) {
    if (canEdit && unassignedGoods.length > 0) {
      remBox.innerHTML = '<div class="rem-title">Нерозподілено між людьми:</div>' +
        '<div class="rem-chips">' + unassignedGoods.map(g => '<span class="rem-chip">' + g.name + ': ' + remMap[g.colIdx] + '</span>').join('') + '</div>';
      remBox.classList.remove('hid');
    } else {
      remBox.classList.add('hid');
    }
  }

  const cardsHtml = peopleList.map((p, pIdx) => {
    const isCollapsed = !!collapsedRows[pIdx];
    let gridHtml = '';
    const pLosses = [];

    goodsList.forEach(g => {
      const c = g.colIdx;
      const qty = Number(fullMatrix[p.rowIdx][c]) || 0;
      const rem = remMap[c] || 0;

      if (!canEdit && qty === 0) return;
      if (canEdit && qty === 0 && rem === 0) return;

      const lossVal = getPersonLoss(pIdx, c, qty);
      if (lossVal > 0) pLosses.push(g.name + ' (' + lossVal + ')');

      const qtyCtrl = canEdit
        ? '<div class="pm-btns">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjPersonQty(' + pIdx + ',' + c + ',-1)"' + (qty <= 0 ? ' disabled' : '') + '>-</button>' +
            '<input type="number" class="qty-in" min="0" max="' + (qty + rem) + '" inputmode="numeric" value="' + qty + '" onclick="event.stopPropagation()" onchange="setPersonQty(' + pIdx + ',' + c + ',this.value)">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjPersonQty(' + pIdx + ',' + c + ',1)"' + (rem <= 0 ? ' disabled' : '') + '>+</button>' +
          '</div>'
        : '<span class="t-init">' + qty + '</span>';

      const lossCtrl = canEdit
        ? '<div class="pm-btns">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjPersonLoss(' + pIdx + ',' + c + ',-1)"' + (lossVal <= 0 ? ' disabled' : '') + '>-</button>' +
            '<input type="number" class="loss-in' + (lossVal > 0 ? ' has-val' : '') + '" min="0" max="' + qty + '" inputmode="numeric" value="' + lossVal + '" onclick="event.stopPropagation()" onchange="setPersonLoss(' + pIdx + ',' + c + ',this.value)">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjPersonLoss(' + pIdx + ',' + c + ',1)"' + (lossVal >= qty ? ' disabled' : '') + '>+</button>' +
          '</div>'
        : '<span class="t-fact' + (lossVal > 0 ? ' loss' : '') + '">' + lossVal + '</span>';

      gridHtml += '<div class="t-cell">' +
        '<span class="t-lbl">' + g.name + '</span>' +
        '<div class="pm-row">' +
          '<div class="col-grp" style="margin-right:6px"><span class="sub-lbl">Кількість</span>' + qtyCtrl + '</div>' +
          '<div class="col-grp"><span class="sub-lbl">Втрати</span>' + lossCtrl + '</div>' +
        '</div>' +
      '</div>';
    });

    const hasLoss = pLosses.length > 0;
    const lossBox = hasLoss ? '<div class="t-loss-box">Втрачено: ' + pLosses.join(', ') + '</div>' : '';

    return '<div class="t-card' + (isCollapsed ? ' collapsed' : '') + (hasLoss ? ' has-loss' : '') + '">' +
      '<div class="t-head clickable" onclick="toggleTripCard(' + pIdx + ')">' +
        '<div class="t-head-l"><span class="t-badge">' + p.num + '</span><span class="t-title">' + p.name + '</span></div>' +
        '<span class="t-arrow">v</span>' +
      '</div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '<div class="t-lbl t-empty">Немає розподілених товарів</div>') +
      lossBox +
    '</div>';
  }).join('');

  let lossGrid = '';
  goodsList.forEach(g => {
    const cnt = Number(totalsMap[g.colIdx]) || 0;
    if (cnt > 0) lossGrid += '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact loss">' + cnt + '</span></div>';
  });
  const lossCard = '<div class="t-card' + (lossGrid ? ' has-loss' : '') + '">' +
    '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + (peopleList.length + 1) + '</span><span class="t-title">Втрачено</span></div></div>' +
    (lossGrid ? '<div class="t-grid">' + lossGrid + '</div>' : '<div class="t-lbl t-empty">Втрат немає</div>') +
  '</div>';

  let stockGrid = '';
  goodsList.forEach(g => {
    const lossCnt = Number(totalsMap[g.colIdx]) || 0;
    const stockCnt = Math.max(0, g.qty - lossCnt);
    if (stockCnt > 0) stockGrid += '<div class="t-cell"><span class="t-lbl">' + g.name + '</span><span class="t-fact">' + stockCnt + '</span></div>';
  });
  const stockCard = '<div class="t-card stock-card">' +
    '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + (peopleList.length + 2) + '</span><span class="t-title">Склад</span></div></div>' +
    (stockGrid ? '<div class="t-grid">' + stockGrid + '</div>' : '<div class="t-lbl t-empty">На складі порожньо</div>') +
  '</div>';

  el.innerHTML = cardsHtml + lossCard + stockCard;
}
