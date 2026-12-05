/* StockFlow — bootstrap, routing, theme and shared chrome. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;
  const PAGES = {
    dashboard: global.Dashboard,
    products: global.Products,
    inventory: global.Inventory,
    orders: global.Orders,
    activity: global.Activity
  };
  const META = {
    dashboard: { title: 'Dashboard', sub: 'Overview' },
    products: { title: 'Products', sub: 'Catalogue' },
    inventory: { title: 'Inventory', sub: 'Stock control' },
    orders: { title: 'Orders', sub: 'Fulfilment' },
    activity: { title: 'Activity log', sub: 'Audit trail' }
  };

  const THEME_KEY = 'stockflow.theme';
  const app = document.getElementById('app');
  const view = document.getElementById('view');

  let current = null;

  /* --------------------------------------------------------------- theme */

  function preferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (err) { /* storage unavailable */ }
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.innerHTML = UI.icon(theme === 'dark' ? 'sun' : 'moon', 18);
      btn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      btn.setAttribute('aria-label', btn.title);
    }
    try { localStorage.setItem(THEME_KEY, theme); } catch (err) { /* ignore */ }
  }

  function toggleTheme() {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  }

  /* --------------------------------------------------------------- chrome */

  function updateChrome(page) {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      const active = btn.dataset.nav === page;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.title = `${META[page].title} · StockFlow`;

    const stats = Store.stats();
    const alertCount = stats.lowStock.length + stats.outOfStock.length;
    const pill = document.getElementById('stock-alert');
    if (pill) {
      pill.hidden = alertCount === 0;
      if (alertCount) {
        pill.innerHTML = `${UI.icon('alert', 14)}<span>${alertCount} stock alert${alertCount > 1 ? 's' : ''}</span>`;
        pill.title = 'Open inventory';
      }
    }
  }

  function renderCurrent() {
    if (!current || !PAGES[current]) return;
    /* Bind events on a fresh wrapper so listeners from the previous render are
       discarded with it. Binding to #view directly would stack a new handler
       on every store update and fire actions multiple times. */
    const host = document.createElement('div');
    host.className = 'page-host';
    host.innerHTML = PAGES[current].render();
    view.replaceChildren(host);
    PAGES[current].bind(host);
    updateChrome(current);
  }

  /* -------------------------------------------------------------- routing */

  function apply(page, after) {
    if (!PAGES[page]) page = 'dashboard';
    current = page;
    renderCurrent();
    global.scrollTo({ top: 0, behavior: 'auto' });
    if (typeof after === 'function') after();
  }

  function navigate(page, after) {
    if (!PAGES[page]) page = 'dashboard';
    const hash = '#/' + page;
    if (location.hash !== hash) location.hash = hash;
    if (current !== page) apply(page, after);
    else if (typeof after === 'function') after();
  }

  function closeNav() {
    app.classList.remove('nav-open');
  }

  /* ----------------------------------------------------------------- wire */

  function wire() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = UI.icon(el.dataset.icon, 18);
    });

    const today = document.getElementById('today-label');
    if (today) {
      today.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long', month: 'short', day: 'numeric'
      });
    }

    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        navigate(nav.dataset.nav);
        closeNav();
        return;
      }
      if (e.target.closest('[data-action="open-nav"]')) {
        app.classList.add('nav-open');
        return;
      }
      if (e.target.closest('[data-action="close-nav"]')) {
        closeNav();
        return;
      }
      if (e.target.closest('#theme-toggle')) {
        toggleTheme();
        return;
      }
      if (e.target.closest('[data-action="reset-demo"]')) {
        UI.confirm({
          title: 'Reset demo data?',
          message: 'This replaces all current products, orders, stock history and activity with the original sample workspace.',
          confirmLabel: 'Reset everything',
          danger: true
        }).then((ok) => {
          if (!ok) return;
          Store.resetDemo();
          UI.toast('Demo workspace restored.', 'info');
        });
      }
    });

    document.getElementById('stock-alert').addEventListener('click', () => navigate('inventory'));

    window.addEventListener('hashchange', () => {
      const page = (location.hash || '').replace(/^#\/?/, '');
      if (page && page !== current && PAGES[page]) apply(page);
    });
  }

  /* ----------------------------------------------------------------- boot */

  function boot() {
    applyTheme(preferredTheme());
    Store.init();
    wire();
    Store.subscribe(renderCurrent);

    const initial = (location.hash || '').replace(/^#\/?/, '');
    /* Small delay keeps the skeleton visible so the loading state is real,
       not just decoration. Nothing waits on the network. */
    setTimeout(() => {
      apply(PAGES[initial] ? initial : 'dashboard');
      document.getElementById('boot-splash')?.classList.add('done');
    }, 260);
  }

  global.App = { navigate, refresh: renderCurrent, current: () => current };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
