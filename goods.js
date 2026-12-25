const URL = 'https://script.google.com/macros/s/AKfycbwo2whdUG5SCBDaKBjIoT51v5ZZZplBMWIE2mw-F74Sg4lTuFBD_CAn6fBoPi5KvZB6gQ/exec';


let items = [], eRow = null, pT = null;
let isF = localStorage.getItem('inF') === 'true';
const $ = id => document.getElementById(id);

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
}

function checkReadyToSend() {
  const ready = isF && (typeof isPF !== 'undefined' && isPF);
  if ($('sendBtn1')) $('sendBtn1').classList.toggle('hid', !ready);
  if ($('sendBtn2')) $('sendBtn2').classList.toggle('hid', !ready);
}

function ui() {
  const s = !isF;
  if (!s && eRow) cancelEd();
  $('fBox').classList.toggle('hid', !s);
  $('finBtn').classList.toggle('hid', !s);
  $('tBox').classList.toggle('hid', s);
  document.querySelectorAll('#list .del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) {
    let q = 0, w = 0;
    items.forEach(r => { const n = Number(r.item) || 0; q += n; w += (Number(r.weight) || 0) * n; });
    $('tSum').innerText = q;
    $('tWt').innerText = w > 0 ? 'Вага: ~' + (Math.round(w * 100) / 100) + ' кг' : '';
  }
  checkReadyToSend();
}

function fin() { isF = true; localStorage.setItem('inF', 'true'); ui(); }
function res() { isF = false; localStorage.setItem('inF', 'false'); ui(); }

function sP(i, el) {
  if (isF) return;
  clearTimeout(pT);
  pT = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); sel(i, el); }, 1000);
}
function cP() { clearTimeout(pT); }

function sel(i, el) {
  const r = items[i]; if (!r) return;
  eRow = r.row || (i + 2);
  $('nIn').value = r.id || ''; $('wIn').value = r.weight || ''; $('qIn').value = r.item || '';
  document.querySelectorAll('#list .card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('fBox').classList.add('ed');
  $('aBtn').innerText = 'Зберегти зміни'; $('aBtn').classList.add('sv');
  $('cBtn').classList.remove('hid');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEd() {
  eRow = null; $('nIn').value = ''; $('wIn').value = ''; $('qIn').value = '';
  document.querySelectorAll('#list .card').forEach(c => c.classList.remove('sel'));
  $('fBox').classList.remove('ed');
  $('aBtn').innerText = 'Додати'; $('aBtn').classList.remove('sv');
  $('cBtn').classList.add('hid');
}

function renderGoods() {
  if (!items.length) { $('list').innerHTML = '<div class="st">Порожньо</div>'; ui(); return; }
  const h = isF ? 'hid' : '';
  $('list').innerHTML = items.map((r, i) => {
    const n = r.num || (i + 1);
    const w = Number(r.weight) > 0 ? '<div class="wt">Вага: ' + r.weight + ' кг</div>' : '';
    const nm = String(r.id || 'Без назви');
    return '<div class="card" onmousedown="sP(' + i + ',this)" onmouseup="cP()" onmouseleave="cP()" ontouchstart="sP(' + i + ',this)" ontouchend="cP()" ontouchmove="cP()">' +
      '<div class="cl"><div class="num">' + n + '.</div><div class="inf"><div class="nm">' + nm + '</div>' + w + '</div></div>' +
      '<div class="cr"><div class="qty">' + (r.item || 0) + '</div><button class="del ' + h + '" onclick="del(' + (r.row || i + 2) + ',\'' + nm.replace(/'/g, "\\'") + '\')">✕</button></div>' +
    '</div>';
  }).join('');
  ui();
}

async function save() {
  if (isF) return;
  const n = $('nIn').value.trim(), w = $('wIn').value.trim(), q = $('qIn').value.trim(), b = $('aBtn');
  if (!n || !q) return alert('Заповніть поля!');
  b.disabled = true; b.innerText = 'Збереження...';
  const d = eRow ? { action: 'edit', row: Number(eRow), id: n, weight: w !== '' ? Number(w) : '', item: Number(q) } : { id: n, weight: w !== '' ? Number(w) : '', item: Number(q) };
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) });
    cancelEd(); setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); b.disabled = false; b.innerText = eRow ? 'Зберегти зміни' : 'Додати'; }
}

async function del(row, nm) {
  if (isF || !confirm('Видалити «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'delete', row: Number(row), id: nm }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); }
}

async function loadAll() {
  try {
    const r = await fetch(URL);
    const data = await r.json();
    items = Array.isArray(data) ? data : (data.items || []);
    peopleData = data.trip || { headers: [], rows: [] };
    distData = data.dist || { headers: [], rows: [] };
    renderGoods();
    if (typeof renderPeople === 'function') renderPeople();
    if (typeof renderTrip === 'function') renderTrip();
  } catch (e) {
    $('list').innerHTML = '<div class="st">Помилка завантаження</div>';
    $('peopleList').innerHTML = '<div class="st">Помилка завантаження</div>';
    $('tripList').innerHTML = '<div class="st">Помилка завантаження</div>';
  }
}

switchTab(localStorage.getItem('activeTab') || 'goods');
ui();
loadAll();
