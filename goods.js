const HOST = ['script', 'google', 'com'].join('.');
const URL = 'https://' + HOST + '/macros/s/AKfycbz9fEjJ8o42xzd3EJBv7kE-b3V2R7XWQN2-9nfbQcNn9MHuUqq23jQrr305p5Goa9ML/exec';

let fullMatrix = [];
let blockStartIdx = 0;
let blockEndIdx = -1;
let closedTripDate = '';

let goodsList = [];
let editGoodCol = null, pTimerG = null;
let isGF = localStorage.getItem('inF') === 'true';
const $ = id => document.getElementById(id);

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToBottom() {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
}

function updateScrollBtn() {
  const downBtn = $('scrollDownBtn');
  const upBtn = $('scrollUpBtn');
  const midBtn = $('toggleAllBtn');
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

window.addEventListener('scroll', updateScrollBtn, { passive: true });
window.addEventListener('resize', updateScrollBtn);

function parseCellData(raw) {
  if (typeof raw === 'number') return { qty: raw, loss: 0 };
  const str = String(raw || '').trim();
  const m = str.match(/^(\d+)\s*\((\d+)\)$/);
  if (m) return { qty: Number(m[1]), loss: Number(m[2]) };
  const num = Number(str);
  return { qty: isNaN(num) ? 0 : num, loss: 0 };
}

function switchTab(tab) {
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
  setTimeout(updateScrollBtn, 60);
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
  const ready = !locked && isGF && (typeof isPF !== 'undefined' && isPF);
  if ($('sendBtn1')) $('sendBtn1').classList.toggle('hid', !ready);
  if ($('sendBtn2')) $('sendBtn2').classList.toggle('hid', !ready);
  if ($('gEditBtn')) $('gEditBtn').classList.toggle('hid', locked);
  if ($('pEditBtn')) $('pEditBtn').classList.toggle('hid', locked);
}

function uiGoods() {
  const locked = !!closedTripDate;
  const s = !locked && !isGF;
  if (!s && editGoodCol) cancelEdGood();
  $('fBox').classList.toggle('hid', !s);
  $('finBtn').classList.toggle('hid', !s);
  $('tBox').classList.toggle('hid', s);
  document.querySelectorAll('#list .del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) {
    if ($('tSum')) $('tSum').innerText = goodsList.length;
    const totalUnits = goodsList.reduce((acc, g) => acc + (Number(g.qty) || 0), 0);
    if ($('tUnits')) $('tUnits').innerText = totalUnits;
  }
  checkReadyToSend();
  setTimeout(updateScrollBtn, 60);
}

function finGoods() {
  isGF = true;
  localStorage.setItem('inF', 'true');
  if (typeof isPF !== 'undefined') {
    isPF = true;
    localStorage.setItem('inPF', 'true');
    if (typeof uiPeople === 'function') uiPeople();
  }
  uiGoods();
}

function resGoods() {
  if (closedTripDate) return;
  isGF = false;
  localStorage.setItem('inF', 'false');
  if (typeof isPF !== 'undefined') {
    isPF = false;
    localStorage.setItem('inPF', 'false');
    if (typeof uiPeople === 'function') uiPeople();
  }
  uiGoods();
}

function startPressG(idx, el) {
  if (isGF || closedTripDate) return;
  clearTimeout(pTimerG);
  pTimerG = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); selectGood(idx, el); }, 1000);
}
function cancelPressG() { clearTimeout(pTimerG); }

function selectGood(idx, el) {
  const g = goodsList[idx]; if (!g) return;
  editGoodCol = g.col;
  $('nIn').value = g.name;
  $('qIn').value = g.qty;
  document.querySelectorAll('#list .card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('fBox').classList.add('ed');
  $('aBtn').innerText = 'Зберегти зміни';
  $('aBtn').classList.add('sv');
  $('cBtn').classList.remove('hid');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdGood() {
  editGoodCol = null;
  $('nIn').value = '';
  $('qIn').value = '';
  document.querySelectorAll('#list .card').forEach(c => c.classList.remove('sel'));
  $('fBox').classList.remove('ed');
  $('aBtn').innerText = 'Додати';
  $('aBtn').classList.remove('sv');
  $('cBtn').classList.add('hid');
}

function parseMatrixGoods() {
  goodsList = [];
  if (fullMatrix.length <= blockStartIdx + 2) return;
  const rowNums = fullMatrix[blockStartIdx] || [];
  const rowNames = fullMatrix[blockStartIdx + 1] || [];
  const rowQtys = fullMatrix[blockStartIdx + 2] || [];
  for (let c = 2; c < rowNames.length; c++) {
    const nm = String(rowNames[c] || '').trim();
    if (!nm) continue;
    goodsList.push({
      col: c + 1,
      colIdx: c,
      num: rowNums[c] || (c - 1),
      name: nm,
      qty: Number(rowQtys[c]) || 0
    });
  }
}

function renderGoods() {
  parseMatrixGoods();
  if (!goodsList.length) { $('list').innerHTML = '<div class="st">Немає товарів</div>'; uiGoods(); return; }
  const h = (isGF || closedTripDate) ? 'hid' : '';
  $('list').innerHTML = goodsList.map((g, i) => {
    return '<div class="card" onmousedown="startPressG(' + i + ',this)" onmouseup="cancelPressG()" onmouseleave="cancelPressG()" ontouchstart="startPressG(' + i + ',this)" ontouchend="cancelPressG()" ontouchmove="cancelPressG()">' +
      '<div class="cl"><div class="num">' + g.num + '.</div><div class="nm">' + g.name + '</div></div>' +
      '<div class="cr"><div class="qty">' + g.qty + '</div><button class="del ' + h + '" onclick="delGood(' + g.col + ',\'' + g.name.replace(/'/g, "\\'") + '\')">✕</button></div>' +
    '</div>';
  }).join('');
  uiGoods();
}

async function saveGood() {
  if (isGF || closedTripDate) return;
  const nm = $('nIn').value.trim(), q = $('qIn').value.trim(), b = $('aBtn');
  if (!nm || q === '') return alert('Заповніть назву та кількість!');
  b.disabled = true; b.innerText = 'Збереження...';
  const payload = editGoodCol
    ? { action: 'editGood', col: editGoodCol, name: nm, qty: Number(q) }
    : { action: 'addGood', name: nm, qty: Number(q) };
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    cancelEdGood();
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    alert('Помилка збереження');
    b.disabled = false;
    b.innerText = editGoodCol ? 'Зберегти зміни' : 'Додати';
  }
}

async function delGood(col, nm) {
  if (isGF || closedTripDate || !confirm('Видалити товар «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'deleteGood', col: col }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка видалення'); }
}

async function loadAll() {
  try {
    const r = await fetch(URL);
    const data = await r.json();
    fullMatrix = data.matrix || [];
    findActiveBlockBounds();
    renderGoods();
    if (typeof renderPeople === 'function') renderPeople();
    if (typeof renderTrip === 'function') renderTrip();
    setTimeout(updateScrollBtn, 100);
  } catch (e) {
    $('list').innerHTML = '<div class="st">Помилка завантаження</div>';
    $('peopleList').innerHTML = '<div class="st">Помилка завантаження</div>';
    $('tripList').innerHTML = '<div class="st">Помилка завантаження</div>';
  }
}

switchTab(localStorage.getItem('activeTab') || 'goods');
uiGoods();
loadAll();
