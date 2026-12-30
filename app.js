let fullMatrix = [];
let blockStartIdx = 0;
let blockEndIdx = -1;
let closedTripDate = '';

const $ = id => document.getElementById(id);

function toggleUserMenu(e) {
  if (e) e.stopPropagation();
  const dd = $('userDropdown');
  if (dd) dd.classList.toggle('hid');
}

document.addEventListener('click', () => {
  const dd = $('userDropdown');
  if (dd && !dd.classList.contains('hid')) {
    dd.classList.add('hid');
  }
});

function capFirst(str) {
  const s = String(str || '');
  return s.length > 0 ? (s.charAt(0).toUpperCase() + s.slice(1)) : '';
}

function attachAutoCap(inputEl, onAfter) {
  if (!inputEl) return;
  inputEl.addEventListener('input', function() {
    const pos = this.selectionStart;
    const val = this.value;
    const capped = capFirst(val);
    if (val !== capped) {
      this.value = capped;
      this.setSelectionRange(pos, pos);
    }
    if (onAfter) onAfter();
  });
}

function buildBlockMatrixFromTrip(trip) {
  const goods = trip.goods || [];
  const people = trip.people || [];
  const colsCount = Math.max(2, goods.length + 2);

  const r1 = new Array(colsCount).fill('');
  const r2 = new Array(colsCount).fill('');
  const r3 = new Array(colsCount).fill('');
  r3[1] = 'Загальна кількість';

  goods.forEach((g, idx) => {
    const c = idx + 2;
    r1[c] = idx + 1;
    r2[c] = g.rawName || g.name;
    r3[c] = Number(g.qty) || 0;
  });

  const personRows = people.map((p, pIdx) => {
    const row = new Array(colsCount).fill(0);
    row[0] = pIdx + 1;
    row[1] = p.name;
    goods.forEach((g, gIdx) => {
      const c = gIdx + 2;
      const qtyV = Number((p.assigned && p.assigned[g.id]) || 0);
      const lossV = Number((p.losses && p.losses[g.id]) || 0);
      row[c] = (trip.isFinalized && lossV > 0) ? (qtyV + ' (' + lossV + ')') : qtyV;
    });
    return row;
  });

  const lossRow = new Array(colsCount).fill(0); lossRow[0] = ''; lossRow[1] = 'Втрачено';
  const stockRow = new Array(colsCount).fill(0); stockRow[0] = ''; stockRow[1] = 'Склад';

  goods.forEach((g, gIdx) => {
    const c = gIdx + 2;
    let colLoss = 0;
    people.forEach(p => { colLoss += Number((p.losses && p.losses[g.id]) || 0); });
    colLoss = Math.min(Number(g.qty) || 0, colLoss);
    lossRow[c] = colLoss;
    stockRow[c] = Math.max(0, (Number(g.qty) || 0) - colLoss);
  });

  const rows = [r1, r2, r3].concat(personRows).concat([lossRow, stockRow]);
  if (trip.closedDate) {
    const dateRow = new Array(colsCount).fill('');
    dateRow[0] = trip.closedDate;
    rows.push(dateRow);
  }
  return rows;
}

function rebuildFullMatrix() {
  fullMatrix = [];
  allTripsDocs.forEach((t, idx) => {
    if (idx > 0) fullMatrix.push(['', '']);
    fullMatrix = fullMatrix.concat(buildBlockMatrixFromTrip(t));
  });
}

function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
function scrollToBottom() { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); }

let scrollTick = false;
function updateScrollBtn() {
  const downBtn = $('scrollDownBtn');
  const upBtn = $('scrollUpBtn');
  const midBtn = $('toggleAllBtn');

  if (!auth || !auth.currentUser) {
    if (downBtn) downBtn.classList.add('hid');
    if (upBtn) upBtn.classList.add('hid');
    if (midBtn) midBtn.classList.add('hid');
    return;
  }

  const distToBottom = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
  if (downBtn) downBtn.classList.toggle('hid', distToBottom < 140);
  if (upBtn) upBtn.classList.toggle('hid', window.scrollY < 140);

  if (midBtn) {
    const isTripTab = (localStorage.getItem('activeTab') === 'trip');
    const inHistList = (typeof isHistoryMode !== 'undefined' && isHistoryMode && selectedHistoryIdx === null);
    const hasPeople = (typeof peopleList !== 'undefined' && peopleList.length > 0);
    midBtn.classList.toggle('hid', !isTripTab || inHistList || !hasPeople);
  }
}

window.addEventListener('scroll', () => {
  if (!scrollTick) {
    requestAnimationFrame(() => {
      updateScrollBtn();
      scrollTick = false;
    });
    scrollTick = true;
  }
}, { passive: true });
window.addEventListener('resize', updateScrollBtn, { passive: true });

function parseCellData(raw) {
  if (typeof raw === 'number') return { qty: raw, loss: 0 };
  const str = String(raw || '').trim();
  const m = str.match(/^(\d+)\s*\((\d+)\)$/);
  if (m) return { qty: Number(m[1]), loss: Number(m[2]) };
  const num = Number(str);
  return { qty: isNaN(num) ? 0 : num, loss: 0 };
}

function switchTab(tab) {
  if (!auth.currentUser) return;
  localStorage.setItem('activeTab', tab);
  $('tabGoods').classList.toggle('active', tab === 'goods');
  $('tabPeople').classList.toggle('active', tab === 'people');
  $('tabTrip').classList.toggle('active', tab === 'trip');
  $('goodsView').classList.toggle('hid', tab !== 'goods');
  $('peopleView').classList.toggle('hid', tab !== 'people');
  $('tripView').classList.toggle('hid', tab !== 'trip');
  $('bottomBar').classList.toggle('hid', tab !== 'goods');
  $('peopleBottomBar').classList.toggle('hid', tab !== 'people');
  if (typeof updateTripBar === 'function') updateTripBar();
  requestAnimationFrame(updateScrollBtn);
}

function findActiveBlockBounds() {
  blockStartIdx = 0;
  blockEndIdx = fullMatrix.length - 1;
  closedTripDate = '';
  if (!fullMatrix.length) return;

  for (let i = fullMatrix.length - 1; i >= 0; i--) {
    if (String(fullMatrix[i][1] || '').trim() === 'Загальна кількість') {
      blockStartIdx = Math.max(0, i - 2);
      break;
    }
  }

  for (let j = blockStartIdx; j < fullMatrix.length; j++) {
    if (String(fullMatrix[j][1] || '').trim() === 'Склад') {
      blockEndIdx = j;
      if (j + 1 < fullMatrix.length) {
        const dt = String(fullMatrix[j + 1][0] || '').trim();
        if (dt) closedTripDate = dt;
      }
      break;
    }
  }
}

function checkReadyToSend() {
  const locked = !!closedTripDate;
  const ready = !locked && (typeof isGF !== 'undefined' && isGF) && (typeof isPF !== 'undefined' && isPF);
  if ($('sendBtn1')) $('sendBtn1').classList.toggle('hid', !ready);
  if ($('sendBtn2')) $('sendBtn2').classList.toggle('hid', !ready);
  if ($('gEditBtn')) $('gEditBtn').classList.toggle('hid', locked);
  if ($('pEditBtn')) $('pEditBtn').classList.toggle('hid', locked);
}
