chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
  if (msg.action !== 'scan') return true;

  try {
    // Left table (locked) — symbol
    const leftRows = document.querySelectorAll('.k-grid-content-locked tr');
    // Right table (scrollable) — LTP, CHG, CAT, PE, EPS
    const rightRows = document.querySelectorAll('.k-grid-content.k-auto-scrollable tr');

    if (leftRows.length === 0 || rightRows.length === 0) {
      sendResponse({ success: false, message: 'Table পাওয়া যায়নি। leftRows: ' + leftRows.length + ', rightRows: ' + rightRows.length });
      return true;
    }

    const stocks = [];
    const total = Math.min(leftRows.length, rightRows.length);

    for (let i = 0; i < total; i++) {
      const leftCells = leftRows[i].querySelectorAll('td');
      const rightCells = rightRows[i].querySelectorAll('td');

      if (leftCells.length < 1 || rightCells.length < 13) continue;

      // Left: index 0 = symbol
      const symbol = leftCells[0].textContent.trim();
      if (!symbol) continue;

      function n(cells, index) {
        if (!cells[index]) return null;
        const val = parseFloat(cells[index].textContent.trim());
        return isNaN(val) ? null : val;
      }

      // Right table columns:
      // 0:LTP, 1:CHG%, 2:OPEN, 3:HIGH, 4:LOW, 5:CLOSE, 6:YCP, 7:CHANGE, 8:VALUE, 9:VOLUME, 10:CAT, 11:PE, 12:EPS
      stocks.push({
        symbol: symbol,
        ltp:    n(rightCells, 0),
        chg:    n(rightCells, 1),
        cat:    rightCells[10] ? rightCells[10].textContent.trim() : '',
        pe:     n(rightCells, 11),
        eps:    n(rightCells, 12),
      });
    }

    sendResponse({ success: true, stocks: stocks });

  } catch(err) {
    sendResponse({ success: false, message: err.message });
  }

  return true;
});