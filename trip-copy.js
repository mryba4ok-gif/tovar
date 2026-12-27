let stockPressTimer = null;

function startStockPress(histIdx) {
  clearTimeout(stockPressTimer);
  stockPressTimer = setTimeout(() => {
    if (navigator.vibrate) navigator.vibrate(40);
    askCopyStockTable(histIdx);
  }, 1000);
}

function cancelStockPress() {
  clearTimeout(stockPressTimer);
}

function buildStockText(histIdx) {
  let items = [];
  let titleDate = '';

  if (histIdx !== null && histIdx !== undefined) {
    const trips = parseAllHistoryTrips();
    const t = trips[histIdx];
    if (!t) return '';
    titleDate = t.dateStr ? (' (' + t.dateStr + ')') : (' (Поїздка #' + t.index + ')');
    items = t.goods.map(g => {
      const minus = t.lossRow ? (Number(t.lossRow[g.colIdx]) || 0) : 0;
      const rem = t.stockRow ? (Number(t.stockRow[g.colIdx]) || 0) : Math.max(0, g.qty - minus);
      return { name: g.name, minus: minus, rem: rem };
    });
  } else {
    const totalsMap = getTotalLossesMap();
    titleDate = closedTripDate ? (' (' + closedTripDate + ')') : '';
    items = goodsList.map(g => {
      const minus = Number(totalsMap[g.colIdx]) || 0;
      const rem = Math.max(0, g.qty - minus);
      return { name: g.name, minus: minus, rem: rem };
    });
  }

  if (!items.length) return '';

  let maxNameLen = 5;
  items.forEach(it => { if (it.name.length > maxNameLen) maxNameLen = it.name.length; });
  if (maxNameLen > 24) maxNameLen = 24;

  const padR = (s, l) => String(s).slice(0, l).padEnd(l, ' ');
  const padL = (s, l) => String(s).padStart(l, ' ');

  const header = padR('Товар', maxNameLen) + ' | ' + padL('Мін', 3) + ' | ' + padL('Зал', 4);
  const sep = '-'.repeat(maxNameLen) + '-+-----+-----';
  const rows = items.map(it => padR(it.name, maxNameLen) + ' | ' + padL(it.minus, 3) + ' | ' + padL(it.rem, 4));

  return '📦 СКЛАД' + titleDate + '\n```\n' + header + '\n' + sep + '\n' + rows.join('\n') + '\n```';
}

function askCopyStockTable(histIdx) {
  const text = buildStockText(histIdx);
  if (!text) return alert('Склад порожній!');

  const old = $('copyStockModal');
  if (old) old.remove();

  const modal = document.createElement('div');
  modal.id = 'copyStockModal';
  modal.className = 'modal-bg';
  modal.innerHTML = '<div class="modal-card">' +
    '<div class="modal-txt">Скопіювати таблицю «Склад» у буфер обміну для відправки через месенджер?</div>' +
    '<div class="modal-btns">' +
      '<button class="cbtn" style="flex:1" onclick="document.getElementById(\'copyStockModal\').remove()">Скасувати</button>' +
      '<button id="doCopyStockBtn" class="btn" style="flex:1">Копіювати</button>' +
    '</div>' +
  '</div>';

  document.body.appendChild(modal);

  $('doCopyStockBtn').onclick = function() {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, 99999);

    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);

    if (!ok && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }

    modal.remove();
    alert('Скопійовано! Тепер вставте у месенджер.');
  };
}
