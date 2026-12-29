const HOST = ['script', 'google', 'com'].join('.');
const URL = 'https://' + HOST + '/macros/s/AKfycbz9fEjJ8o42xzd3EJBv7kE-b3V2R7XWQN2-9nfbQcNn9MHuUqq23jQrr305p5Goa9ML/exec';

let fullMatrix = [];
let blockStartIdx = 0;
let blockEndIdx = -1;
let closedTripDate = '';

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
  const ready = !locked && (typeof isGF !== 'undefined' && isGF) && (typeof isPF !== 'undefined' && isPF);
  if ($('sendBtn1')) $('sendBtn1').classList.toggle('hid', !ready);
  if ($('sendBtn2')) $('sendBtn2').classList.toggle('hid', !ready);
  if ($('gEditBtn')) $('gEditBtn').classList.toggle('hid', locked);
  if ($('pEditBtn')) $('pEditBtn').classList.toggle('hid', locked);
}

async function loadAll() {
  try {
    const r = await fetch(URL);
    const data = await r.json();
    fullMatrix = data.matrix || [];
    findActiveBlockBounds();
    if (typeof renderGoods === 'function') renderGoods();
    if (typeof renderPeople === 'function') renderPeople();
    if (typeof renderTrip === 'function') renderTrip();
    setTimeout(updateScrollBtn, 100);
  } catch (e) {
    if ($('list')) $('list').innerHTML = '<div class="st">Помилка завантаження</div>';
    if ($('peopleList')) $('peopleList').innerHTML = '<div class="st">Помилка завантаження</div>';
    if ($('tripList')) $('tripList').innerHTML = '<div class="st">Помилка завантаження</div>';
  }
}
