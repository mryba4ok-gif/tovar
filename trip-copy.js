let stockPressTimer = null;
let stockTouchMoved = false;

function startStockPress(histIdx) {
  stockTouchMoved = false;
  clearTimeout(stockPressTimer);
  stockPressTimer = setTimeout(() => {
    if (!stockTouchMoved) {
      if (navigator.vibrate) navigator.vibrate(40);
      askCopyStockTable(histIdx);
    }
  }, 800);
}

function moveStockPress() {
  stockTouchMoved = true;
  clearTimeout(stockPressTimer);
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
  if (maxNameLen > 22) maxNameLen = 22;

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

  const canShare = !!navigator.share;
  const shareBtnHtml = canShare
    ? '<button id="doShareStockBtn" class="fin" style="width:100%;padding:11px;font-size:15px">Відправити в месенджер</button>'
    : '';

  const modal = document.createElement('div');
  modal.id = 'copyStockModal';
  modal.className = 'modal-bg';
  modal.innerHTML = '<div class="modal-card">' +
    '<div class="modal-txt">Скопіювати таблицю «Склад» для відправки через месенджер?</div>' +
    '<textarea id="stockPreviewTa" readonly style="width:100%;height:135px;font-family:monospace;font-size:12px;padding:8px;border:1px solid #ddd;border-radius:8px;background:#f8f9fa;resize:none"></textarea>' +
    shareBtnHtml +
    '<div class="modal-btns">' +
      '<button class="cbtn" style="flex:1" onclick="document.getElementById(\'copyStockModal\').remove()">Закрити</button>' +
      '<button id="doCopyStockBtn" class="btn" style="flex:1">Копіювати</button>' +
    '</div>' +
  '</div>';

  document.body.appendChild(modal);
  const ta = $('stockPreviewTa');
  ta.value = text;

  $('doCopyStockBtn').onclick = function() {
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, 99999);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    if (!ok && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    $('doCopyStockBtn').innerText = 'Скопійовано ✓';
    $('doCopyStockBtn').style.background = '#28a745';
    setTimeout(() => { if ($('copyStockModal')) $('copyStockModal').remove(); }, 900);
  };

  if (canShare && $('doShareStockBtn')) {
    $('doShareStockBtn').onclick = function() {
      navigator.share({ text: text }).catch(() => {});
    };
  }
}
