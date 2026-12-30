const HOST = ['script', 'google', 'com'].join('.');
const URL = 'https://' + HOST + '/macros/s/AKfycbz9fEjJ8o42xzd3EJBv7kE-b3V2R7XWQN2-9nfbQcNn9MHuUqq23jQrr305p5Goa9ML/exec';

const firebaseConfig = {
  apiKey: "AIzaSyBIcqG2KiWAnhRDX6CsBJstc4uh0-Rt5xA",
  authDomain: "https://firebaseapp.com",
  projectId: "canbus-cf419",
  storageBucket: "canbus-cf419.firebasestorage.app",
  messagingSenderId: "335906290897",
  appId: "1:335906290897:web:1c2246cad4846fc57319f0"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

let allTripsDocs = [];
let activeTripDoc = null;
let unsubTrips = null;

function normalizePhoneEmail(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) digits = '38' + digits;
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
  if (confirm('Вийти з акаунта?')) auth.signOut();
}

auth.onAuthStateChanged(user => {
  if (user) {
    $('authScreen').classList.add('hid');
    $('mainApp').classList.remove('hid');
    $('userPhoneLabel').innerText = '+' + user.email.replace('@canbus.app', '');
    switchTab(localStorage.getItem('activeTab') || 'goods');
    startFirestoreListener();
  } else {
    if (unsubTrips) { unsubTrips(); unsubTrips = null; }
    $('mainApp').classList.add('hid');
    $('bottomBar').classList.add('hid');
    $('peopleBottomBar').classList.add('hid');
    $('tripDistBar').classList.add('hid');
    if ($('scrollUpBtn')) $('scrollUpBtn').classList.add('hid');
    if ($('toggleAllBtn')) $('toggleAllBtn').classList.add('hid');
    if ($('scrollDownBtn')) $('scrollDownBtn').classList.add('hid');
    $('authScreen').classList.remove('hid');
  }
});

function startFirestoreListener() {
  if (unsubTrips) unsubTrips();
  unsubTrips = db.collection('trips')
    .orderBy('createdAt', 'desc')
    .limit(25)
    .onSnapshot(async snap => {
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

      allTripsDocs = snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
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
              if (p.losses[g.id] > 0) personLosses[pIdx][gIdx + 2] = p.losses[g.id];
            });
          }
        });
      }

      rebuildFullMatrix();
      findActiveBlockBounds();

      if (typeof renderGoods === 'function') renderGoods();
      if (typeof renderPeople === 'function') renderPeople();
      if (typeof renderTrip === 'function') renderTrip();
      requestAnimationFrame(updateScrollBtn);
    }, err => {
      console.error(err);
      if ($('list')) $('list').innerHTML = '<div class="st">Помилка доступу до бази</div>';
    });
}
