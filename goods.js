let goodsList = [];
let editGoodCol = null, pTimerG = null;
let isGF = localStorage.getItem('inF') === 'true';
let goodsMode = localStorage.getItem('goodsMode') || 'none';

function formatRostovkaText(qty, rostovka) {
  const fullPacks = Math.floor(qty / rostovka);
  const remUnits = qty % rostovka;
  if (fullPacks <= 0) {
    return remUnits > 0 ? ('+' + remUnits + ' од.') : '';
  }
  const mod100 = fullPacks % 100;
  const mod10 = fullPacks % 10;
  let word = 'ростовок';
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) word = 'ростовка';
    else if (mod10 >= 2 && mod10 <= 4) word = 'ростовки';
  }
  return fullPacks + ' ' + word + ' по ' + rostovka + ' од.' + (remUnits > 0 ? ' (+' + remUnits + ' од.)' : '');
}

async function setGoodsMode(mode) {
  if (isGF || closedTripDate) return;
  goodsMode = mode;
  localStorage.setItem('goodsMode', mode);
  updateModeUI();
  renderGoods();
  if (typeof renderTrip === 'function') renderTrip();
  if (activeTripDoc) {
    await db.collection('trips').doc(activeTripDoc.id).update({ goodsMode: mode });
  }
}

function toggleRostovkaUI() {
  const chk = $('rostChk');
  const inp = $('rostIn');
  if (!chk || !inp) return;
  inp.classList.toggle('hid', !chk.checked);
  if (chk.checked && !inp.value) {
    inp.focus();
  }
}

function updateModeUI() {
  if ($('radioNone')) $('radioNone').checked = (goodsMode === 'none');
  if ($('radioWeight')) $('radioWeight').checked = (goodsMode === 'weight');
  if ($('radioSize')) $('radioSize').checked = (goodsMode === 'size');

  if ($('wIn')) $('wIn').classList.toggle('hid', goodsMode !== 'weight');
  if ($('sIn')) $('sIn').classList.toggle('hid', goodsMode !== 'size');
  toggleRostovkaUI();
}

function uiGoods() {
  const locked = !!closedTripDate;
  const s = !locked && !isGF;
  if (!s && editGoodCol) cancelEdGood();
  $('fBox').classList.toggle('hid', !s);
  $('finBtn').classList.toggle('hid', !s);
  $('tBox').classList.toggle('hid', s);
  updateModeUI();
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
  $('nIn').value = g.cleanName;
  $('qIn').value = g.qty;
  if ($('wIn')) $('wIn').value = g.weight || '';
  if ($('sIn')) $('sIn').value = g.size || 'S';

  if ($('rostChk') && $('rostIn')) {
    const hasRost = (g.rostovka && g.rostovka > 1);
    $('rostChk').checked = hasRost;
    $('rostIn').value = hasRost ? g.rostovka : '';
    toggleRostovkaUI();
  }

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
  if ($('wIn')) $('wIn').value = '';
  if ($('sIn')) $('sIn').value = 'S';
  if ($('rostChk')) $('rostChk').checked = false;
  if ($('rostIn')) $('rostIn').value = '';
  toggleRostovkaUI();

  document.querySelectorAll('#list .card').forEach(c => c.classList.remove('sel'));
  $('fBox').classList.remove('ed');
  $('aBtn').innerText = 'Додати';
  $('aBtn').classList.remove('sv');
  $('cBtn').classList.add('hid');
}

function parseGoodMeta(rawName) {
  let cleanName = String(rawName || '').trim();
  let weight = 0;
  let size = 'S';
  let rostovka = 0;

  const wMatch = cleanName.match(/\{w:([\d.]+)\}/i);
  if (wMatch) {
    weight = parseFloat(wMatch[1]) || 0;
    cleanName = cleanName.replace(wMatch[0], '').trim();
  }
  const sMatch = cleanName.match(/\{s:(S|M|L)\}/i);
  if (sMatch) {
    size = sMatch[1].toUpperCase();
    cleanName = cleanName.replace(sMatch[0], '').trim();
  }
  const rMatch = cleanName.match(/\{r:(\d+)\}/i);
  if (rMatch) {
    rostovka = parseInt(rMatch[1], 10) || 0;
    cleanName = cleanName.replace(rMatch[0], '').trim();
  }
  return { cleanName, weight, size, rostovka };
}

function parseMatrixGoods() {
  goodsList = [];
  if (!activeTripDoc || !activeTripDoc.goods) return;
  activeTripDoc.goods.forEach((g, idx) => {
    const meta = parseGoodMeta(g.rawName || g.name);
    goodsList.push({
      id: g.id,
      col: idx + 3,
      colIdx: idx + 2,
      num: idx + 1,
      name: meta.cleanName,
      cleanName: meta.cleanName,
      rawName: g.rawName || g.name,
      qty: Number(g.qty) || 0,
      weight: g.weight !== undefined ? Number(g.weight) : meta.weight,
      size: g.size || meta.size,
      rostovka: g.rostovka !== undefined ? Number(g.rostovka) : meta.rostovka
    });
  });
}

function renderGoods() {
  parseMatrixGoods();
  if (!goodsList.length) { $('list').innerHTML = '<div class="st">Немає товарів</div>'; uiGoods(); return; }
  const h = (isGF || closedTripDate) ? 'hid' : '';
  $('list').innerHTML = goodsList.map((g, i) => {
    let inlineBadge = '';
    if (goodsMode === 'weight' && g.weight > 0) {
      inlineBadge = '<span class="t-badge" style="margin-left:6px">' + g.weight + ' кг</span>';
    } else if (goodsMode === 'size') {
      inlineBadge = '<span class="t-badge" style="margin-left:6px">' + g.size + '</span>';
    }

    let rostLine = '';
    if (g.rostovka > 1) {
      const rostText = formatRostovkaText(g.qty, g.rostovka);
      if (rostText) {
        rostLine = '<div style="margin-top:4px"><span class="t-badge" style="background:#fff3cd;color:#856404">' + rostText + '</span></div>';
      }
    }

    return '<div class="card" onmousedown="startPressG(' + i + ',this)" onmouseup="cancelPressG()" onmouseleave="cancelPressG()" ontouchstart="startPressG(' + i + ',this)" ontouchend="cancelPressG()" ontouchmove="cancelPressG()">' +
      '<div class="cl" style="align-items:flex-start;flex-wrap:nowrap"><div class="num" style="flex-shrink:0">' + g.num + '.</div><div class="nm" style="flex:1;min-width:0"><div>' + g.cleanName + inlineBadge + '</div>' + rostLine + '</div></div>' +
      '<div class="cr"><div class="qty">' + g.qty + ' од.</div><button class="del ' + h + '" onclick="delGood(' + g.col + ',\'' + g.cleanName.replace(/'/g, "\\'") + '\')">✕</button></div>' +
    '</div>';
  }).join('');
  uiGoods();
}

async function saveGood() {
  if (isGF || closedTripDate || !activeTripDoc) return;
  const nm = $('nIn').value.trim(), q = $('qIn').value.trim(), b = $('aBtn');
  if (!nm || q === '') return alert('Заповніть назву та кількість!');

  let fullName = nm;
  let weightVal = 0;
  let sizeVal = 'S';
  let rostVal = 0;

  if (goodsMode === 'weight') {
    weightVal = parseFloat($('wIn').value) || 0;
    if (weightVal > 0) fullName += ' {w:' + weightVal + '}';
  } else if (goodsMode === 'size') {
    sizeVal = $('sIn').value || 'S';
    fullName += ' {s:' + sizeVal + '}';
  }

  if ($('rostChk') && $('rostChk').checked && $('rostIn')) {
    rostVal = parseInt($('rostIn').value, 10) || 0;
    if (rostVal > 1) {
      fullName += ' {r:' + rostVal + '}';
    }
  }

  b.disabled = true; b.innerText = 'Збереження...';
  const currentGoods = [...(activeTripDoc.goods || [])];

  if (editGoodCol) {
    const idx = editGoodCol - 3;
    if (currentGoods[idx]) {
      currentGoods[idx] = {
        ...currentGoods[idx],
        name: nm,
        rawName: fullName,
        qty: Number(q),
        weight: weightVal,
        size: sizeVal,
        rostovka: rostVal
      };
    }
  } else {
    currentGoods.push({
      id: 'g_' + Date.now(),
      name: nm,
      rawName: fullName,
      qty: Number(q),
      weight: weightVal,
      size: sizeVal,
      rostovka: rostVal
    });
  }

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ goods: currentGoods, goodsMode: goodsMode });
    cancelEdGood();
  } catch (e) {
    alert('Помилка збереження');
  } finally {
    b.disabled = false;
    b.innerText = 'Додати';
  }
}

async function delGood(col, nm) {
  if (isGF || closedTripDate || !activeTripDoc || !confirm('Видалити товар «' + nm + '»?')) return;
  const idx = col - 3;
  const currentGoods = [...(activeTripDoc.goods || [])];
  const removed = currentGoods.splice(idx, 1)[0];
  const updatedPeople = (activeTripDoc.people || []).map(p => {
    const assigned = { ...(p.assigned || {}) };
    const losses = { ...(p.losses || {}) };
    if (removed) {
      delete assigned[removed.id];
      delete losses[removed.id];
    }
    return { ...p, assigned, losses };
  });

  try {
    await db.collection('trips').doc(activeTripDoc.id).update({ goods: currentGoods, people: updatedPeople });
  } catch (e) { alert('Помилка видалення'); }
}
