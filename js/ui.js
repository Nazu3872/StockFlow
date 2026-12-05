/* StockFlow — UI primitives: icons, toasts, modals, confirmations, badges. */
(function (global) {
  'use strict';

  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    box: '<path d="M21 8v8a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dollar: '<path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    arrowDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 8 5-5 5 5"/><path d="M12 3v12"/>',
    tag: '<path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
  };

  function icon(name, size = 18, cls = '') {
    return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  const TONES = {
    pending: 'neutral',
    processing: 'info',
    shipped: 'warn',
    completed: 'ok',
    cancelled: 'danger'
  };

  function statusMeta(status) {
    const def = (global.Store && global.Store.STATUS[status]) || { label: status };
    return { label: def.label, tone: TONES[status] || 'neutral' };
  }

  function statusBadge(status) {
    const meta = statusMeta(status);
    return `<span class="badge ${meta.tone}"><span class="dot"></span>${meta.label}</span>`;
  }

  function stockBadge(product) {
    if (product.stock === 0) return '<span class="badge danger">Out of stock</span>';
    if (product.stock <= product.lowStockThreshold) {
      return `<span class="badge warn">Low · ${product.stock}</span>`;
    }
    return `<span class="badge ok">In stock · ${product.stock}</span>`;
  }

  /* --------------------------------------------------------------- toast */

  function toast(message, type = 'success') {
    const stack = document.getElementById('toast-root');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <span class="toast-ico">${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check', 17)}</span>
      <p>${global.Utils.escapeHtml(message)}</p>
      <button class="toast-x" type="button" aria-label="Dismiss">${icon('x', 14)}</button>`;
    stack.appendChild(el);
    let removed = false;
    const remove = () => {
      if (removed) return;
      removed = true;
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 200);
    };
    el.querySelector('.toast-x').addEventListener('click', remove);
    setTimeout(remove, 3800);
  }

  /* --------------------------------------------------------------- modal */

  let active = null;

  function escHandler(e) {
    if (e.key === 'Escape') closeModal();
  }

  function openModal(opts) {
    const options = opts || {};
    if (active) closeModal();

    const root = document.getElementById('modal-root');
    if (!root) return null;

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    /* Never stack two dialogs in the DOM — stale ids cause wrong clicks. */
    root.querySelectorAll('.modal-backdrop').forEach((node) => node.remove());
    wrap.innerHTML = `
      <div class="modal ${options.size || ''}" role="dialog" aria-modal="true" aria-label="${global.Utils.escapeHtml(options.title || 'Dialog')}">
        <header class="modal-head">
          <div>
            <h2>${global.Utils.escapeHtml(options.title || '')}</h2>
            ${options.subtitle ? `<p>${global.Utils.escapeHtml(options.subtitle)}</p>` : ''}
          </div>
          <button class="icon-btn" type="button" data-close aria-label="Close dialog">${icon('x')}</button>
        </header>
        <div class="modal-body">${options.content || ''}</div>
        ${options.footer ? `<footer class="modal-foot">${options.footer}</footer>` : ''}
      </div>`;

    root.appendChild(wrap);
    active = { wrap, onClose: options.onClose || null };
    document.body.classList.add('modal-open');

    requestAnimationFrame(() => wrap.classList.add('visible'));

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('[data-close]')) closeModal();
    });

    const autoFocus = wrap.querySelector('[data-autofocus]');
    if (autoFocus) setTimeout(() => autoFocus.focus(), 80);

    document.addEventListener('keydown', escHandler);
    return wrap;
  }

  function closeModal() {
    if (!active) return;
    const { wrap, onClose } = active;
    active = null;
    document.removeEventListener('keydown', escHandler);
    document.body.classList.remove('modal-open');
    wrap.classList.remove('visible');
    setTimeout(() => wrap.remove(), 160);
    if (onClose) onClose();
  }

  function confirm(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      openModal({
        title: o.title || 'Are you sure?',
        subtitle: o.subtitle || '',
        size: 'sm',
        content: `<p class="confirm-text">${o.message || ''}</p>`,
        footer: `
          <button class="btn ghost" type="button" data-no>${global.Utils.escapeHtml(o.cancelLabel || 'Cancel')}</button>
          <button class="btn ${o.danger ? 'danger solid' : 'primary'}" type="button" data-yes>${global.Utils.escapeHtml(o.confirmLabel || 'Confirm')}</button>`,
        onClose: () => finish(false)
      });
      const wrap = active.wrap;
      wrap.querySelector('[data-no]').addEventListener('click', () => {
        finish(false);
        closeModal();
      });
      wrap.querySelector('[data-yes]').addEventListener('click', () => {
        finish(true);
        closeModal();
      });
      /* Put focus on the safe choice for destructive prompts. */
      wrap.querySelector(o.danger ? '[data-no]' : '[data-yes]').focus();
    });
  }

  /* ---------------------------------------------------------- empty state */

  function empty(opts) {
    const o = opts || {};
    return `
      <div class="empty">
        <span class="empty-ico">${icon(o.icon || 'box', 22)}</span>
        <h3>${global.Utils.escapeHtml(o.title || 'Nothing here yet')}</h3>
        <p>${global.Utils.escapeHtml(o.message || '')}</p>
        ${o.action ? `<div class="empty-action">${o.action}</div>` : ''}
      </div>`;
  }

  global.UI = {
    icon,
    statusMeta,
    statusBadge,
    stockBadge,
    toast,
    openModal,
    closeModal,
    confirm,
    empty
  };
})(typeof window !== 'undefined' ? window : globalThis);
