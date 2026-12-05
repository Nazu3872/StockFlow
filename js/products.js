/* StockFlow — product catalogue screen. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;

  const filters = { q: '', category: 'all', sort: 'name-asc' };

  function categories() {
    return [...new Set(Store.getState().products.map((p) => p.category))].sort((a, b) => a.localeCompare(b));
  }

  function visibleProducts() {
    const q = filters.q.trim().toLowerCase();
    let rows = Store.getState().products.slice();

    if (q) {
      rows = rows.filter((p) => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q));
    }
    if (filters.category !== 'all') {
      rows = rows.filter((p) => p.category === filters.category);
    }

    const [key, dir] = filters.sort.split('-');
    const mul = dir === 'desc' ? -1 : 1;
    rows.sort((a, b) => {
      let result;
      if (key === 'name') result = a.name.localeCompare(b.name);
      else if (key === 'created') result = String(a.createdAt).localeCompare(String(b.createdAt));
      else result = (Number(a[key]) || 0) - (Number(b[key]) || 0);
      if (result === 0) result = a.name.localeCompare(b.name);
      return result * mul;
    });
    return rows;
  }

  function stockCell(product) {
    if (product.stock === 0) return '<span class="badge danger">Out of stock</span>';
    if (product.stock <= product.lowStockThreshold) return `<span class="badge warn">${product.stock} · Low</span>`;
    return `<span class="badge ok">${product.stock}</span>`;
  }

  function rowsHtml(rows) {
    return rows.map((p) => `
      <tr>
        <td>
          <div class="cell-main">
            <strong>${Utils.escapeHtml(p.name)}</strong>
            <span class="mono subtle">${Utils.escapeHtml(p.sku)}</span>
          </div>
        </td>
        <td><span class="tag">${Utils.escapeHtml(p.category)}</span></td>
        <td class="num">${Utils.money(p.price)}</td>
        <td>${stockCell(p)}</td>
        <td class="num hide-sm">${p.lowStockThreshold}</td>
        <td class="hide-sm">${Utils.date(p.createdAt)}</td>
        <td class="row-actions">
          <button class="icon-btn" type="button" title="Edit ${Utils.escapeHtml(p.name)}" data-act="edit" data-id="${p.id}">${UI.icon('edit', 16)}</button>
          <button class="icon-btn danger-hover" type="button" title="Delete ${Utils.escapeHtml(p.name)}" data-act="delete" data-id="${p.id}">${UI.icon('trash', 16)}</button>
        </td>
      </tr>`).join('');
  }

  function tableHtml() {
    const rows = visibleProducts();
    if (!Store.getState().products.length) {
      return UI.empty({
        icon: 'box',
        title: 'No products yet',
        message: 'Add your first product to start tracking stock and orders.',
        action: '<button class="btn primary" type="button" data-act="add">Add product</button>'
      });
    }
    if (!rows.length) {
      return UI.empty({
        icon: 'search',
        title: 'No matches',
        message: 'Try a different search term, category or sort order.',
        action: '<button class="btn ghost" type="button" data-act="clear">Clear filters</button>'
      });
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th class="num">Price</th>
              <th>Stock</th>
              <th class="num hide-sm">Low-stock at</th>
              <th class="hide-sm">Added</th>
              <th class="row-actions"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>${rowsHtml(rows)}</tbody>
        </table>
      </div>`;
  }

  function render() {
    const cats = categories();
    return `
      <section class="page">
        <div class="page-head">
          <div>
            <h1>Products</h1>
            <p>Manage the catalogue, pricing and stock thresholds.</p>
          </div>
          <button class="btn primary" type="button" data-act="add">${UI.icon('plus', 16)} Add product</button>
        </div>

        <div class="toolbar card">
          <label class="search-field" for="p-search">
            ${UI.icon('search', 16)}
            <input id="p-search" type="search" placeholder="Search name, SKU or category…" value="${Utils.escapeHtml(filters.q)}" autocomplete="off">
          </label>
          <div class="toolbar-group">
            <label class="sr-only" for="p-category">Filter by category</label>
            <select id="p-category" class="select">
              <option value="all">All categories</option>
              ${cats.map((c) => `<option value="${Utils.escapeHtml(c)}" ${filters.category === c ? 'selected' : ''}>${Utils.escapeHtml(c)}</option>`).join('')}
            </select>
            <label class="sr-only" for="p-sort">Sort products</label>
            <select id="p-sort" class="select">
              <option value="name-asc" ${filters.sort === 'name-asc' ? 'selected' : ''}>Name A–Z</option>
              <option value="name-desc" ${filters.sort === 'name-desc' ? 'selected' : ''}>Name Z–A</option>
              <option value="price-asc" ${filters.sort === 'price-asc' ? 'selected' : ''}>Price ↑</option>
              <option value="price-desc" ${filters.sort === 'price-desc' ? 'selected' : ''}>Price ↓</option>
              <option value="stock-asc" ${filters.sort === 'stock-asc' ? 'selected' : ''}>Stock ↑</option>
              <option value="stock-desc" ${filters.sort === 'stock-desc' ? 'selected' : ''}>Stock ↓</option>
              <option value="created-desc" ${filters.sort === 'created-desc' ? 'selected' : ''}>Newest first</option>
            </select>
          </div>
        </div>

        <div class="card table-card">
          <div class="table-meta">
            <span id="p-count">${visibleProducts().length} of ${Store.getState().products.length} products</span>
            <span class="subtle">Thresholds trigger low-stock alerts</span>
          </div>
          <div id="products-table">${tableHtml()}</div>
        </div>
      </section>`;
  }

  function field(label, id, inputHtml, hint) {
    return `
      <div class="field">
        <label for="${id}">${label}</label>
        ${inputHtml}
        ${hint ? `<p class="hint">${hint}</p>` : ''}
        <p class="field-error" data-error="${id.replace('f-', '')}"></p>
      </div>`;
  }

  function openForm(product) {
    const editing = Boolean(product);
    const p = product || { name: '', sku: '', category: '', price: '', stock: 0, lowStockThreshold: 5 };
    const cats = categories();

    const content = `
      <form id="product-form" class="form-grid" novalidate autocomplete="off">
        ${field('Product name', 'f-name', `<input id="f-name" name="name" data-autofocus value="${Utils.escapeHtml(p.name)}" placeholder="e.g. Aurora Wireless Headphones">`)}
        ${field('SKU', 'f-sku', `<input id="f-sku" name="sku" class="mono" value="${Utils.escapeHtml(p.sku)}" placeholder="AUR-HP-01" maxlength="20" style="text-transform:uppercase">`, '3–20 letters, numbers or dashes. Must be unique.')}
        <div class="field">
          <label for="f-category">Category</label>
          <input id="f-category" name="category" list="category-options" value="${Utils.escapeHtml(p.category)}" placeholder="e.g. Audio">
          <datalist id="category-options">
            ${cats.map((c) => `<option value="${Utils.escapeHtml(c)}"></option>`).join('')}
          </datalist>
          <p class="field-error" data-error="category"></p>
        </div>
        ${field('Price (USD)', 'f-price', `<input id="f-price" name="price" type="number" min="0" step="0.01" value="${p.price}" placeholder="0.00">`)}
        ${field('Stock quantity', 'f-stock', `<input id="f-stock" name="stock" type="number" min="0" step="1" value="${p.stock}">`)}
        ${field('Low-stock threshold', 'f-threshold', `<input id="f-threshold" name="lowStockThreshold" type="number" min="0" step="1" value="${p.lowStockThreshold}">`, 'Alert when stock falls to or below this number.')}
      </form>`;

    const wrap = UI.openModal({
      title: editing ? 'Edit product' : 'Add product',
      subtitle: editing ? `Editing ${p.name}` : 'New products start with the stock you enter here.',
      size: 'md',
      content,
      footer: `
        <button class="btn ghost" type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit" form="product-form">${editing ? 'Save changes' : 'Create product'}</button>`
    });

    const form = wrap.querySelector('#product-form');

    function clearErrors() {
      wrap.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
      wrap.querySelectorAll('.field').forEach((el) => el.classList.remove('has-error'));
    }

    function showErrors(errors) {
      Object.entries(errors).forEach(([key, message]) => {
        const el = wrap.querySelector(`[data-error="${key}"]`);
        if (el) {
          el.textContent = message;
          el.closest('.field').classList.add('has-error');
        }
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors();
      const data = {
        name: form.elements.name.value,
        sku: form.elements.sku.value,
        category: form.elements.category.value,
        price: form.elements.price.value,
        stock: form.elements.stock.value === '' ? -1 : Number(form.elements.stock.value),
        lowStockThreshold: form.elements.lowStockThreshold.value === '' ? -1 : Number(form.elements.lowStockThreshold.value)
      };
      const result = editing ? Store.updateProduct(product.id, data) : Store.addProduct(data);
      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        UI.toast(result.error || 'Could not save the product.', 'error');
        return;
      }
      UI.closeModal();
      UI.toast(editing ? `Saved "${result.product.name}".` : `Created "${result.product.name}".`);
    });
  }

  async function removeProduct(id) {
    const product = Store.getProduct(id);
    if (!product) return;
    const ok = await UI.confirm({
      title: 'Delete product?',
      message: `"${Utils.escapeHtml(product.name)}" (${Utils.escapeHtml(product.sku)}) will be removed from the catalogue. Past orders keep their own copy of this item.`,
      confirmLabel: 'Delete product',
      danger: true
    });
    if (!ok) return;
    const result = Store.deleteProduct(id);
    if (result.ok) UI.toast('Product deleted.');
    else UI.toast(result.error, 'error');
  }

  function refresh(root) {
    const box = root.querySelector('#products-table');
    const count = root.querySelector('#p-count');
    if (box) box.innerHTML = tableHtml();
    if (count) count.textContent = `${visibleProducts().length} of ${Store.getState().products.length} products`;
  }

  function bind(root) {
    const search = root.querySelector('#p-search');
    search.addEventListener('input', Utils.debounce(() => {
      filters.q = search.value;
      refresh(root);
    }, 150));

    root.querySelector('#p-category').addEventListener('change', (e) => {
      filters.category = e.target.value;
      refresh(root);
    });

    root.querySelector('#p-sort').addEventListener('change', (e) => {
      filters.sort = e.target.value;
      refresh(root);
    });

    root.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-act]');
      if (!trigger) return;
      const act = trigger.dataset.act;
      if (act === 'add') openForm(null);
      else if (act === 'edit') openForm(Store.getProduct(trigger.dataset.id));
      else if (act === 'delete') removeProduct(trigger.dataset.id);
      else if (act === 'clear') {
        filters.q = '';
        filters.category = 'all';
        filters.sort = 'name-asc';
        const host = root.closest('.view') || root;
        host.querySelector('#p-search').value = '';
        host.querySelector('#p-category').value = 'all';
        host.querySelector('#p-sort').value = 'name-asc';
        refresh(root);
      }
    });
  }

  global.Products = { render, bind, openForm };
})(window);
