/* Plain-Node tests for StockFlow's dependency-free CSV helpers.
   Run with:  node tests/csv.test.js */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

function loadCsv() {
  const context = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    encodeURIComponent,
    decodeURIComponent
  };
  context.globalThis = context;
  vm.createContext(context);
  const file = path.join(__dirname, '..', 'js', 'csv.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: 'csv.js' });
  return context.CSV;
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
  }
}

const CSV = loadCsv();

console.log('\nStockFlow CSV — helper tests\n');

test('escapeCell leaves simple values unchanged', () => {
  assert.strictEqual(CSV.escapeCell('Aurora Headphones'), 'Aurora Headphones');
  assert.strictEqual(CSV.escapeCell(129.99), '129.99');
  assert.strictEqual(CSV.escapeCell(0), '0');
  assert.strictEqual(CSV.escapeCell(null), '');
  assert.strictEqual(CSV.escapeCell(undefined), '');
});

test('escapeCell quotes commas, quotes and newlines', () => {
  assert.strictEqual(CSV.escapeCell('Hub, 7-in-1'), '"Hub, 7-in-1"');
  assert.strictEqual(CSV.escapeCell('12" screen'), '"12"" screen"');
  assert.strictEqual(CSV.escapeCell('line one\nline two'), '"line one\nline two"');
});

test('toCsv writes a BOM, header row and CRLF line endings', () => {
  const out = CSV.toCsv(['Name', 'Qty'], [{ Name: 'Widget', Qty: 2 }]);
  assert.strictEqual(out.charCodeAt(0), 0xfeff, 'expected a UTF-8 BOM');
  const body = out.slice(1);
  assert.strictEqual(body, 'Name,Qty\r\nWidget,2\r\n');
});

test('toCsv quotes cells containing separators', () => {
  const out = CSV.toCsv(['Name', 'Note'], [{ Name: 'A, B', Note: 'says "hi"' }]);
  assert.ok(out.includes('"A, B"'));
  assert.ok(out.includes('"says ""hi"""'));
});

test('parse reads a simple document into header-keyed rows', () => {
  const { headers, rows } = CSV.parse('Name,SKU,Stock\nWidget,WID-01,5\nGadget,GAD-02,9\n');
  assert.deepStrictEqual([...headers], ['name', 'sku', 'stock']);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].name, 'Widget');
  assert.strictEqual(rows[0].sku, 'WID-01');
  assert.strictEqual(rows[1].stock, '9');
});

test('parse handles quoted commas, escaped quotes and embedded newlines', () => {
  const text = 'Name,SKU,Note\r\n"Hub, 7-in-1",HUB-01,"says ""ok""\nsecond line"\r\n';
  const { rows } = CSV.parse(text);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].name, 'Hub, 7-in-1');
  assert.strictEqual(rows[0].sku, 'HUB-01');
  assert.strictEqual(rows[0].note, 'says "ok"\nsecond line');
});

test('parse normalises headers and strips a BOM', () => {
  const { headers, rows } = CSV.parse('\uFEFFProduct Name,Low Stock Threshold\nDesk Lamp,6\n');
  assert.deepStrictEqual([...headers], ['product_name', 'low_stock_threshold']);
  assert.strictEqual(rows[0].product_name, 'Desk Lamp');
  assert.strictEqual(rows[0].low_stock_threshold, '6');
});

test('parse ignores blank lines and trailing separators', () => {
  const { rows } = CSV.parse('Name,SKU\n\n\nWidget,WID-01\n\n');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].name, 'Widget');
});

test('parse tolerates short rows by filling empty cells', () => {
  const { rows } = CSV.parse('Name,SKU,Stock\nWidget\n');
  assert.strictEqual(rows[0].name, 'Widget');
  assert.strictEqual(rows[0].sku, '');
  assert.strictEqual(rows[0].stock, '');
});

test('parse returns empty headers and rows for empty input', () => {
  const { headers, rows } = CSV.parse('');
  assert.deepStrictEqual([...headers], []);
  assert.deepStrictEqual([...rows], []);
});

test('export then import round-trips product data', () => {
  const headers = ['Product Name', 'SKU', 'Category', 'Price', 'Stock', 'Low Stock Threshold'];
  const products = [
    { 'Product Name': 'Aurora, Wireless', 'SKU': 'AUR-01', 'Category': 'Audio', 'Price': 129.99, 'Stock': 42, 'Low Stock Threshold': 10 },
    { 'Product Name': '12" Monitor', 'SKU': 'MON-02', 'Category': 'Home', 'Price': 74.5, 'Stock': 0, 'Low Stock Threshold': 5 }
  ];
  const text = CSV.toCsv(headers, products);
  const { rows } = CSV.parse(text);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].product_name, 'Aurora, Wireless');
  assert.strictEqual(rows[0].price, '129.99');
  assert.strictEqual(rows[1].product_name, '12" Monitor');
  assert.strictEqual(rows[1].stock, '0');
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
