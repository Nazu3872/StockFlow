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
          <div class="head-actions">
            <button class="btn ghost" type="button" data-act="export">${UI.icon('download', 16)} Export CSV</button>
            <button class="btn ghost" type="button" data-act="import">${UI.icon('upload', 16)} Import CSV</button>
            <button class="btn primary" type="button" data-act="add">${UI.icon('plus', 16)} Add product</button>
          </div>
        </div>

        <input type="file" id="product-import" accept=".csv,text/csv" hidden>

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

  /* ------------------------------------------------------------ csv I/O */

  const CSV_HEADERS = ['Product Name', 'SKU', 'Category', 'Price', 'Stock', 'Low Stock Threshold'];

  function csvRow(product) {
    return {
      'Product Name': product.name,
      'SKU': product.sku,
      'Category': product.category,
      'Price': product.price,
      'Stock': product.stock,
      'Low Stock Threshold': product.lowStockThreshold
    };
  }

  function exportProducts() {
    const rows = Store.getState().products.map(csvRow);
    if (!rows.length) {
      UI.toast('There are no products to export.', 'error');
      return;
    }
    CSV.download(`stockflow-products-${CSV.stamp()}.csv`, CSV.toCsv(CSV_HEADERS, rows));
    UI.toast(`Exported ${rows.length} product${rows.length === 1 ? '' : 's'} to CSV.`);
  }

  function pick(row, keys) {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== '') return row[key];
    }
    return '';
  }

  function importProducts(file) {
    const reader = new FileReader();
    reader.onload = () => runImport(String(reader.result || ''), file.name);
    reader.onerror = () => UI.toast('Could not read that file.', 'error');
    reader.readAsText(file);
  }

  function runImport(text, filename) {
    const { headers, rows } = CSV.parse(text);
    if (!headers.length || !rows.length) {
      UI.toast('That CSV has no data rows to import.', 'error');
      return;
    }
    if (!headers.includes('sku') || !headers.includes('product_name')) {
      UI.toast('CSV needs at least "Product Name" and "SKU" columns.', 'error');
      return;
    }

    const failures = [];
    let created = 0;

    rows.forEach((row, index) => {
      const line = index + 2; /* +1 header, +1 for 1-based lines */
      const stock = pick(row, ['stock', 'quantity', 'stock_quantity']);
      const threshold = pick(row, ['low_stock_threshold', 'lowstockthreshold', 'threshold']);
      const data = {
        name: pick(row, ['product_name', 'name', 'product']),
        sku: pick(row, ['sku', 'code']),
        category: pick(row, ['category']),
        price: pick(row, ['price', 'unit_price']),
        stock: stock === '' ? -1 : Number(stock),
        lowStockThreshold: threshold === '' ? -1 : Number(threshold)
      };

      const result = Store.addProduct(data);
      if (result.ok) {
        created += 1;
      } else {
        const detail = result.errors ? Object.values(result.errors)[0] : result.error;
        failures.push({ line, sku: data.sku || '—', message: detail });
      }
    });

    showImportResult({ filename, created, failures, total: rows.length });
  }

  function showImportResult(result) {
    const failureRows = result.failures.map((f) => `
      <li>
        <span class="mono subtle">Line ${f.line}</span>
        <strong class="mono">${Utils.escapeHtml(f.sku)}</strong>
        <span>${Utils.escapeHtml(f.message)}</span>
      </li>`).join('');

    UI.openModal({
      title: result.created ? 'Import finished' : 'Nothing imported',
      subtitle: result.filename ? `From ${result.filename}` : '',
      size: 'md',
      content: `
        <div class="import-summary">
          <div><span class="subtle">Rows read</span><strong>${result.total}</strong></div>
          <div><span class="subtle">Products added</span><strong class="text-ok">${result.created}</strong></div>
          <div><span class="subtle">Skipped</span><strong class="${result.failures.length ? 'text-danger' : ''}">${result.failures.length}</strong></div>
        </div>
        ${result.failures.length ? `
          <div class="import-failures">
            <h3 class="subhead">Skipped rows</h3>
            <ul>${failureRows}</ul>
          </div>` : `<p class="hint">Every row was imported successfully.</p>`}
      `,
      footer: `<button class="btn primary" type="button" data-close>Done</button>`
    });

    if (result.created) {
      UI.toast(`Imported ${result.created} product${result.created === 1 ? '' : 's'}${result.failures.length ? `, skipped ${result.failures.length}` : ''}.`);
    } else {
      UI.toast('No products were imported — check the skipped rows.', 'error');
    }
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

    root.addEventListener('change', (e) => {
      if (!e.target || e.target.id !== 'product-import') return;
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) importProducts(file);
    });

    root.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-act]');
      if (!trigger) return;
      const act = trigger.dataset.act;
      if (act === 'add') openForm(null);
      else if (act === 'edit') openForm(Store.getProduct(trigger.dataset.id));
      else if (act === 'delete') removeProduct(trigger.dataset.id);
      else if (act === 'export') exportProducts();
      else if (act === 'import') {
        const input = root.querySelector('#product-import');
        if (input) input.click();
      } else if (act === 'clear') {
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
