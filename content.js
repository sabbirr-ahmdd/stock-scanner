chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
  if (msg.action !== 'scan') return true;

  try {
    const leftRows = document.querySelectorAll('.k-grid-content-locked tr');
    const rightRows = document.querySelectorAll('.k-grid-content.k-auto-scrollable tr');

    if (leftRows.length === 0 || rightRows.length === 0) {
      sendResponse({ success: false, message: 'Table not found! leftRows: ' + leftRows.length + ', rightRows: ' + rightRows.length });
      return true;
    }

    const stocks = [];
    const total = Math.min(leftRows.length, rightRows.length);

    function n(cells, index) {
      if (!cells[index]) return null;
      const val = parseFloat(cells[index].textContent.trim());
      return isNaN(val) ? null : val;
    }

    for (let i = 0; i < total; i++) {
      const leftCells = leftRows[i].querySelectorAll('td');
      const rightCells = rightRows[i].querySelectorAll('td');

      if (leftCells.length < 1 || rightCells.length < 13) continue;

      const symbol = leftCells[0].textContent.trim();
      if (!symbol) continue;

      stocks.push({
        symbol: symbol,
        ltp:    n(rightCells, 0),
        chg:    n(rightCells, 1),
        vol:    n(rightCells, 9),
        cat:    rightCells[10] ? rightCells[10].textContent.trim() : '',
        pe:     n(rightCells, 11),
        eps:    n(rightCells, 12),
      });
    }

    sendResponse({ success: true, stocks: stocks });

  } catch (err) {
    sendResponse({ success: false, message: err.message });
  }

  return true;
});