function renderTrip() {
  const el = $('tripList');
  const remBox = $('tripRemBox');
  updateTripBar();

  const cleanRows = getCleanDistRows();
  if (!cleanRows.length) {
    if (remBox) remBox.classList.add('hid');
    el.innerHTML = '<div class="st">Список поїздки ще не сформовано.<br>Натисніть «Закінчити введення» у вкладках «Товар» та «Люди», а потім — «Відправити».</div>';
    return;
  }

  syncInitCounts();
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

  const totalLossMap = {};
  let totalLossWeight = 0;

  const cardsHtml = cleanRows.map((row, rIdx) => {
    const numVal = (row[0] !== "" && row[0] !== null && row[0] !== undefined) ? row[0] : (rIdx + 1);
    const nameVal = (row[1] !== "" && row[1] !== null && row[1] !== undefined) ? String(row[1]) : 'Без імені';
    const totalW = hasTotalW ? (Number(row[lastIdx]) || 0) : 0;
    const isCollapsed = !!collapsedRows[rIdx];

    let gridHtml = '';
    const losses = [];

    for (let i = 2; i < endIdx; i += 2) {
      const initVal = (initCounts[rIdx] && initCounts[rIdx][i] !== undefined) ? initCounts[rIdx][i] : (Number(row[i]) || 0);
      const factVal = Number(row[i]) || 0;
      const info = surplusMap[i] || { name: 'Товар', rem: 0, unitW: 0 };

      if (isDF && initVal === 0 && factVal === 0) continue;
      if (!isDF && initVal === 0 && factVal === 0 && info.rem === 0) continue;

      const diff = initVal - factVal;
      if (diff > 0) {
        losses.push(info.name + ' (' + diff + ' шт.)');
        totalLossMap[i] = (totalLossMap[i] || 0) + diff;
        totalLossWeight += diff * (info.unitW || 0);
      }

      const factClass = 't-fact' + (diff > 0 ? ' loss' : '');

      const initHtml = !isDF
        ? '<div class="pm-btns" style="margin-right:8px">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjInit(' + rIdx + ',' + i + ',-1)"' + (initVal <= 0 ? ' disabled' : '') + '>-</button>' +
            '<span class="t-init" style="margin:0 4px">' + initVal + '</span>' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjInit(' + rIdx + ',' + i + ',1)"' + (info.rem <= 0 ? ' disabled' : '') + '>+</button>' +
          '</div>'
        : '<span class="t-init">' + initVal + ' шт.</span>';

      const factHtml = !isDF
        ? '<div class="pm-btns">' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjFact(' + rIdx + ',' + i + ',-1)"' + (factVal <= 0 ? ' disabled' : '') + '>-</button>' +
            '<span class="' + factClass + '" style="min-width:26px">' + factVal + '</span>' +
            '<button class="pm-btn" onclick="event.stopPropagation();adjFact(' + rIdx + ',' + i + ',1)"' + (factVal >= initVal ? ' disabled' : '') + '>+</button>' +
          '</div>'
        : '<span class="' + factClass + '">' + factVal + ' шт.</span>';

      gridHtml += '<div class="t-cell">' +
        '<span class="t-lbl">' + info.name + '</span>' +
        '<div class="pm-row">' + initHtml + factHtml + '</div>' +
      '</div>';
    }

    const hasLoss = losses.length > 0;
    const lossHtml = hasLoss ? '<div class="t-loss-box">Втрачено: ' + losses.join(', ') + '</div>' : '';
    const totalBadge = hasTotalW ? '<span class="qty">~' + totalW + ' кг<span class="t-arrow">v</span></span>' : '<span class="t-arrow">v</span>';

    return '<div class="t-card' + (isCollapsed ? ' collapsed' : '') + (hasLoss ? ' has-loss' : '') + '">' +
      '<div class="t-head clickable" onclick="toggleTripCard(' + rIdx + ')">' +
        '<div class="t-head-l"><span class="t-badge">' + numVal + '</span><span class="t-title">' + nameVal + '</span></div>' +
        totalBadge +
      '</div>' +
      (gridHtml ? '<div class="t-grid">' + gridHtml + '</div>' : '<div class="t-lbl t-empty">Немає розподілених товарів</div>') +
      lossHtml +
    '</div>';
  }).join('');

  // Формуємо підсумковий блок "Втрачено" після останньої людини (16-й пункт)
  let totalLossGrid = '';
  Object.keys(totalLossMap).forEach(k => {
    const colIdx = Number(k);
    const cnt = totalLossMap[colIdx];
    const info = surplusMap[colIdx] || { name: 'Товар' };
    if (cnt > 0) {
      totalLossGrid += '<div class="t-cell">' +
        '<span class="t-lbl">' + info.name + '</span>' +
        '<span class="t-fact loss">' + cnt + ' шт.</span>' +
      '</div>';
    }
  });

  const roundedLossW = Math.round(totalLossWeight * 100) / 100;
  const totalLossCard = '<div class="t-card' + (totalLossGrid ? ' has-loss' : '') + '">' +
    '<div class="t-head">' +
      '<div class="t-head-l"><span class="t-badge">' + (cleanRows.length + 1) + '</span><span class="t-title">Втрачено</span></div>' +
      (hasTotalW ? '<span class="qty">~' + roundedLossW + ' кг</span>' : '') +
    '</div>' +
    (totalLossGrid ? '<div class="t-grid">' + totalLossGrid + '</div>' : '<div class="t-lbl t-empty">Втрат немає</div>') +
  '</div>';

  el.innerHTML = cardsHtml + totalLossCard;
}
