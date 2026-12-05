/* StockFlow — dependency-free CSV helpers (export + import parsing). */
(function (global) {
  'use strict';

  function escapeCell(value) {
    const text = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  /** Build a CSV document from a fixed header order + array of row objects. */
  function toCsv(headers, rows) {
    const lines = [headers.map(escapeCell).join(',')];
    (rows || []).forEach((row) => {
      lines.push(headers.map((header) => escapeCell(row[header])).join(','));
    });
    /* BOM keeps Excel happy with UTF-8 product names. */
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  /**
   * Parse CSV text into { headers, rows }.
   * Handles quoted fields, escaped quotes (""), CRLF/LF and a BOM.
   * Header cells are normalised to snake_case so "Low Stock Threshold"
   * and "low_stock_threshold" both work for imports.
   */
  function parse(text) {
    const input = String(text || '').replace(/^\uFEFF/, '');
    const records = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    let i = 0;

    while (i < input.length) {
      const ch = input[i];

      if (inQuotes) {
        if (ch === '"') {
          if (input[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i += 1;
          continue;
        }
        field += ch;
        i += 1;
        continue;
      }

      if (ch === '"') {
        inQuotes = true;
        i += 1;
        continue;
      }
      if (ch === ',') {
        row.push(field);
        field = '';
        i += 1;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && input[i + 1] === '\n') i += 1;
        row.push(field);
        field = '';
        if (row.some((cell) => cell.trim() !== '')) records.push(row);
        row = [];
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
    }

    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) records.push(row);

    if (!records.length) return { headers: [], rows: [] };

    const headers = records.shift().map((header) =>
      header.trim().toLowerCase().replace(/\s+/g, '_')
    );

    const rows = records.map((cells) => {
      const obj = {};
      headers.forEach((header, index) => {
        obj[header] = (cells[index] === undefined ? '' : cells[index]).trim();
      });
      return obj;
    });

    return { headers, rows };
  }

  function download(filename, content) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function stamp() {
    return new Date().toISOString().slice(0, 10);
  }

  global.CSV = { toCsv, parse, download, escapeCell, stamp };
})(typeof window !== 'undefined' ? window : globalThis);
