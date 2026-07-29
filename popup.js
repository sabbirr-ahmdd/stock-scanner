let allStocks      = [];
let filteredStocks = [];

const scanButton     = document.getElementById('scanBtn');
const filterBox      = document.getElementById('filterBox');
const quickFilterRow = document.getElementById('quickRow');
const tableWrapper   = document.getElementById('tableWrap');
const pageInfoLabel  = document.getElementById('pageInfo');
const resultCount    = document.getElementById('countEl');

scanButton.addEventListener('click', async () => {
  scanButton.disabled    = true;
  scanButton.textContent = '...';
  tableWrapper.innerHTML = '<div class="empty"><div style="font-size:28px">⏳</div><p>Scanning...</p></div>';

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    pageInfoLabel.textContent = activeTab.title || activeTab.url || 'Current page';

    try {
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ['content.js']
      });
    } catch (alreadyInjectedError) {}

    const response = await chrome.tabs.sendMessage(activeTab.id, { action: 'scan' });

    if (!response || !response.success) {
      tableWrapper.innerHTML = `<div class="empty"><div style="font-size:28px">⚠️</div><p>${response?.message || 'Table not found!'}</p></div>`;
      return;
    }

    allStocks      = response.stocks;
    filteredStocks = [...allStocks];

    quickFilterRow.style.display = 'flex';
    filterBox.style.display      = 'block';

    resultCount.innerHTML = `<b>${filteredStocks.length}</b> / ${allStocks.length}`;
    renderTable();

  } catch (error) {
    tableWrapper.innerHTML = `<div class="empty"><div style="font-size:28px">❌</div><p>${error.message}</p></div>`;
  } finally {
    scanButton.disabled    = false;
    scanButton.textContent = 'Scan Page';
  }
});

quickFilterRow.addEventListener('click', (event) => {
  const clickedChip = event.target.closest('[data-preset]');
  if (!clickedChip) return;

  const selectedPreset = clickedChip.dataset.preset;

  resetFilterInputs();

  switch (selectedPreset) {
    case 'gainers':
      document.getElementById('typeFilter').value = 'gainer';
      document.getElementById('chgMin').value     = '0';
      break;
    case 'losers':
      document.getElementById('typeFilter').value = 'loser';
      document.getElementById('chgMax').value     = '0';
      break;
    case 'volume':
      document.getElementById('volMin').value = '100';
      break;
    case 'clear':
      filteredStocks        = [...allStocks];
      resultCount.innerHTML = `<b>${filteredStocks.length}</b> / ${allStocks.length}`;
      renderTable();
      return;
  }

  applyFilters();
});

function applyFilters() {
  const minChangePercent = parseFloat(document.getElementById('chgMin').value);
  const maxChangePercent = parseFloat(document.getElementById('chgMax').value);
  const minPrice         = parseFloat(document.getElementById('priceMin').value);
  const maxPrice         = parseFloat(document.getElementById('priceMax').value);
  const minVolumeK       = parseFloat(document.getElementById('volMin').value);
  const minEPS           = parseFloat(document.getElementById('epsMin').value);
  const maxPE            = parseFloat(document.getElementById('peMax').value);
  const stockType        = document.getElementById('typeFilter').value;
  const symbolQuery      = document.getElementById('symSearch').value.trim().toUpperCase();

  filteredStocks = allStocks.filter(stock => {
    if (!isNaN(minChangePercent) && (stock.chg === null || stock.chg < minChangePercent)) return false;
    if (!isNaN(maxChangePercent) && (stock.chg === null || stock.chg > maxChangePercent)) return false;
    if (!isNaN(minPrice)         && (stock.ltp === null || stock.ltp < minPrice))         return false;
    if (!isNaN(maxPrice)         && (stock.ltp === null || stock.ltp > maxPrice))         return false;
    if (!isNaN(minVolumeK)       && (stock.vol === null || stock.vol < minVolumeK * 1000)) return false;
    if (!isNaN(minEPS)           && (stock.eps === null || stock.eps < minEPS))           return false;
    if (!isNaN(maxPE)            && (stock.pe  === null || stock.pe  > maxPE))            return false;

    if (stockType === 'gainer' && (stock.chg === null || stock.chg <= 0)) return false;
    if (stockType === 'loser'  && (stock.chg === null || stock.chg >= 0)) return false;
    if (stockType === 'flat'   && stock.chg !== 0)                        return false;

    if (symbolQuery && !stock.symbol.toUpperCase().includes(symbolQuery)) return false;

    return true;
  });

  renderTable();
}

function resetFilterInputs() {
  ['chgMin', 'chgMax', 'priceMin', 'priceMax', 'volMin', 'epsMin', 'peMax', 'symSearch'].forEach(inputId => {
    document.getElementById(inputId).value = '';
  });
  document.getElementById('typeFilter').value = 'all';
}

function renderTable() {
  resultCount.innerHTML = `<b>${filteredStocks.length}</b> / ${allStocks.length}`;

  if (filteredStocks.length === 0) {
    tableWrapper.innerHTML = '<div class="empty"><div style="font-size:28px">🔍</div><p>No Result Found!</p></div>';
    return;
  }

  let tableHTML = `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>SYMBOL</th>
          <th>LTP</th>
          <th>CHG%</th>
          <th>EPS</th>
          <th>P/E</th>
          <th>CAT</th>
        </tr>
      </thead>
      <tbody>`;

  filteredStocks.forEach((stock, index) => {
    const changeClass = stock.chg > 0 ? 'gain' : stock.chg < 0 ? 'loss' : 'flat';
    const changeSign  = stock.chg > 0 ? '+' : '';
    const epsClass    = stock.eps > 0 ? 'gain' : stock.eps < 0 ? 'loss' : 'flat';
    const peClass     = stock.pe !== null && stock.pe < 15 ? 'gain' : stock.pe > 30 ? 'loss' : '';

    tableHTML += `<tr>
      <td>${index + 1}</td>
      <td>${stock.symbol}</td>
      <td>${stock.ltp ?? '-'}</td>
      <td class="${changeClass}">${stock.chg !== null ? changeSign + stock.chg.toFixed(2) + '%' : '-'}</td>
      <td class="${epsClass}">${stock.eps ?? '-'}</td>
      <td class="${peClass}">${stock.pe ?? '-'}</td>
      <td>${stock.cat || '-'}</td>
    </tr>`;
  });

  tableHTML += '</tbody></table>';
  tableWrapper.innerHTML = tableHTML;
}

document.getElementById('applyBtn').addEventListener('click', applyFilters);

document.getElementById('resetBtn').addEventListener('click', () => {
  resetFilterInputs();
  filteredStocks = [...allStocks];
  renderTable();
});

document.querySelectorAll('input').forEach(inputElement => {
  inputElement.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') applyFilters();
  });
});