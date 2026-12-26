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
      const qty = parseCellData(fullMatrix[p.rowIdx][c]).qty;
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

  // Підсумкова картка "Склад" із колонками "Мінус" (втрати) та "Залишок"
  let stockGrid = '';
  goodsList.forEach(g => {
    const lossCnt = Number(totalsMap[g.colIdx]) || 0;
    const stockCnt = Math.max(0, g.qty - lossCnt);
    if (lossCnt === 0 && stockCnt === 0) return;

    stockGrid += '<div class="t-cell">' +
      '<span class="t-lbl">' + g.name + '</span>' +
      '<div class="pm-row">' +
        '<div class="col-grp" style="margin-right:10px"><span class="sub-lbl">Мінус</span><span class="t-fact' + (lossCnt > 0 ? ' loss' : '') + '">' + lossCnt + '</span></div>' +
        '<div class="col-grp"><span class="sub-lbl">Залишок</span><span class="t-fact">' + stockCnt + '</span></div>' +
      '</div>' +
    '</div>';
  });

  const stockCard = '<div class="t-card stock-card">' +
    '<div class="t-head"><div class="t-head-l"><span class="t-badge">' + (peopleList.length + 1) + '</span><span class="t-title">Склад</span></div></div>' +
    (stockGrid ? '<div class="t-grid">' + stockGrid + '</div>' : '<div class="t-lbl t-empty">На складі порожньо</div>') +
  '</div>';

  el.innerHTML = cardsHtml + stockCard;
}
