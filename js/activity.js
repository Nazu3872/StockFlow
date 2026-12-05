/* StockFlow — activity log screen. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;

  const filter = { type: 'all' };

  const TYPES = {
    product: { label: 'Products', icon: 'tag', tone: 'product' },
    inventory: { label: 'Inventory', icon: 'layers', tone: 'inventory' },
    order: { label: 'Orders', icon: 'cart', tone: 'order' },
    system: { label: 'System', icon: 'pulse', tone: 'system' }
  };

  function typeOf(action) {
    return String(action || '').split('.')[0];
  }

  function filtered() {
    const all = [...Store.getState().activity].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (filter.type === 'all') return all;
    return all.filter((a) => typeOf(a.action) === filter.type);
  }

  function listHtml() {
    const items = filtered();
    if (!Store.getState().activity.length) {
      return UI.empty({
        icon: 'pulse',
        title: 'No activity yet',
        message: 'Product changes, stock adjustments and order events will be logged here.'
      });
    }
    if (!items.length) {
      return UI.empty({
        icon: 'filter',
        title: 'Nothing in this category',
        message: 'Try another activity filter.'
      });
    }

    return Utils.groupByDate(items, (item) => item.at).map((group) => `
      <div class="activity-group">
        <h3 class="group-label">${group.label}</h3>
        <ul class="activity-list">
          ${group.items.map((item) => {
            const type = TYPES[typeOf(item.action)] || TYPES.system;
            return `
              <li class="activity-item">
                <span class="activity-ico ${type.tone}">${UI.icon(type.icon, 15)}</span>
                <div class="activity-main">
                  <p>${Utils.escapeHtml(item.description)}</p>
                  <span class="activity-meta">
                    <span class="tag tiny-tag">${type.label}</span>
                    <span class="subtle" title="${Utils.dateTime(item.at)}">${Utils.timeAgo(item.at)}</span>
                  </span>
                </div>
                <time class="subtle tiny mono" datetime="${item.at}">${Utils.date(item.at)}</time>
              </li>`;
          }).join('')}
        </ul>
      </div>`).join('');
  }

  function render() {
    const all = Store.getState().activity;
    const counts = { all: all.length };
    Object.keys(TYPES).forEach((key) => {
      counts[key] = all.filter((a) => typeOf(a.action) === key).length;
    });

    return `
      <section class="page">
        <div class="page-head">
          <div>
            <h1>Activity log</h1>
            <p>A timestamped audit trail of catalogue, stock and order events.</p>
          </div>
          <span class="card-tag">${all.length} events</span>
        </div>

        <div class="card table-card">
          <div class="toolbar inline wrap">
            <div class="segmented" role="group" aria-label="Filter activity">
              <button class="seg ${filter.type === 'all' ? 'active' : ''}" type="button" data-type="all">All <span class="seg-count">${counts.all}</span></button>
              ${Object.entries(TYPES).map(([key, meta]) => `
                <button class="seg ${filter.type === key ? 'active' : ''}" type="button" data-type="${key}">
                  ${meta.label} <span class="seg-count">${counts[key]}</span>
                </button>`).join('')}
            </div>
          </div>
          <div id="activity-list" class="activity-wrap">${listHtml()}</div>
        </div>
      </section>`;
  }

  function refresh(root) {
    const host = root.querySelector('#activity-list');
    if (host) host.innerHTML = listHtml();
    root.querySelectorAll('[data-type]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === filter.type);
    });
  }

  function bind(root) {
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      filter.type = btn.dataset.type;
      refresh(root);
    });
  }

  global.Activity = { render, bind };
})(window);
