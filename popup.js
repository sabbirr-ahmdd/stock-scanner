let all = [];
let shown = [];
let sField = 'chg';
let sDir = 'desc';

// DOM — HTML এর actual IDs ব্যবহার করা হয়েছে
const scanBtn   = document.getElementById('scanBtn');
const filterBox = document.getElementById('filterBox');
const quickRow  = document.getElementById('quickRow');
const tableWrap = document.getElementById('tableWrap');
const pageInfo  = document.getElementById('pageInfo');
const countEl   = document.getElementById('countEl');

// ── SCAN ──────────────────────────────────────
scanBtn.addEventListener('click', async () => {
  scanBtn.disabled = true;
  scanBtn.textContent = '...';
  tableWrap.innerHTML = '<div class="empty"><div style="font-size:28px">⏳</div><p>Scanning...</p></div>';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    pageInfo.textContent = tab.title || tab.url || 'Current page';

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
    } catch (e) {}

    const res = await chrome.tabs.sendMessage(tab.id, { action: 'scan' });

    if (!res || !res.success) {
      tableWrap.innerHTML = `<div class="empty"><div style="font-size:28px">⚠️</div><p>${res?.message || 'Table পাওয়া যায়নি'}</p></div>`;
      return;
    }

    all = res.stocks;
    shown = [...all];

    quickRow.style.display  = 'flex';
    filterBox.style.display = 'block';

    countEl.innerHTML = `<b>${shown.length}</b> / ${all.length}`;
    render();

  } catch (err) {
    tableWrap.innerHTML = `<div class="empty"><div style="font-size:28px">❌</div><p>${err.message}</p></div>`;
  } finally {
    scanBtn.disabled = false;
    scanBtn.textContent = 'Scan Page';
  }
});

// ── QUICK FILTER PRESETS ──────────────────────
document.getElementById('quickRow').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-preset]');
  if (!chip) return;

  const preset = chip.dataset.preset;

  // Reset inputs first
  resetInputs();

  switch (preset) {
    case 'gainers':
      document.getElementById('typeFilter').value = 'gainer';
      document.getElementById('chgMin').value = '0';
      break;
    case 'losers':
      document.getElementById('typeFilter').value = 'loser';
      document.getElementById('chgMax').value = '0';
      break;
    case 'volume':
      document.getElementById('volMin').value = '100';
      break;
    case 'circuit':
      // Circuit breaker = chg >= 9.9 (upper) or <= -9.9 (lower)
      document.getElementById('chgMin').value = '9.9';
      break;
    case 'clear':
      shown = [...all];
      sortAndRender();
      countEl.innerHTML = `<b>${shown.length}</b> / ${all.length}`;
      return;
  }

  applyFilter();
});

// ── FILTER ────────────────────────────────────
function applyFilter() {
  const chgMin  = parseFloat(document.getElementById('chgMin').value);
  const chgMax  = parseFloat(document.getElementById('chgMax').value);
  const priceMin= parseFloat(document.getElementById('priceMin').value);
  const priceMax= parseFloat(document.getElementById('priceMax').value);
  const volMin  = parseFloat(document.getElementById('volMin').value);
  const epsMin  = parseFloat(document.getElementById('epsMin').value);
  const peMax   = parseFloat(document.getElementById('peMax').value);
  const type    = document.getElementById('typeFilter').value;
  const symRaw  = document.getElementById('symSearch').value.trim().toUpperCase();

  shown = all.filter(s => {
    if (!isNaN(chgMin)   && (s.chg   === null || s.chg   < chgMin))   return false;
    if (!isNaN(chgMax)   && (s.chg   === null || s.chg   > chgMax))   return false;
    if (!isNaN(priceMin) && (s.ltp   === null || s.ltp   < priceMin)) return false;
    if (!isNaN(priceMax) && (s.ltp   === null || s.ltp   > priceMax)) return false;
    if (!isNaN(volMin)   && (s.vol   === null || s.vol   < volMin * 1000)) return false;
    if (!isNaN(epsMin)   && (s.eps   === null || s.eps   < epsMin))   return false;
    if (!isNaN(peMax)    && (s.pe    === null || s.pe    > peMax))    return false;

    if (type === 'gainer' && (s.chg === null || s.chg <= 0)) return false;
    if (type === 'loser'  && (s.chg === null || s.chg >= 0)) return false;
    if (type === 'flat'   && s.chg !== 0)                    return false;

    if (symRaw && !s.symbol.toUpperCase().includes(symRaw)) return false;

    return true;
  });

  sortAndRender();
}

// ── RESET ─────────────────────────────────────
function resetInputs() {
  ['chgMin','chgMax','priceMin','priceMax','volMin','epsMin','peMax','symSearch'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('typeFilter').value = 'all';
}

// ── SORT ──────────────────────────────────────
function sortAndRender() {
  shown.sort((a, b) => {
    let av = a[sField], bv = b[sField];
    if (av === null) av = sDir === 'asc' ?  Infinity : -Infinity;
    if (bv === null) bv = sDir === 'asc' ?  Infinity : -Infinity;
    return sDir === 'desc' ? bv - av : av - bv;
  });
  render();
}

// ── RENDER ────────────────────────────────────
function render() {
  countEl.innerHTML = `<b>${shown.length}</b> / ${all.length}`;

  if (shown.length === 0) {
    tableWrap.innerHTML = '<div class="empty"><div style="font-size:28px">🔍</div><p>কোনো result নেই</p></div>';
    return;
  }

  const arrow = (f) => {
    if (sField !== f) return '';
    return sDir === 'desc' ? ' ▼' : ' ▲';
  };

  let html = `
    <table>
      <thead>
        <tr>
          <th style="text-align:left;color:#aaa;font-size:10px">#</th>
          <th style="text-align:left" data-f="symbol">SYMBOL${arrow('symbol')}</th>
          <th data-f="ltp">LTP${arrow('ltp')}</th>
          <th data-f="chg">CHG%${arrow('chg')}</th>
          <th data-f="eps">EPS${arrow('eps')}</th>
          <th data-f="pe">P/E${arrow('pe')}</th>
          <th data-f="cat">CAT${arrow('cat')}</th>
        </tr>
      </thead>
      <tbody>`;

  shown.forEach((s, i) => {
    const chgClass = s.chg > 0 ? 'gain' : s.chg < 0 ? 'loss' : 'flat';
    const sign     = s.chg > 0 ? '+' : '';
    const epsClass = s.eps > 0 ? 'gain' : s.eps < 0 ? 'loss' : 'flat';
    const peClass  = s.pe !== null && s.pe < 15 ? 'gain' : s.pe > 30 ? 'loss' : '';

    html += `<tr>
      <td style="color:#aaa;font-size:10px">${i + 1}</td>
      <td style="text-align:left;font-weight:600;font-size:11px">${s.symbol}</td>
      <td>${s.ltp ?? '-'}</td>
      <td class="${chgClass}">${s.chg !== null ? sign + s.chg.toFixed(2) + '%' : '-'}</td>
      <td class="${epsClass}">${s.eps ?? '-'}</td>
      <td class="${peClass}">${s.pe ?? '-'}</td>
      <td style="color:#888">${s.cat || '-'}</td>
    </tr>`;
  });

  html += '</tbody></table>';
  tableWrap.innerHTML = html;

  // Sort click handlers
  tableWrap.querySelectorAll('th[data-f]').forEach(th => {
    th.addEventListener('click', () => {
      const f = th.dataset.f;
      if (sField === f) {
        sDir = sDir === 'desc' ? 'asc' : 'desc';
      } else {
        sField = f;
        sDir = 'desc';
      }
      sortAndRender();
    });
  });
}

// ── BUTTONS ───────────────────────────────────
document.getElementById('applyBtn').addEventListener('click', applyFilter);

document.getElementById('resetBtn').addEventListener('click', () => {
  resetInputs();
  shown = [...all];
  sField = 'chg';
  sDir = 'desc';
  sortAndRender();
});

// Enter key on any input
document.querySelectorAll('input').forEach(el => {
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') applyFilter();
  });
});