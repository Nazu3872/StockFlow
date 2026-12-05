/* StockFlow — order management with stock side-effects and lifecycle rules. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;

  const filters = { q: '', status: 'all' };

  const STATUS_ORDER = ['pending', 'processing', 'shipped', 'completed', 'cancelled'];

  function visibleOrders() {
    const q = filters.q.trim().toLowerCase();
    let rows = Store.getState().orders.slice();
    if (q) {
      rows = rows.filter((o) =>
        `${o.orderNo} ${o.customer} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q)
      );
    }
    if (filters.status !== 'all') rows = rows.filter((o) => o.status === filters.status);
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  function itemCount(order) {
    return order.items.reduce((sum, i) => sum + i.qty, 0);
  }

  function tableHtml() {
    if (!Store.getState().orders.length) {
      return UI.empty({
        icon: 'cart',
        title: 'No orders yet',
        message: 'Create an order — stock is deducted automatically and recorded in inventory history.',
        action: '<button class="btn primary" type="button" data-act="new">Create order</button>'
      });
    }
    const rows = visibleOrders();
    if (!rows.length) {
      return UI.empty({
        icon: 'search',
        title: 'No orders match',
        message: 'Try a different search term or status filter.',
        action: '<button class="btn ghost" type="button" data-act="reset">Clear filters</button>'
      });
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th class="num hide-sm">Items</th>
              <th class="num">Total</th>
              <th>Status</th>
              <th class="row-actions"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((o) => `
              <tr class="clickable" data-act="view" data-id="${o.id}" tabindex="0" role="button" aria-label="View order ${o.orderNo}">
                <td>
                  <div class="cell-main">
                    <strong class="mono">${o.orderNo}</strong>
                    <span class="subtle">${Utils.date(o.createdAt)}</span>
                  </div>
                </td>
                <td>${Utils.escapeHtml(o.customer)}</td>
                <td class="num hide-sm">${itemCount(o)}</td>
                <td class="num strong">${Utils.money(o.total)}</td>
                <td>${UI.statusBadge(o.status)}</td>
                <td class="row-actions">
                  <button class="btn ghost sm" type="button" data-act="view" data-id="${o.id}">View ${UI.icon('chevron', 14)}</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function render() {
    const state = Store.getState();
    const counts = { all: state.orders.length };
    STATUS_ORDER.forEach((s) => { counts[s] = state.orders.filter((o) => o.status === s).length; });

    return `
      <section class="page">
        <div class="page-head">
          <div>
            <h1>Orders</h1>
            <p>Create, progress and cancel customer orders. Stock updates automatically.</p>
          </div>
          <div class="head-actions">
            <button class="btn ghost" type="button" data-act="export-csv">${UI.icon('download', 16)} Export CSV</button>
            <button class="btn primary" type="button" data-act="new">${UI.icon('plus', 16)} Create order</button>
          </div>
        </div>

        <div class="card table-card">
          <div class="toolbar inline wrap">
            <label class="search-field" for="o-search">
              ${UI.icon('search', 16)}
              <input id="o-search" type="search" placeholder="Search order number, customer or product…" value="${Utils.escapeHtml(filters.q)}" autocomplete="off">
            </label>
            <div class="segmented pill-scroll" role="group" aria-label="Filter orders by status">
              <button class="seg ${filters.status === 'all' ? 'active' : ''}" type="button" data-status="all">All <span class="seg-count">${counts.all}</span></button>
              ${STATUS_ORDER.map((s) => `
                <button class="seg ${filters.status === s ? 'active' : ''}" type="button" data-status="${s}">
                  ${Store.STATUS[s].label} <span class="seg-count">${counts[s]}</span>
                </button>`).join('')}
            </div>
          </div>
          <div id="orders-table">${tableHtml()}</div>
        </div>
      </section>`;
  }

  function refresh(root) {
    const table = root.querySelector('#orders-table');
    if (table) table.innerHTML = tableHtml();
    root.querySelectorAll('[data-status]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.status === filters.status);
    });
  }

  /* ------------------------------------------------------- create order */

  function openCreate() {
    const products = Store.getState().products.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (!products.length) {
      UI.toast('Add a product before creating an order.', 'error');
      global.App.navigate('products');
      return;
    }

    const options = products.map((p) => `
      <option value="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>
        ${Utils.escapeHtml(p.name)} — ${Utils.money(p.price)}${p.stock === 0 ? ' (out of stock)' : ` · ${p.stock} in stock`}
      </option>`).join('');

    const content = `
      <form id="order-form" novalidate autocomplete="off">
        <div class="field">
          <label for="o-customer">Customer name</label>
          <input id="o-customer" maxlength="60" placeholder="e.g. Ayesha Rahman" data-autofocus>
          <p class="field-error" data-error="customer"></p>
        </div>

        <div class="order-lines-head">
          <span>Products</span>
          <span class="subtle">Stock is reserved when the order is created</span>
        </div>
        <div id="order-lines" class="order-lines"></div>
        <button class="btn ghost sm" type="button" id="add-line">${UI.icon('plus', 15)} Add product line</button>

        <div class="order-total-row">
          <span>Order total</span>
          <strong id="order-total">$0.00</strong>
        </div>
        <p class="form-error" data-error="form"></p>
      </form>`;

    const wrap = UI.openModal({
      title: 'Create order',
      subtitle: 'Stock is checked and deducted for every line before the order is saved.',
      size: 'lg',
      content,
      footer: `
        <button class="btn ghost" type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit" form="order-form">Create order</button>`
    });

    const form = wrap.querySelector('#order-form');
    const linesHost = wrap.querySelector('#order-lines');
    const totalEl = wrap.querySelector('#order-total');
    const formError = wrap.querySelector('[data-error="form"]');

    function lineHtml(selectedId) {
      return `
        <div class="order-line" data-line>
          <div class="line-product">
            <select class="select" data-line-product aria-label="Product">
              ${products.map((p) => `
                <option value="${p.id}" ${p.id === selectedId ? 'selected' : ''} ${p.stock === 0 ? 'disabled' : ''}>
                  ${Utils.escapeHtml(p.name)} — ${Utils.money(p.price)}${p.stock === 0 ? ' (out of stock)' : ` · ${p.stock} in stock`}
                </option>`).join('')}
            </select>
            <span class="line-stock subtle" data-line-stock></span>
          </div>
          <input class="input qty-input" type="number" min="1" step="1" value="1" data-line-qty aria-label="Quantity">
          <span class="line-total" data-line-total>$0.00</span>
          <button class="icon-btn danger-hover" type="button" data-remove-line aria-label="Remove line">${UI.icon('x', 15)}</button>
        </div>`;
    }

    function recalc() {
      let total = 0;
      const lines = [...linesHost.querySelectorAll('[data-line]')];
      lines.forEach((line) => {
        const product = Store.getProduct(line.querySelector('[data-line-product]').value);
        const qty = Number(line.querySelector('[data-line-qty]').value) || 0;
        const totalElLine = line.querySelector('[data-line-total]');
        const stockEl = line.querySelector('[data-line-stock]');
        if (!product) {
          totalElLine.textContent = '—';
          return;
        }
        totalElLine.textContent = Utils.money(Utils.round(product.price * Math.max(0, qty)));
        total += Utils.round(product.price * Math.max(0, qty));
        if (stockEl) {
          stockEl.textContent = `${product.stock} in stock`;
          stockEl.classList.toggle('text-danger', qty > product.stock);
        }
        line.classList.toggle('line-invalid', qty > product.stock || qty < 1);
      });
      totalEl.textContent = Utils.money(total);
    }

    function addLine() {
      const firstAvailable = products.find((p) => p.stock > 0);
      linesHost.insertAdjacentHTML('beforeend', lineHtml(firstAvailable ? firstAvailable.id : products[0].id));
      recalc();
    }

    linesHost.addEventListener('input', recalc);
    linesHost.addEventListener('change', recalc);
    linesHost.addEventListener('click', (e) => {
      if (!e.target.closest('[data-remove-line]')) return;
      e.target.closest('[data-line]').remove();
      if (!linesHost.querySelector('[data-line]')) addLine();
      recalc();
    });
    wrap.querySelector('#add-line').addEventListener('click', addLine);

    addLine();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      formError.textContent = '';
      wrap.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });

      const customer = form.querySelector('#o-customer').value.trim();
      if (customer.length < 2) {
        form.querySelector('[data-error="customer"]').textContent = 'Enter a customer name.';
        return;
      }

      const items = [...linesHost.querySelectorAll('[data-line]')].map((line) => ({
        productId: line.querySelector('[data-line-product]').value,
        qty: Number(line.querySelector('[data-line-qty]').value)
      })).filter((item) => item.productId);

      if (!items.length) {
        formError.textContent = 'Add at least one product.';
        return;
      }

      const result = Store.createOrder({ customer, items });
      if (!result.ok) {
        formError.textContent = result.error;
        UI.toast(result.error, 'error');
        return;
      }
      UI.closeModal();
      UI.toast(`Order ${result.order.orderNo} created — ${Utils.money(result.order.total)}.`);
    });
  }

  /* ------------------------------------------------------- order detail */

  function canCancel(order) {
    return order.status !== 'completed' && order.status !== 'cancelled';
  }

  function openDetails(orderId) {
    const order = Store.getState().orders.find((o) => o.id === orderId);
    if (!order) {
      UI.toast('That order no longer exists.', 'error');
      return;
    }

    const nextStatuses = (Store.STATUS[order.status].next || []).filter((s) => s !== 'cancelled');

    const content = `
      <div class="order-meta">
        <div><span class="subtle">Customer</span><strong>${Utils.escapeHtml(order.customer)}</strong></div>
        <div><span class="subtle">Created</span><strong>${Utils.dateTime(order.createdAt)}</strong></div>
        <div><span class="subtle">Items</span><strong>${itemCount(order)} units</strong></div>
        <div><span class="subtle">Total</span><strong>${Utils.money(order.total)}</strong></div>
      </div>

      <div class="table-wrap">
        <table class="data-table compact">
          <thead>
            <tr><th>Item</th><th class="num">Price</th><th class="num">Qty</th><th class="num">Line total</th></tr>
          </thead>
          <tbody>
            ${order.items.map((i) => `
              <tr>
                <td>
                  <div class="cell-main">
                    <strong>${Utils.escapeHtml(i.name)}</strong>
                    <span class="mono subtle">${Utils.escapeHtml(i.sku)}</span>
                  </div>
                </td>
                <td class="num">${Utils.money(i.price)}</td>
                <td class="num">${i.qty}</td>
                <td class="num strong">${Utils.money(i.lineTotal)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="detail-columns">
        <div>
          <h3 class="subhead">Status timeline</h3>
          <ol class="timeline">
            ${order.history.map((h) => `
              <li>
                <span class="timeline-dot ${h.status === 'cancelled' ? 'danger' : h.status === 'completed' ? 'ok' : ''}"></span>
                <div>
                  <strong>${Store.STATUS[h.status] ? Store.STATUS[h.status].label : h.status}</strong>
                  <span class="subtle">${Utils.dateTime(h.at)}</span>
                  ${h.note ? `<p class="subtle tiny">${Utils.escapeHtml(h.note)}</p>` : ''}
                </div>
              </li>`).join('')}
          </ol>
        </div>
        <div class="detail-controls">
          <h3 class="subhead">Update status</h3>
          ${nextStatuses.length ? `
            <label class="sr-only" for="o-status">Next status</label>
            <select id="o-status" class="select">
              ${nextStatuses.map((s) => `<option value="${s}">${Store.STATUS[s].label}</option>`).join('')}
            </select>
            <button class="btn primary sm" type="button" id="apply-status">Update order</button>
            <p class="hint">Only valid next steps are offered.</p>` : `
            <p class="hint">${order.status === 'completed' ? 'Completed orders are final and cannot be changed.' : 'This order is closed.'}</p>`}
          ${canCancel(order) ? `<button class="btn danger sm" type="button" id="cancel-order">Cancel order &amp; restore stock</button>` : ''}
        </div>
      </div>`;

    const wrap = UI.openModal({
      title: `Order ${order.orderNo}`,
      subtitle: `Placed ${Utils.timeAgo(order.createdAt)}`,
      size: 'lg',
      content,
      footer: `
        ${UI.statusBadge(order.status)}
        <button class="btn ghost" type="button" data-close>Close</button>`
    });

    const applyBtn = wrap.querySelector('#apply-status');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        const next = wrap.querySelector('#o-status').value;
        const result = Store.updateOrderStatus(order.id, next);
        if (!result.ok) {
          UI.toast(result.error, 'error');
          return;
        }
        UI.closeModal();
        UI.toast(`Order ${order.orderNo} moved to ${Store.STATUS[next].label}.`);
      });
    }

    const cancelBtn = wrap.querySelector('#cancel-order');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', async () => {
        const ok = await UI.confirm({
          title: 'Cancel this order?',
          message: `Order ${order.orderNo} will be marked cancelled and its ${itemCount(order)} units will be returned to stock. This cannot be undone.`,
          confirmLabel: 'Cancel order',
          cancelLabel: 'Keep order',
          danger: true
        });
        if (!ok) return;
        const result = Store.cancelOrder(order.id);
        if (!result.ok) {
          UI.toast(result.error, 'error');
          return;
        }
        UI.closeModal();
        UI.toast(`Order ${order.orderNo} cancelled — stock restored.`, 'info');
      });
    }
  }

  function exportOrders() {
    const orders = visibleOrders();
    if (!orders.length) {
      UI.toast('There are no orders to export.', 'error');
      return;
    }
    const headers = ['Order No', 'Customer', 'Created', 'Status', 'Product', 'SKU', 'Qty', 'Unit Price', 'Line Total', 'Order Total'];
    const rows = [];
    orders.forEach((o) => {
      o.items.forEach((item) => {
        rows.push({
          'Order No': o.orderNo,
          'Customer': o.customer,
          'Created': Utils.date(o.createdAt),
          'Status': Store.STATUS[o.status].label,
          'Product': item.name,
          'SKU': item.sku,
          'Qty': item.qty,
          'Unit Price': item.price,
          'Line Total': item.lineTotal,
          'Order Total': o.total
        });
      });
    });
    CSV.download(`stockflow-orders-${CSV.stamp()}.csv`, CSV.toCsv(headers, rows));
    UI.toast(`Exported ${orders.length} order${orders.length === 1 ? '' : 's'} to CSV.`);
  }

  /* ---------------------------------------------------------------- bind */

  function bind(root) {
    const search = root.querySelector('#o-search');
    search.addEventListener('input', Utils.debounce(() => {
      filters.q = search.value;
      refresh(root);
    }, 150));

    root.addEventListener('click', (e) => {
      const goto = e.target.closest('[data-goto]');
      if (goto) {
        global.App.navigate(goto.dataset.goto);
        return;
      }
      const statusBtn = e.target.closest('[data-status]');
      if (statusBtn && statusBtn.dataset.status) {
        filters.status = statusBtn.dataset.status;
        refresh(root);
        return;
      }
      const trigger = e.target.closest('[data-act]');
      if (!trigger) return;
      const act = trigger.dataset.act;
      if (act === 'new') openCreate();
      else if (act === 'view') openDetails(trigger.dataset.id);
      else if (act === 'export-csv') exportOrders();
      else if (act === 'reset') {
        filters.q = '';
        filters.status = 'all';
        search.value = '';
        refresh(root);
      }
    });

    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('tr[data-act="view"]');
      if (!row) return;
      e.preventDefault();
      openDetails(row.dataset.id);
    });
  }

  global.Orders = { render, bind, openCreate, openDetails };
})(window);
