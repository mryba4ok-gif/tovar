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
    const pLosses = [];
    let pSum = 0;

    const itemsHtml = t.goods.map(g => {
      const parsed = parseCellData(p.row[g.colIdx]);
      pSum += parsed.qty;
      if (parsed.loss > 0) pLosses.push(g.name + ' (' + parsed.loss + ')');

      return '<div class="t-cell">' +
        '<span class="t-lbl">' + g.name + '</span>' +
        '<div class="pm-row">' +
          '<div class="col-grp" style="margin-right:8px"><span class="sub-lbl">Кількість</span><span class="t-init">' + parsed.qty + '</span></div>' +
          '<div class="col-grp"><span class="sub-lbl">Втрати</span><span class="t-fact' + (parsed.loss > 0 ? ' loss' : '') + '">' + parsed.loss + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');

    const hasLoss = pLosses.length > 0;
    const isFirst = (pIdx === 0 && !hasLoss);
    const lossBox = hasLoss ? '<div class="t-loss-box">Втрачено: ' + pLosses.join(', ') + '</div>' : '';

    return '<div class="t-card' + (isCol ? ' collapsed' : '') + (hasLoss ? ' has-loss' : '') + (isFirst ? ' first-person' : '') + '" style="margin-bottom:8px">' +
      '<div class="t-head clickable" onclick="toggleHistCard(' + pIdx + ')">' +
        '<div class="t-head-l"><span class="t-badge">' + p.num + '</span><span class="t-title">' + p.name + '</span></div>' +
        '<div class="t-head-l"><span class="t-badge">' + pSum + ' шт.</span><span class="t-arrow">v</span></div>' +
      '</div>' +
      (itemsHtml ? '<div class="t-grid">' + itemsHtml + '</div>' : '<div class="t-lbl t-empty">Немає товарів</div>') +
      lossBox +
    '</div>';
  }).join('');

  let stockHtml = '';
  if (t.stockRow || t.lossRow) {
    const sCells = t.goods.map(g => {
      const lossCnt = t.lossRow ? (Number(t.lossRow[g.colIdx]) || 0) : 0;
      const stockCnt = t.stockRow ? (Number(t.stockRow[g.colIdx]) || 0) : Math.max(0, g.qty - lossCnt);

      return '<div class="t-cell">' +
        '<span class="t-lbl">' + g.name + '</span>' +
        '<div class="pm-row">' +
          '<div class="col-grp" style="margin-right:10px"><span class="sub-lbl">Мінус</span><span class="t-fact' + (lossCnt > 0 ? ' loss' : '') + '">' + lossCnt + '</span></div>' +
          '<div class="col-grp"><span class="sub-lbl">Залишок</span><span class="t-fact">' + stockCnt + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');

    stockHtml = '<div class="t-card stock-card" onmousedown="startStockPress(' + selectedHistoryIdx + ')" onmouseup="cancelStockPress()" onmouseleave="cancelStockPress()" ontouchstart="startStockPress(' + selectedHistoryIdx + ')" ontouchend="cancelStockPress()" ontouchmove="moveStockPress()">' +
      '<div class="t-head">' +
        '<div class="t-head-l"><span class="t-badge">' + (t.people.length + 1) + '</span><span class="t-title">Склад</span></div>' +
        '<button class="sb" style="padding:5px 10px;font-size:12px" onclick="event.stopPropagation();askCopyStockTable(' + selectedHistoryIdx + ')">Скопіювати</button>' +
      '</div>' +
      (sCells ? '<div class="t-grid">' + sCells + '</div>' : '<div class="t-lbl t-empty">На складі порожньо</div>') +
    '</div>';
  }

  histEl.innerHTML = backBtn + headerInfo + peopleHtml + stockHtml;
}
