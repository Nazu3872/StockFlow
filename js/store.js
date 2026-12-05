/* StockFlow — data layer + business rules.
   Everything is persisted in localStorage under a single key so a reload
   restores products, orders, stock movements and the activity log. */
(function (global) {
  'use strict';

  const KEY = 'stockflow.v1';
  const MAX_ACTIVITY = 500;
  const MAX_MOVEMENTS = 1500;

  /* Order lifecycle. `next` is the ONLY source of allowed transitions. */
  const STATUS = {
    pending:    { label: 'Pending',    next: ['processing', 'cancelled'] },
    processing: { label: 'Processing', next: ['shipped', 'cancelled'] },
    shipped:    { label: 'Shipped',    next: ['completed', 'cancelled'] },
    completed:  { label: 'Completed',  next: [] },
    cancelled:  { label: 'Cancelled',  next: [] }
  };

  let state = null;
  const listeners = new Set();
  const U = () => global.Utils;

  function nowIso() {
    return new Date().toISOString();
  }

  function fail(error, extra) {
    return Object.assign({ ok: false, error }, extra || {});
  }

  function storage() {
    try {
      return global.localStorage;
    } catch (err) {
      return null;
    }
  }

  function blankState() {
    return {
      version: 1,
      products: [],
      orders: [],
      movements: [],
      activity: [],
      counters: { order: 1000 }
    };
  }

  /* ---------------------------------------------------------------- load */

  function normalize(parsed) {
    const s = blankState();
    s.products = Array.isArray(parsed.products) ? parsed.products : [];
    s.orders = Array.isArray(parsed.orders) ? parsed.orders : [];
    s.movements = Array.isArray(parsed.movements) ? parsed.movements : [];
    s.activity = Array.isArray(parsed.activity) ? parsed.activity : [];
    s.counters = Object.assign({ order: 1000 }, parsed.counters || {});

    s.products.forEach((p) => {
      p.stock = Math.max(0, Math.floor(Number(p.stock) || 0));
      p.lowStockThreshold = Math.max(0, Math.floor(Number(p.lowStockThreshold) || 0));
      p.price = U().round(p.price);
      if (!p.createdAt) p.createdAt = nowIso();
    });
    s.orders.forEach((o) => {
      o.history = Array.isArray(o.history) ? o.history : [];
      if (!STATUS[o.status]) o.status = 'pending';
    });
    return s;
  }

  function persist() {
    const store = storage();
    if (!store) return false;
    try {
      store.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('[StockFlow] Could not save data:', err);
      return false;
    }
  }

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('[StockFlow] Subscriber failed:', err);
      }
    });
  }

  function saveAndEmit() {
    persist();
    emit();
  }

  /* ------------------------------------------------------------- logging */

  function plural(count, singular, pluralWord) {
    return `${count} ${count === 1 ? singular : (pluralWord || singular + 's')}`;
  }

  function recordActivity(action, description, at) {
    state.activity.unshift({
      id: U().uid('act'),
      action,
      description,
      at: at || nowIso()
    });
    if (state.activity.length > MAX_ACTIVITY) {
      state.activity.length = MAX_ACTIVITY;
    }
  }

  function recordMovement(product, delta, type, before, after, note, ref, at) {
    state.movements.unshift({
      id: U().uid('mv'),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      delta,
      type,
      before,
      after,
      note: note || '',
      ref: ref || '',
      at: at || nowIso()
    });
    if (state.movements.length > MAX_MOVEMENTS) {
      state.movements.length = MAX_MOVEMENTS;
    }
  }

  /* ------------------------------------------------------------ products */

  function getProduct(id) {
    return state.products.find((p) => p.id === id) || null;
  }

  function validateProduct(data, ignoreId) {
    const errors = {};
    const name = String(data.name ?? '').trim();
    const sku = String(data.sku ?? '').trim().toUpperCase();
    const category = String(data.category ?? '').trim();
    const price = Number(data.price);
    const stock = Number(data.stock);
    const threshold = Number(data.lowStockThreshold);

    if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
    else if (name.length > 80) errors.name = 'Keep the name under 80 characters.';

    if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(sku)) {
      errors.sku = 'Use 3–20 letters, numbers or dashes.';
    } else if (state.products.some((p) => p.sku === sku && p.id !== ignoreId)) {
      errors.sku = 'This SKU is already in use.';
    }

    if (!category) errors.category = 'Category is required.';

    if (!Number.isFinite(price) || price <= 0) errors.price = 'Price must be greater than 0.';
    else if (price > 1000000) errors.price = 'Price looks unrealistically high.';

    if (!Number.isInteger(stock) || stock < 0) errors.stock = 'Stock must be a whole number, 0 or more.';
    if (!Number.isInteger(threshold) || threshold < 0) errors.threshold = 'Threshold must be a whole number, 0 or more.';

    return {
      errors,
      value: {
        name,
        sku,
        category,
        price: U().round(price),
        stock,
        lowStockThreshold: threshold
      }
    };
  }

  function addProduct(data) {
    const { errors, value } = validateProduct(data, null);
    if (Object.keys(errors).length) {
      return fail('Please fix the highlighted fields.', { errors });
    }
    const product = Object.assign({
      id: U().uid('p'),
      createdAt: nowIso(),
      updatedAt: nowIso()
    }, value);
    state.products.push(product);
    recordActivity('product.created', `Added product "${product.name}" (${product.sku}) with ${product.stock} in stock.`);
    saveAndEmit();
    return { ok: true, product };
  }

  function updateProduct(id, data) {
    const product = getProduct(id);
    if (!product) return fail('Product not found.');

    const { errors, value } = validateProduct(data, id);
    if (Object.keys(errors).length) {
      return fail('Please fix the highlighted fields.', { errors });
    }

    const stockBefore = product.stock;
    Object.assign(product, value, { updatedAt: nowIso() });

    if (value.stock !== stockBefore) {
      recordMovement(
        product,
        value.stock - stockBefore,
        value.stock > stockBefore ? 'stock-in' : 'stock-out',
        stockBefore,
        value.stock,
        'Edited from the product form',
        product.sku
      );
    }
    recordActivity('product.updated', `Updated product "${product.name}" (${product.sku}).`);
    saveAndEmit();
    return { ok: true, product };
  }

  function deleteProduct(id) {
    const product = getProduct(id);
    if (!product) return fail('Product not found.');

    const blocking = state.orders.find((o) =>
      !['completed', 'cancelled'].includes(o.status) && o.items.some((i) => i.productId === id)
    );
    if (blocking) {
      return fail(`"${product.name}" is part of active order ${blocking.orderNo}. Finish or cancel that order first.`);
    }

    state.products = state.products.filter((p) => p.id !== id);
    recordActivity('product.deleted', `Deleted product "${product.name}" (${product.sku}).`);
    saveAndEmit();
    return { ok: true };
  }

  /* ----------------------------------------------------------- inventory */

  function adjustStock(id, delta, note) {
    const product = getProduct(id);
    if (!product) return fail('Product not found.');

    const amount = Number(delta);
    if (!Number.isInteger(amount) || amount === 0) {
      return fail('Adjustment must be a non-zero whole number.');
    }

    const before = product.stock;
    const after = before + amount;
    if (after < 0) {
      return fail(`Cannot remove ${Math.abs(amount)} units — only ${before} in stock.`);
    }

    product.stock = after;
    product.updatedAt = nowIso();
    recordMovement(product, amount, amount > 0 ? 'stock-in' : 'stock-out', before, after, note, product.sku);
    recordActivity(
      amount > 0 ? 'inventory.increased' : 'inventory.decreased',
      `Stock ${amount > 0 ? 'increased' : 'decreased'} for "${product.name}": ${before} → ${after}${note ? ` (${note})` : ''}.`
    );
    saveAndEmit();
    return { ok: true, product };
  }

  function setThreshold(id, value) {
    const product = getProduct(id);
    if (!product) return fail('Product not found.');

    const threshold = Number(value);
    if (!Number.isInteger(threshold) || threshold < 0) {
      return fail('Threshold must be a whole number, 0 or more.');
    }
    if (threshold === product.lowStockThreshold) return { ok: true, product };

    const previous = product.lowStockThreshold;
    product.lowStockThreshold = threshold;
    product.updatedAt = nowIso();
    recordActivity(
      'inventory.threshold',
      `Low-stock threshold for "${product.name}" changed from ${previous} to ${threshold}.`
    );
    saveAndEmit();
    return { ok: true, product };
  }

  /* -------------------------------------------------------------- orders */

  function createOrderInternal(payload, atIso) {
    const at = atIso || nowIso();
    const customer = String(payload && payload.customer ? payload.customer : '').trim();
    if (customer.length < 2) return fail('Enter a customer name (at least 2 characters).');

    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    if (!rawItems.length) return fail('Add at least one product to the order.');

    /* Merge duplicate lines first so the stock check is done against the
       total requested quantity, not line by line. */
    const requested = new Map();
    for (const raw of rawItems) {
      const productId = String(raw.productId || '');
      const qty = Number(raw.qty);
      const product = getProduct(productId);
      if (!product) return fail('A selected product no longer exists.');
      if (!Number.isInteger(qty) || qty < 1) {
        return fail(`Quantity for "${product.name}" must be a whole number, 1 or more.`);
      }
      requested.set(productId, (requested.get(productId) || 0) + qty);
    }

    /* Validate every line BEFORE touching any stock. */
    for (const [productId, qty] of requested) {
      const product = getProduct(productId);
      if (product.stock < qty) {
        return fail(`Not enough stock for "${product.name}". Available: ${product.stock}, requested: ${qty}.`);
      }
    }

    const orderNo = 'SF-' + (++state.counters.order);
    const items = [];

    for (const [productId, qty] of requested) {
      const product = getProduct(productId);
      const before = product.stock;
      product.stock = before - qty;
      product.updatedAt = at;
      recordMovement(product, -qty, 'order', before, product.stock, `Sold on ${orderNo}`, orderNo, at);
      items.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        price: product.price,
        qty,
        lineTotal: U().round(product.price * qty)
      });
    }

    const total = U().round(items.reduce((sum, item) => sum + item.lineTotal, 0));
    const order = {
      id: U().uid('ord'),
      orderNo,
      customer,
      items,
      total,
      status: 'pending',
      createdAt: at,
      updatedAt: at,
      history: [{ status: 'pending', at }]
    };
    state.orders.unshift(order);
    recordActivity(
      'order.created',
      `Order ${orderNo} created for ${customer} — ${plural(items.length, 'line')}, ${U().money(total)}.`,
      at
    );
    return { ok: true, order };
  }

  function cancelInternal(order, at) {
    /* Idempotency guard: stock is restored exactly once, and a second cancel
       attempt returns an error without touching stock again. */
    if (order.status === 'cancelled') return fail('This order is already cancelled.');
    if (order.status === 'completed') return fail('Completed orders cannot be cancelled.');

    order.items.forEach((item) => {
      const product = getProduct(item.productId);
      if (!product) return; /* product removed in the past — nothing to restore */
      const before = product.stock;
      product.stock = before + item.qty;
      product.updatedAt = at;
      recordMovement(product, item.qty, 'cancel', before, product.stock, `Restored from cancelled ${order.orderNo}`, order.orderNo, at);
    });

    const from = order.status;
    order.status = 'cancelled';
    order.updatedAt = at;
    order.history.push({ status: 'cancelled', at, note: `Cancelled from ${STATUS[from].label}; stock restored.` });
    recordActivity(
      'order.cancelled',
      `Order ${order.orderNo} cancelled — stock restored for ${plural(order.items.length, 'line')}.`,
      at
    );
    return { ok: true, order };
  }

  function setStatusInternal(orderId, next, atIso) {
    const at = atIso || nowIso();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return fail('Order not found.');
    if (!STATUS[next]) return fail('Unknown order status.');

    if (order.status === next) {
      if (next === 'cancelled') return fail('This order is already cancelled.');
      return { ok: true, order };
    }

    const allowed = STATUS[order.status].next;
    if (!allowed.includes(next)) {
      if (order.status === 'completed') return fail('Completed orders are final and cannot change status.');
      if (order.status === 'cancelled') return fail('Cancelled orders cannot change status.');
      return fail(`Cannot move an order from ${STATUS[order.status].label} to ${STATUS[next].label}.`);
    }

    if (next === 'cancelled') return cancelInternal(order, at);

    const from = order.status;
    order.status = next;
    order.updatedAt = at;
    order.history.push({ status: next, at });
    recordActivity(
      'order.status',
      `Order ${order.orderNo} moved from ${STATUS[from].label} to ${STATUS[next].label}.`,
      at
    );
    return { ok: true, order };
  }

  function createOrder(payload) {
    const result = createOrderInternal(payload, nowIso());
    if (result.ok) saveAndEmit();
    return result;
  }

  function updateOrderStatus(id, next) {
    const result = setStatusInternal(id, next, nowIso());
    if (result.ok) saveAndEmit();
    return result;
  }

  function cancelOrder(id) {
    const order = state.orders.find((o) => o.id === id);
    if (!order) return fail('Order not found.');
    const result = cancelInternal(order, nowIso());
    if (result.ok) saveAndEmit();
    return result;
  }

  /* --------------------------------------------------------------- stats */

  function stats() {
    const products = state.products;
    const orders = state.orders;
    const active = orders.filter((o) => o.status !== 'cancelled');

    const revenue = U().round(active.reduce((sum, o) => sum + o.total, 0));
    const unitsSold = active.reduce(
      (sum, o) => sum + o.items.reduce((s, i) => s + i.qty, 0),
      0
    );

    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    const outOfStock = products.filter((p) => p.stock === 0);

    const statusCounts = {};
    Object.keys(STATUS).forEach((key) => {
      statusCounts[key] = orders.filter((o) => o.status === key).length;
    });

    const soldByProduct = new Map();
    active.forEach((o) => {
      o.items.forEach((item) => {
        const row = soldByProduct.get(item.productId) || {
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          qty: 0,
          revenue: 0
        };
        row.qty += item.qty;
        row.revenue = U().round(row.revenue + item.lineTotal);
        soldByProduct.set(item.productId, row);
      });
    });

    const topSelling = [...soldByProduct.values()]
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5);

    const recentOrders = [...orders]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 6);

    const inventoryValue = U().round(
      products.reduce((sum, p) => sum + p.price * p.stock, 0)
    );

    return {
      totalProducts: products.length,
      totalOrders: orders.length,
      activeOrders: active.length,
      revenue,
      unitsSold,
      lowStock,
      outOfStock,
      statusCounts,
      topSelling,
      recentOrders,
      inventoryValue
    };
  }

  /* ---------------------------------------------------------------- seed */

  function seed() {
    state = blankState();
    const at = (days) => new Date(Date.now() - days * 864e5).toISOString();

    function add(name, sku, category, price, stock, lowStockThreshold, days) {
      state.products.push({
        id: U().uid('p'),
        name,
        sku,
        category,
        price: U().round(price),
        stock,
        lowStockThreshold,
        createdAt: at(days),
        updatedAt: at(days)
      });
    }

    add('Aurora Wireless Headphones', 'AUR-HP-01', 'Audio', 129.99, 42, 10, 28);
    add('Nimbus Bluetooth Speaker', 'NIM-SP-02', 'Audio', 89.5, 8, 12, 27);
    add('Vertex USB-C Hub 7-in-1', 'VRT-HUB-07', 'Accessories', 59, 0, 8, 26);
    add('Lumen Desk Lamp', 'LMN-DL-03', 'Home', 45.25, 26, 6, 25);
    add('Orbit Ergonomic Mouse', 'ORB-MS-11', 'Accessories', 34.99, 63, 15, 24);
    add('Slate Mechanical Keyboard', 'SLT-KB-04', 'Accessories', 119, 17, 10, 22);
    add('Pulse Smart Watch', 'PLS-SW-05', 'Electronics', 199.99, 12, 8, 21);
    add('Cobalt 65W Charger', 'CBT-CH-65', 'Electronics', 39.99, 5, 10, 20);
    add('Meridian Notebook A5', 'MRD-NB-05', 'Office', 12.5, 140, 30, 19);
    add('Atlas Monitor Stand', 'ATL-MS-09', 'Office', 74.99, 0, 5, 18);
    add('Pebble Mini Projector', 'PBL-PJ-02', 'Electronics', 289, 9, 4, 16);

    const bySku = (sku) => state.products.find((p) => p.sku === sku);
    const order = (customer, lines, days) => createOrderInternal({
      customer,
      items: lines.map(([sku, qty]) => ({ productId: bySku(sku).id, qty }))
    }, at(days));
    const advance = (res, status, days) => {
      if (res.ok) setStatusInternal(res.order.id, status, at(days));
    };

    const o1 = order('Ayesha Rahman', [['AUR-HP-01', 2], ['ORB-MS-11', 1]], 9);
    advance(o1, 'processing', 9);
    advance(o1, 'shipped', 8);
    advance(o1, 'completed', 6);

    const o2 = order('Tanvir Hasan', [['PLS-SW-05', 1]], 6);
    advance(o2, 'processing', 6);
    advance(o2, 'shipped', 4);

    const o3 = order('Mira Chowdhury', [['SLT-KB-04', 1], ['CBT-CH-65', 1]], 4);
    advance(o3, 'processing', 3);

    order('Rafiq Islam', [['NIM-SP-02', 2], ['MRD-NB-05', 1]], 3);

    const o5 = order('Sadia Noor', [['LMN-DL-03', 1]], 2);
    if (o5.ok) cancelInternal(o5.order, at(1));

    const o6 = order('Imran Kabir', [['AUR-HP-01', 1], ['MRD-NB-05', 3]], 1);
    advance(o6, 'processing', 1);
    advance(o6, 'shipped', 0);
    advance(o6, 'completed', 0);

    recordActivity('system.seed', 'Demo workspace created with sample products, orders and stock history.');

    /* Keep the seeded activity readable. */
    state.activity = state.activity.slice(0, 40);
  }

  /* ---------------------------------------------------------------- init */

  function init() {
    if (state) return state;
    let parsed = null;
    const store = storage();
    if (store) {
      try {
        const raw = store.getItem(KEY);
        if (raw) parsed = JSON.parse(raw);
      } catch (err) {
        console.warn('[StockFlow] Saved data was unreadable, starting fresh:', err);
        parsed = null;
      }
    }
    if (parsed && Array.isArray(parsed.products)) {
      state = normalize(parsed);
    } else {
      seed();
      persist();
    }
    return state;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetDemo() {
    seed();
    persist();
    emit();
  }

  global.Store = {
    KEY,
    STATUS,
    init,
    subscribe,
    getState: () => state,
    getProduct,
    stats,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    setThreshold,
    createOrder,
    updateOrderStatus,
    cancelOrder,
    resetDemo
  };
})(typeof window !== 'undefined' ? window : globalThis);
