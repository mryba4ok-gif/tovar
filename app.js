const HOST = ['script', 'google', 'com'].join('.');
const URL = 'https://' + HOST + '/macros/s/AKfycbz9fEjJ8o42xzd3EJBv7kE-b3V2R7XWQN2-9nfbQcNn9MHuUqq23jQrr305p5Goa9ML/exec';

const firebaseConfig = {
  apiKey: "AIzaSyBIcqG2KiWAnhRDX6CsBJstc4uh0-Rt5xA",
  authDomain: "canbus-cf419.firebaseapp.com",
  projectId: "canbus-cf419",
  storageBucket: "canbus-cf419.firebasestorage.app",
  messagingSenderId: "335906290897",
  appId: "1:335906290897:web:1c2246cad4846fc57319f0"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

let allTripsDocs = [];
let activeTripDoc = null;
let unsubTrips = null;

let fullMatrix = [];
let blockStartIdx = 0;
let blockEndIdx = -1;
let closedTripDate = '';

const $ = id => document.getElementById(id);

function normalizePhoneEmail(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = '38' + digits;
  }
  return digits ? (digits + '@canbus.app') : '';
}

async function loginWithPhone() {
  const phoneRaw = $('authPhone').value.trim();
  const pass = $('authPass').value;
  const errBox = $('authErr');
  const btn = $('authLoginBtn');

  errBox.classList.add('hid');
  const email = normalizePhoneEmail(phoneRaw);
  if (!email || !pass) {
    errBox.innerText = 'Введіть номер телефону та пароль';
    errBox.classList.remove('hid');
    return;
  }

  btn.disabled = true;
  btn.innerText = 'Вхід...';
  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (e) {
    errBox.innerText = 'Невірний номер телефону або пароль';
    errBox.classList.remove('hid');
  } finally {
    btn.disabled = false;
    btn.innerText = 'Увійти';
  }
}

function logoutUser() {
  if (confirm('Вийти з акаунта?')) {
    auth.signOut();
  }
}

auth.onAuthStateChanged(user => {
  if (user) {
    $('authScreen').classList.add('hid');
    $('mainApp').classList.remove('hid');
    const phoneDisplay = '+' + user.email.replace('@canbus.app', '');
    $('userPhoneLabel').innerText = phoneDisplay;
    switchTab(localStorage.getItem('activeTab') || 'goods');
    startFirestoreListener();
  } else {
    if (unsubTrips) { unsubTrips(); unsubTrips = null; }
    $('mainApp').classList.add('hid');
    $('bottomBar').classList.add('hid');
    $('peopleBottomBar').classList.add('hid');
    $('tripDistBar').classList.add('hid');
    $('authScreen').classList.remove('hid');
  }
});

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
    people.forEach(p => {
      colLoss += Number((p.losses && p.losses[g.id]) || 0);
    });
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
    const block = buildBlockMatrixFromTrip(t);
    fullMatrix = fullMatrix.concat(block);
  });
}

function startFirestoreListener() {
  if (unsubTrips) unsubTrips();
  unsubTrips = db.collection('trips').orderBy('createdAt', 'asc').onSnapshot(async snap => {
    if (snap.empty) {
      await db.collection('trips').add({
        createdAt: Date.now(),
        goodsMode: 'none',
        goods: [],
        people: [],
        isFinalized: false,
        closedDate: ''
      });
      return;
    }

    allTripsDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    activeTripDoc = allTripsDocs[allTripsDocs.length - 1];

    if (activeTripDoc.goodsMode && typeof goodsMode !== 'undefined') {
      goodsMode = activeTripDoc.goodsMode;
      localStorage.setItem('goodsMode', goodsMode);
    }

    if (typeof isDF !== 'undefined') {
      isDF = !!activeTripDoc.isFinalized;
      localStorage.setItem('inDF', isDF ? 'true' : 'false');
    }

    if (typeof personLosses !== 'undefined') {
      personLosses = {};
      (activeTripDoc.people || []).forEach((p, pIdx) => {
        if (p.losses) {
          personLosses[pIdx] = {};
          (activeTripDoc.goods || []).forEach((g, gIdx) => {
            if (p.losses[g.id] > 0) {
              personLosses[pIdx][gIdx + 2] = p.losses[g.id];
            }
          });
        }
      });
    }

    rebuildFullMatrix();
    findActiveBlockBounds();

    if (typeof renderGoods === 'function') renderGoods();
    if (typeof renderPeople === 'function') renderPeople();
    if (typeof renderTrip === 'function') renderTrip();
    setTimeout(updateScrollBtn, 100);
  }, err => {
    console.error(err);
    if ($('list')) $('list').innerHTML = '<div class="st">Помилка доступу до бази</div>';
  });
}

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
