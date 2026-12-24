const URL = 'https://script.google.com/macros/s/AKfycbwo2whdUG5SCBDaKBjIoT51v5ZZZplBMWIE2mw-F74Sg4lTuFBD_CAn6fBoPi5KvZB6gQ/exec';

let items = [], eRow = null, pT = null, clk = 0, cT = null;
let isF = localStorage.getItem('inF') === 'true';
let isS = localStorage.getItem('inS') === 'true';
const $ = id => document.getElementById(id);

function unlock() {
  if (!isS) return;
  clk++;
  if (clk === 1) cT = setTimeout(() => clk = 0, 10000);
  if (clk >= 10) {
    clearTimeout(cT); clk = 0; isS = false; isF = false;
    localStorage.setItem('inS', 'false'); localStorage.setItem('inF', 'false');
    ui(); alert('Розблоковано!');
  }
}

function ui() {
  const s = !isF && !isS;
  if (!s && eRow) cancelEd();
  $('fBox').classList.toggle('hid', !s);
  $('finBtn').classList.toggle('hid', !s);
  $('tBox').classList.toggle('hid', s);
  $('aBtns').classList.toggle('hid', isS);
  $('sBdg').classList.toggle('hid', !isS);
  document.querySelectorAll('.del').forEach(b => b.classList.toggle('hid', !s));
  if (!s) {
    let q = 0, w = 0;
    items.forEach(r => { const n = Number(r.item) || 0; q += n; w += (Number(r.weight) || 0) * n; });
    $('tSum').innerText = q;
    $('tWt').innerText = w > 0 ? 'Вага: ~' + (Math.round(w * 100) / 100) + ' кг' : '';
  }
}

function fin() { isF = true; localStorage.setItem('inF', 'true'); ui(); }
function res() { if (!isS) { isF = false; localStorage.setItem('inF', 'false'); ui(); } }
function snd() { if (confirm('Відправити? Редагування закриється.')) { isS = true; localStorage.setItem('inS', 'true'); ui(); } }

function sP(i, el) {
  if (isF || isS) return;
  clearTimeout(pT);
  pT = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(40); sel(i, el); }, 1000);
}
function cP() { clearTimeout(pT); }

function sel(i, el) {
  const r = items[i]; if (!r) return;
  eRow = r.row || (i + 2);
  $('nIn').value = r.id || ''; $('wIn').value = r.weight || ''; $('qIn').value = r.item || '';
  document.querySelectorAll('.card').forEach(c => c.classList.remove('sel'));
  el.classList.add('sel');
  $('fBox').classList.add('ed');
  $('aBtn').innerText = 'Зберегти зміни'; $('aBtn').classList.add('sv');
  $('cBtn').classList.remove('hid');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEd() {
  eRow = null; $('nIn').value = ''; $('wIn').value = ''; $('qIn').value = '';
  document.querySelectorAll('.card').forEach(c => c.classList.remove('sel'));
  $('fBox').classList.remove('ed');
  $('aBtn').innerText = 'Додати'; $('aBtn').classList.remove('sv');
  $('cBtn').classList.add('hid');
}

async function load() {
  try {
    const r = await fetch(URL); items = await r.json();
    if (!items.length) { $('list').innerHTML = '<div class="st">Порожньо</div>'; ui(); return; }
    const h = (isF || isS) ? 'hid' : '';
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
  } catch (e) { $('list').innerHTML = '<div class="st">Помилка завантаження</div>'; }
}

async function save() {
  if (isS || isF) return;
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
  if (isS || !confirm('Видалити «' + nm + '»?')) return;
  try {
    await fetch(URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'delete', row: Number(row), id: nm }) });
    setTimeout(() => location.reload(), 1500);
  } catch (e) { alert('Помилка'); }
}

ui();
load();
