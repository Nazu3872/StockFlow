/* StockFlow — inventory control: stock levels, thresholds, movement history. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;

  const filters = { q: '', state: 'all' };

  const MOVEMENT_LABEL = {
    'stock-in': 'Stock in',
    'stock-out': 'Stock out',
    order: 'Order sale',
    cancel: 'Cancellation',
    threshold: 'Threshold'
  };

  function visibleProducts() {
    const q = filters.q.trim().toLowerCase();
    let rows = Store.getState().products.slice();
    if (q) rows = rows.filter((p) => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q));
    if (filters.state === 'low') rows = rows.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    if (filters.state === 'out') rows = rows.filter((p) => p.stock === 0);
    if (filters.state === 'healthy') rows = rows.filter((p) => p.stock > p.lowStockThreshold);
    return rows.sort((a, b) => {
      const rank = (p) => (p.stock === 0 ? 0 : p.stock <= p.lowStockThreshold ? 1 : 2);
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
  }

  function rowHtml(p) {
    const status = p.stock === 0
      ? '<span class="badge danger"><span class="dot"></span>Out of stock</span>'
      : p.stock <= p.lowStockThreshold
        ? '<span class="badge warn"><span class="dot"></span>Low stock</span>'
        : '<span class="badge ok"><span class="dot"></span>Healthy</span>';

    return `
      <tr>
        <td>
          <div class="cell-main">
            <strong>${Utils.escapeHtml(p.name)}</strong>
            <span class="mono subtle">${Utils.escapeHtml(p.sku)} · ${Utils.escapeHtml(p.category)}</span>
          </div>
        </td>
        <td class="num"><span class="stock-value ${p.stock === 0 ? 'is-out' : p.stock <= p.lowStockThreshold ? 'is-low' : ''}">${p.stock}</span></td>
        <td class="num hide-sm">${p.lowStockThreshold}</td>
        <td>${status}</td>
        <td class="row-actions">
          <div class="stepper">
            <button class="icon-btn" type="button" title="Remove one" data-act="dec" data-id="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>${UI.icon('minus', 15)}</button>
            <button class="icon-btn" type="button" title="Add one" data-act="inc" data-id="${p.id}">${UI.icon('plus', 15)}</button>
          </div>
          <button class="btn ghost sm" type="button" data-act="adjust" data-id="${p.id}">Adjust</button>
        </td>
      </tr>`;
  }

  function tableHtml() {
    if (!Store.getState().products.length) {
      return UI.empty({
        icon: 'layers',
        title: 'No inventory to track',
        message: 'Add products first — stock levels and history will appear here.',
        action: '<button class="btn primary" type="button" data-goto="products">Go to products</button>'
      });
    }
    const rows = visibleProducts();
    if (!rows.length) {
      return UI.empty({
        icon: 'search',
        title: 'No products match',
        message: 'Change the search or stock filter to see more products.',
        action: '<button class="btn ghost" type="button" data-act="reset">Reset filters</button>'
      });
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th class="num">On hand</th>
              <th class="num hide-sm">Threshold</th>
              <th>Status</th>
              <th class="row-actions"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>${rows.map(rowHtml).join('')}</tbody>
        </table>
      </div>`;
  }

  function historyHtml() {
    const movements = Store.getState().movements.slice(0, 14);
    if (!movements.length) {
      return UI.empty({
        icon: 'clock',
        title: 'No stock movements yet',
        message: 'Adjust stock or place an order and the history will build up here.'
      });
    }
    return `
      <ul class="history-list">
        ${movements.map((m) => `
          <li>
            <span class="movement-ico ${m.delta > 0 ? 'in' : 'out'}">${UI.icon(m.delta > 0 ? 'arrowDown' : 'arrowUp', 15)}</span>
            <div class="movement-main">
              <div class="movement-top">
                <strong>${Utils.escapeHtml(m.productName)}</strong>
                <span class="movement-delta ${m.delta > 0 ? 'in' : 'out'}">${m.delta > 0 ? '+' : ''}${m.delta}</span>
              </div>
              <p class="subtle">${MOVEMENT_LABEL[m.type] || m.type}${m.ref ? ` · ${Utils.escapeHtml(m.ref)}` : ''}${m.note ? ` · ${Utils.escapeHtml(m.note)}` : ''}</p>
            </div>
            <div class="movement-side">
              <span class="mono subtle">${m.before} → ${m.after}</span>
              <span class="subtle tiny">${Utils.timeAgo(m.at)}</span>
            </div>
          </li>`).join('')}
      </ul>`;
  }

  function render() {
    const products = Store.getState().products;
    const low = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    const out = products.filter((p) => p.stock === 0);
    const healthy = products.filter((p) => p.stock > p.lowStockThreshold);

    return `
      <section class="page">
        <div class="page-head">
          <div>
            <h1>Inventory</h1>
            <p>Adjust stock, tune thresholds and review every movement.</p>
          </div>
          <div class="head-actions">
            <button class="btn ghost" type="button" data-act="export-csv">${UI.icon('download', 16)} Export CSV</button>
            <button class="btn ghost" type="button" data-goto="products">${UI.icon('box', 16)} Manage products</button>
          </div>
        </div>

        ${out.length || low.length ? `
          <div class="alert-banner ${out.length ? 'danger' : 'warn'}">
            <span class="alert-ico">${UI.icon('alert', 18)}</span>
            <div>
              <strong>${out.length ? `${out.length} product${out.length > 1 ? 's' : ''} out of stock` : `${low.length} product${low.length > 1 ? 's' : ''} running low`}</strong>
              <p>${out.length ? Utils.escapeHtml(out.map((p) => p.name).join(', ')) : Utils.escapeHtml(low.map((p) => `${p.name} (${p.stock} left)`).join(', '))}</p>
            </div>
            <button class="btn ghost sm" type="button" data-act="filter-low">Review</button>
          </div>` : ''}

        <div class="mini-stats">
          <div class="mini-stat"><span class="subtle">Healthy</span><strong>${healthy.length}</strong></div>
          <div class="mini-stat"><span class="subtle">Low stock</span><strong class="text-warn">${low.length}</strong></div>
          <div class="mini-stat"><span class="subtle">Out of stock</span><strong class="text-danger">${out.length}</strong></div>
          <div class="mini-stat"><span class="subtle">Units on hand</span><strong>${Utils.number(products.reduce((s, p) => s + p.stock, 0))}</strong></div>
        </div>

        <div class="card table-card">
          <div class="toolbar inline">
            <label class="search-field" for="i-search">
              ${UI.icon('search', 16)}
              <input id="i-search" type="search" placeholder="Find a product or SKU…" value="${Utils.escapeHtml(filters.q)}" autocomplete="off">
            </label>
            <div class="segmented" role="group" aria-label="Filter by stock state">
              ${[['all', 'All'], ['low', 'Low'], ['out', 'Out'], ['healthy', 'Healthy']].map(([key, label]) => `
                <button class="seg ${filters.state === key ? 'active' : ''}" type="button" data-state="${key}">${label}</button>`).join('')}
            </div>
          </div>
          <div id="inventory-table">${tableHtml()}</div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h2>Stock movement history</h2>
              <p>Newest first · every adjustment and order is recorded</p>
            </div>
            <span class="card-tag">${Store.getState().movements.length} records</span>
          </div>
          <div id="movement-history">${historyHtml()}</div>
        </div>
      </section>`;
  }

  function refresh(root) {
    const table = root.querySelector('#inventory-table');
    if (table) table.innerHTML = tableHtml();
    root.querySelectorAll('[data-state]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.state === filters.state);
    });
  }

  function openAdjust(product) {
    const p = Store.getProduct(product.id) || product;
    const content = `
      <form id="adjust-form" novalidate autocomplete="off">
        <div class="adjust-summary">
          <div>
            <span class="subtle">Product</span>
            <strong>${Utils.escapeHtml(p.name)}</strong>
            <span class="mono subtle">${Utils.escapeHtml(p.sku)}</span>
          </div>
          <div class="adjust-current">
            <span class="subtle">On hand</span>
            <strong>${p.stock}</strong>
          </div>
        </div>

        <div class="form-grid">
          <div class="field span-2">
            <label>Adjustment</label>
            <div class="segmented wide" role="group" aria-label="Adjustment direction">
              <button class="seg active" type="button" data-mode="in" aria-pressed="true">Add stock</button>
              <button class="seg" type="button" data-mode="out" aria-pressed="false">Remove stock</button>
            </div>
          </div>
          <div class="field">
            <label for="a-qty">Quantity</label>
            <input id="a-qty" type="number" min="1" step="1" value="1" data-autofocus>
            <p class="field-error" data-error="qty"></p>
          </div>
          <div class="field">
            <label for="a-threshold">Low-stock threshold</label>
            <input id="a-threshold" type="number" min="0" step="1" value="${p.lowStockThreshold}">
            <p class="field-error" data-error="threshold"></p>
          </div>
          <div class="field span-2">
            <label for="a-note">Note <span class="subtle">(optional)</span></label>
            <input id="a-note" maxlength="120" placeholder="e.g. New supplier delivery, damaged units…">
          </div>
        </div>
        <p class="hint" id="a-preview">After: ${p.stock + 1} units</p>
      </form>`;

    const wrap = UI.openModal({
      title: 'Adjust stock',
      subtitle: 'Changes are written to the stock movement history.',
      content,
      footer: `
        <button class="btn ghost" type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit" form="adjust-form">Apply adjustment</button>`
    });

    const form = wrap.querySelector('#adjust-form');
    const qtyInput = form.querySelector('#a-qty');
    const thresholdInput = form.querySelector('#a-threshold');
    const noteInput = form.querySelector('#a-note');
    const preview = form.querySelector('#a-preview');
    let mode = 'in';

    function updatePreview() {
      const qty = Number(qtyInput.value) || 0;
      const after = p.stock + (mode === 'in' ? qty : -qty);
      preview.textContent = after < 0
        ? `Only ${p.stock} units available — remove fewer.`
        : `After: ${after} units`;
      preview.classList.toggle('text-danger', after < 0);
    }

    wrap.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        wrap.querySelectorAll('[data-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        updatePreview();
      });
    });
    qtyInput.addEventListener('input', updatePreview);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      wrap.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });

      const qty = Number(qtyInput.value);
      const threshold = Number(thresholdInput.value);
      if (!Number.isInteger(qty) || qty < 1) {
        form.querySelector('[data-error="qty"]').textContent = 'Enter a whole number, 1 or more.';
        return;
      }
      if (!Number.isInteger(threshold) || threshold < 0) {
        form.querySelector('[data-error="threshold"]').textContent = 'Enter 0 or more.';
        return;
      }
      if (mode === 'out' && qty > p.stock) {
        form.querySelector('[data-error="qty"]').textContent = `Cannot remove ${qty} — only ${p.stock} on hand.`;
        return;
      }

      const result = Store.adjustStock(p.id, mode === 'in' ? qty : -qty, noteInput.value.trim());
      if (!result.ok) {
        UI.toast(result.error, 'error');
        return;
      }
      const thresholdResult = Store.setThreshold(p.id, threshold);
      if (!thresholdResult.ok) {
        UI.toast(thresholdResult.error, 'error');
        return;
      }
      UI.closeModal();
      UI.toast(`Stock updated for "${p.name}".`);
    });
  }

  async function quickAdjust(product, delta) {
    const result = Store.adjustStock(product.id, delta, '');
    if (!result.ok) {
      UI.toast(result.error, 'error');
      return;
    }
    UI.toast(`${result.product.name}: ${delta > 0 ? '+' : ''}${delta} → ${result.product.stock} unit${result.product.stock === 1 ? '' : 's'}.`);
  }

  function exportStockReport() {
    const products = visibleProducts();
    if (!products.length) {
      UI.toast('There is no stock data to export.', 'error');
      return;
    }
    const headers = ['Product', 'SKU', 'Category', 'On Hand', 'Threshold', 'Status', 'Unit Price', 'Stock Value'];
    const rows = products.map((p) => ({
      'Product': p.name,
      'SKU': p.sku,
      'Category': p.category,
      'On Hand': p.stock,
      'Threshold': p.lowStockThreshold,
      'Status': p.stock === 0 ? 'Out of stock' : p.stock <= p.lowStockThreshold ? 'Low stock' : 'Healthy',
      'Unit Price': p.price,
      'Stock Value': Utils.round(p.price * p.stock)
    }));
    CSV.download(`stockflow-stock-report-${CSV.stamp()}.csv`, CSV.toCsv(headers, rows));
    UI.toast(`Exported ${rows.length} stock row${rows.length === 1 ? '' : 's'} to CSV.`);
  }

  function bind(root) {
    const search = root.querySelector('#i-search');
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
      const stateBtn = e.target.closest('[data-state]');
      if (stateBtn) {
        filters.state = stateBtn.dataset.state;
        refresh(root);
        return;
      }
      const trigger = e.target.closest('[data-act]');
      if (!trigger) return;
      const id = trigger.dataset.id;
      const product = id ? Store.getProduct(id) : null;
      const act = trigger.dataset.act;

      if (act === 'adjust' && product) openAdjust(product);
      else if (act === 'inc' && product) quickAdjust(product, 1);
      else if (act === 'dec' && product) quickAdjust(product, -1);
      else if (act === 'export-csv') exportStockReport();
      else if (act === 'filter-low') {
        filters.state = 'low';
        refresh(root);
      } else if (act === 'reset') {
        filters.q = '';
        filters.state = 'all';
        search.value = '';
        refresh(root);
      }
    });
  }

  global.Inventory = { render, bind, openAdjust };
})(window);
