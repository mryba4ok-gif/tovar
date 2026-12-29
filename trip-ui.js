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
        '<div class="rem-chips">' + unassignedGoods.map(g => '<span class="rem-chip">' + g.cleanName + ': ' + remMap[g.colIdx] + '</span>').join('') + '</div>';
      remBox.classList.remove('hid');
    } else {
      remBox.classList.add('hid');
    }
  }

  const cardsHtml = peopleList.map((p, pIdx) => {
    const isCollapsed = !!collapsedRows[pIdx];
    let gridHtml = '';
    const pLosses = [];
    let personSum = 0;
    let personWeight = 0;
    const sizeCounts = { L: 0, M: 0, S: 0 };

    goodsList.forEach(g => {
      const c = g.colIdx;
      const qty = parseCellData(fullMatrix[p.rowIdx][c]).qty;
      const rem = remMap[c] || 0;
      personSum += qty;
      personWeight += qty * (g.weight || 0);
      const gSize = g.size || 'S';
      if (sizeCounts[gSize] !== undefined) {
        sizeCounts[gSize] += qty;
      }

      const lossVal = getPersonLoss(pIdx, c, qty);
      if (lossVal > 0) pLosses.push(g.cleanName + ' (' + lossVal + ')');

      let rostLine = '';
      if (g.rostovka > 1 && qty > 0) {
        const rostText = typeof formatRostovkaText === 'function'
          ? formatRostovkaText(qty, g.rostovka)
          : (Math.floor(qty / g.rostovka) + ' ростовок по ' + g.rostovka + ' од.');
        if (rostText) {
          rostLine = '<div style="margin-top:4px"><span class="t-badge" style="background:#fff3cd;color:#856404;font-size:11px;padding:2px 6px">' + rostText + '</span></div>';
        }
      }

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
        '<div class="t-lbl" style="flex:1;min-width:0"><div>' + g.cleanName + '</div>' + rostLine + '</div>' +
        '<div class="pm-row">' +
          '<div class="col-grp" style="margin-right:6px"><span class="sub-lbl">Кількість</span>' + qtyCtrl + '</div>' +
          '<div class="col-grp"><span class="sub-lbl">Втрати</span>' + lossCtrl + '</div>' +
        '</div>' +
      '</div>';
    });

    const hasLoss = pLosses.length > 0;
    const isFirst = (pIdx === 0 && !hasLoss);
    const respBadge = (pIdx === 0) ? '<span class="resp-tag">Відповідальний</span>' : '';
    const lossBox = hasLoss ? '<div class="t-loss-box">Втрачено: ' + pLosses.join(', ') + '</div>' : '';

    let rightBadgeText = personSum + ' шт.';
    if (goodsMode === 'weight') {
      rightBadgeText = Number(personWeight.toFixed(2)) + ' кг (' + personSum + ' шт.)';
    } else if (goodsMode === 'size') {
      const parts = [];
      if (sizeCounts.L) parts.push(sizeCounts.L + 'L');
      if (sizeCounts.M) parts.push(sizeCounts.M + 'M');
      if (sizeCounts.S) parts.push(sizeCounts.S + 'S');
      rightBadgeText = (parts.length ? parts.join(' ') : '0 шт.');
    }

    return '<div class="t-card' + (isCollapsed ? ' collapsed' : '') + (hasLoss ? ' has-loss' : '') + (isFirst ? ' first-person' : '') + '">' +
      '<div class="t-head clickable" onclick="toggleTripCard(' + pIdx + ')">' +
        '<div class="t-head-l"><span class="t-badge">' + p.num + '</span><span class="t-title">' + p.name + respBadge + '</span></div>' +
        '<div class="t-head-l"><span class="t-badge">' + rightBadgeText + '</span><span class="t-arrow">v</span></div>' +
      '</div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '<div class="t-lbl t-empty">Немає товарів</div>') +
      lossBox +
    '</div>';
  }).join('');

  let stockGrid = '';
  goodsList.forEach(g => {
    const lossCnt = Number(totalsMap[g.colIdx]) || 0;
    const stockCnt = Math.max(0, g.qty - lossCnt);

    stockGrid += '<div class="t-cell">' +
      '<span class="t-lbl">' + g.cleanName + '</span>' +
      '<div class="pm-row">' +
        '<div class="col-grp" style="margin-right:10px"><span class="sub-lbl">Мінус</span><span class="t-fact' + (lossCnt > 0 ? ' loss' : '') + '">' + lossCnt + '</span></div>' +
        '<div class="col-grp"><span class="sub-lbl">Залишок</span><span class="t-fact">' + stockCnt + '</span></div>' +
      '</div>' +
    '</div>';
  });

  const stockCard = '<div class="t-card stock-card" onmousedown="startStockPress(null)" onmouseup="cancelStockPress()" onmouseleave="cancelStockPress()" ontouchstart="startStockPress(null)" ontouchend="cancelStockPress()" ontouchmove="moveStockPress()">' +
    '<div class="t-head">' +
      '<div class="t-head-l"><span class="t-badge">' + (peopleList.length + 1) + '</span><span class="t-title">Склад</span></div>' +
      '<button class="sb" style="padding:5px 10px;font-size:12px" onclick="event.stopPropagation();askCopyStockTable(null)">Скопіювати</button>' +
    '</div>' +
    (stockGrid ? '<div class="t-grid">' + stockGrid + '</div>' : '<div class="t-lbl t-empty">На складі порожньо</div>') +
  '</div>';

  el.innerHTML = cardsHtml + stockCard;
}
