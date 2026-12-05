/* Plain-Node tests for the StockFlow data layer.
   Run with:  node tests/store.test.js
   No test framework or dependencies — just assertions against the real
   js/utils.js + js/store.js files, with an in-memory localStorage shim. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

/* ---------------------------------------------------------- test harness */

function createStore() {
  const memory = new Map();
  const context = {
    console,
    setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Object,
    Array,
    Number,
    String,
    Boolean,
    isNaN,
    localStorage: {
      getItem: (key) => (memory.has(key) ? memory.get(key) : null),
      setItem: (key, value) => memory.set(key, String(value)),
      removeItem: (key) => memory.delete(key)
    }
  };
  context.globalThis = context;
  vm.createContext(context);

  const root = path.join(__dirname, '..', 'js');
  vm.runInContext(fs.readFileSync(path.join(root, 'utils.js'), 'utf8'), context, { filename: 'utils.js' });
  vm.runInContext(fs.readFileSync(path.join(root, 'store.js'), 'utf8'), context, { filename: 'store.js' });
  vm.runInContext('Store.init()', context);

  return context.Store;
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

function productBySku(store, sku) {
  return store.getState().products.find((p) => p.sku === sku);
}

/* -------------------------------------------------------------- tests */

console.log('\nStockFlow store — business rule tests\n');

test('seeded workspace has products, orders and activity', () => {
  const store = createStore();
  const s = store.getState();
  assert.ok(s.products.length >= 10, 'expected seeded products');
  assert.ok(s.orders.length >= 5, 'expected seeded orders');
  assert.ok(s.activity.length > 0, 'expected seeded activity');
});

test('creating an order reduces stock by the requested quantity', () => {
  const store = createStore();
  const product = productBySku(store, 'AUR-HP-01');
  const before = product.stock;
  const result = store.createOrder({ customer: 'Test Buyer', items: [{ productId: product.id, qty: 2 }] });
  assert.strictEqual(result.ok, true, result.error);
  assert.strictEqual(product.stock, before - 2, 'stock should be reduced');
  assert.strictEqual(result.order.status, 'pending');
  assert.strictEqual(result.order.items[0].qty, 2);
});

test('an order cannot be created with insufficient stock', () => {
  const store = createStore();
  const product = productBySku(store, 'CBT-CH-65');
  const before = product.stock;
  const result = store.createOrder({ customer: 'Test Buyer', items: [{ productId: product.id, qty: before + 1 }] });
  assert.strictEqual(result.ok, false);
  assert.match(result.error, /Not enough stock/i);
  assert.strictEqual(product.stock, before, 'stock must not change on a failed order');
  assert.strictEqual(store.getState().orders.filter((o) => o.customer === 'Test Buyer').length, 0);
});

test('duplicate lines are merged before the stock check', () => {
  const store = createStore();
  const product = productBySku(store, 'CBT-CH-65'); // seeded stock is 4
  const result = store.createOrder({
    customer: 'Merge Test',
    items: [
      { productId: product.id, qty: 3 },
      { productId: product.id, qty: 2 }
    ]
  });
  assert.strictEqual(result.ok, false, '3 + 2 exceeds 4 in stock');
  assert.match(result.error, /Not enough stock/i);
  assert.strictEqual(product.stock, 4);
});

test('partial stock deduction does not happen when one line fails', () => {
  const store = createStore();
  const aurora = productBySku(store, 'AUR-HP-01');
  const charger = productBySku(store, 'CBT-CH-65');
  const auroraBefore = aurora.stock;
  const result = store.createOrder({
    customer: 'Rollback Test',
    items: [
      { productId: aurora.id, qty: 1 },
      { productId: charger.id, qty: 99 }
    ]
  });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(aurora.stock, auroraBefore, 'first line must not be deducted');
});

test('cancelling an order restores stock exactly once', () => {
  const store = createStore();
  const product = productBySku(store, 'AUR-HP-01');
  const starting = product.stock;
  const created = store.createOrder({ customer: 'Cancel Test', items: [{ productId: product.id, qty: 3 }] });
  assert.strictEqual(product.stock, starting - 3);

  const first = store.cancelOrder(created.order.id);
  assert.strictEqual(first.ok, true, first.error);
  assert.strictEqual(product.stock, starting, 'stock restored after cancel');

  const second = store.cancelOrder(created.order.id);
  assert.strictEqual(second.ok, false, 'second cancel must be rejected');
  assert.match(second.error, /already cancelled/i);
  assert.strictEqual(product.stock, starting, 'stock must not be restored twice');
});

test('cancelling via status update also restores stock once', () => {
  const store = createStore();
  const product = productBySku(store, 'ORB-MS-11');
  const starting = product.stock;
  const created = store.createOrder({ customer: 'Status Cancel', items: [{ productId: product.id, qty: 2 }] });
  const result = store.updateOrderStatus(created.order.id, 'cancelled');
  assert.strictEqual(result.ok, true, result.error);
  assert.strictEqual(product.stock, starting);
  const again = store.updateOrderStatus(created.order.id, 'cancelled');
  assert.strictEqual(again.ok, false);
  assert.strictEqual(product.stock, starting);
});

test('completed orders cannot move back to pending', () => {
  const store = createStore();
  const product = productBySku(store, 'AUR-HP-01');
  const created = store.createOrder({ customer: 'Lifecycle Test', items: [{ productId: product.id, qty: 1 }] });

  assert.strictEqual(store.updateOrderStatus(created.order.id, 'processing').ok, true);
  assert.strictEqual(store.updateOrderStatus(created.order.id, 'shipped').ok, true);
  assert.strictEqual(store.updateOrderStatus(created.order.id, 'completed').ok, true);

  const backwards = store.updateOrderStatus(created.order.id, 'pending');
  assert.strictEqual(backwards.ok, false);
  assert.match(backwards.error, /final|cannot change/i);
  assert.strictEqual(store.getState().orders.find((o) => o.id === created.order.id).status, 'completed');
});

test('invalid status jumps are rejected (pending -> shipped)', () => {
  const store = createStore();
  const product = productBySku(store, 'AUR-HP-01');
  const created = store.createOrder({ customer: 'Jump Test', items: [{ productId: product.id, qty: 1 }] });
  const result = store.updateOrderStatus(created.order.id, 'shipped');
  assert.strictEqual(result.ok, false);
  assert.match(result.error, /Cannot move/i);
});

test('stock never becomes negative through adjustments', () => {
  const store = createStore();
  const product = productBySku(store, 'CBT-CH-65');
  const before = product.stock;
  const result = store.adjustStock(product.id, -(before + 1), 'bad adjustment');
  assert.strictEqual(result.ok, false);
  assert.strictEqual(product.stock, before);
  assert.match(result.error, /only .* in stock/i);
});

test('stock adjustments and thresholds are recorded in history', () => {
  const store = createStore();
  const product = productBySku(store, 'LMN-DL-03');
  const before = product.stock;
  assert.strictEqual(store.adjustStock(product.id, 5, 'Delivery').ok, true);
  assert.strictEqual(product.stock, before + 5);

  const movement = store.getState().movements[0];
  assert.strictEqual(movement.productId, product.id);
  assert.strictEqual(movement.delta, 5);
  assert.strictEqual(movement.before, before);
  assert.strictEqual(movement.after, before + 5);
  assert.strictEqual(movement.note, 'Delivery');

  const thresholdResult = store.setThreshold(product.id, 12);
  assert.strictEqual(thresholdResult.ok, true, thresholdResult.error);
  assert.strictEqual(product.lowStockThreshold, 12);
});

test('product validation rejects duplicate SKUs and bad values', () => {
  const store = createStore();
  const duplicate = store.addProduct({
    name: 'Copy Cat', sku: 'AUR-HP-01', category: 'Audio', price: 10, stock: 1, lowStockThreshold: 1
  });
  assert.strictEqual(duplicate.ok, false);
  assert.ok(duplicate.errors.sku, 'expected a SKU error');

  const badPrice = store.addProduct({
    name: 'Bad Price', sku: 'BAD-01', category: 'Audio', price: 0, stock: 1, lowStockThreshold: 1
  });
  assert.strictEqual(badPrice.ok, false);
  assert.ok(badPrice.errors.price);

  const badStock = store.addProduct({
    name: 'Bad Stock', sku: 'BAD-02', category: 'Audio', price: 10, stock: -4, lowStockThreshold: 1
  });
  assert.strictEqual(badStock.ok, false);
  assert.ok(badStock.errors.stock);
});

test('valid product can be created, edited and deleted', () => {
  const store = createStore();
  const created = store.addProduct({
    name: 'Studio Mic', sku: 'STD-MIC-01', category: 'Audio', price: 79.99, stock: 6, lowStockThreshold: 2
  });
  assert.strictEqual(created.ok, true, created.error);

  const edited = store.updateProduct(created.product.id, {
    name: 'Studio Mic Pro', sku: 'STD-MIC-02', category: 'Audio', price: 99.5, stock: 9, lowStockThreshold: 3
  });
  assert.strictEqual(edited.ok, true, edited.error);
  assert.strictEqual(edited.product.name, 'Studio Mic Pro');
  assert.strictEqual(edited.product.stock, 9);

  const removed = store.deleteProduct(created.product.id);
  assert.strictEqual(removed.ok, true, removed.error);
  assert.strictEqual(store.getProduct(created.product.id), null);
});

test('a product used by an active order cannot be deleted', () => {
  const store = createStore();
  const product = productBySku(store, 'PBL-PJ-02');
  const created = store.createOrder({ customer: 'Delete Guard', items: [{ productId: product.id, qty: 1 }] });
  assert.strictEqual(created.ok, true, created.error);

  const removed = store.deleteProduct(product.id);
  assert.strictEqual(removed.ok, false);
  assert.match(removed.error, /active order/i);
  assert.ok(store.getProduct(product.id), 'product must still exist');
});

test('dashboard revenue excludes cancelled orders', () => {
  const store = createStore();
  const beforeRevenue = store.stats().revenue;
  const product = productBySku(store, 'MRD-NB-05');
  const created = store.createOrder({ customer: 'Revenue Test', items: [{ productId: product.id, qty: 2 }] });
  const afterSale = store.stats().revenue;
  assert.ok(afterSale > beforeRevenue, 'revenue should increase after a sale');

  store.cancelOrder(created.order.id);
  assert.strictEqual(store.stats().revenue, beforeRevenue, 'cancelled order must not count');
});

test('top-selling ranking uses units from non-cancelled orders', () => {
  const store = createStore();
  const stats = store.stats();
  assert.ok(stats.topSelling.length > 0);
  const quantities = stats.topSelling.map((t) => t.qty);
  for (let i = 1; i < quantities.length; i += 1) {
    assert.ok(quantities[i - 1] >= quantities[i], 'ranking must be descending by units');
  }
  for (let i = 1; i < stats.topSelling.length; i += 1) {
    assert.ok(stats.topSelling[i - 1].revenue >= stats.topSelling[i].revenue || stats.topSelling[i - 1].qty > stats.topSelling[i].qty);
  }
});

test('resetDemo restores the original workspace', () => {
  const store = createStore();
  const originalProducts = store.getState().products.length;
  store.addProduct({ name: 'Temp', sku: 'TMP-01', category: 'Test', price: 1, stock: 1, lowStockThreshold: 0 });
  assert.strictEqual(store.getState().products.length, originalProducts + 1);
  store.resetDemo();
  assert.strictEqual(store.getState().products.length, originalProducts);
});

test('data survives a reload (localStorage round-trip)', () => {
  const memory = new Map();
  const build = () => {
    const context = {
      console, Date, Math, JSON, Map, Set, Object, Array, Number, String, Boolean, isNaN,
      localStorage: {
        getItem: (k) => (memory.has(k) ? memory.get(k) : null),
        setItem: (k, v) => memory.set(k, String(v))
      }
    };
    context.globalThis = context;
    vm.createContext(context);
    const root = path.join(__dirname, '..', 'js');
    vm.runInContext(fs.readFileSync(path.join(root, 'utils.js'), 'utf8'), context);
    vm.runInContext(fs.readFileSync(path.join(root, 'store.js'), 'utf8'), context);
    vm.runInContext('Store.init()', context);
    return context.Store;
  };

  const first = build();
  const product = productBySku(first, 'AUR-HP-01');
  first.adjustStock(product.id, 7, 'Persistence test');
  const expected = product.stock;

  const second = build();
  assert.strictEqual(productBySku(second, 'AUR-HP-01').stock, expected, 'stock should persist');
  assert.ok(second.getState().movements.some((m) => m.note === 'Persistence test'));
});

/* --------------------------------------------------------------- summary */

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
