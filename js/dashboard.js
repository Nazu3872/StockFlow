/* StockFlow — dashboard analytics, all values derived from live data. */
(function (global) {
  'use strict';

  const { Utils, UI, Store } = global;

  function metricCard(opts) {
    return `
      <article class="stat-card ${opts.tone || ''}">
        <div class="stat-top">
          <span class="stat-ico">${UI.icon(opts.icon, 17)}</span>
          <span class="stat-label">${opts.label}</span>
        </div>
        <strong class="stat-value">${opts.value}</strong>
        <p class="stat-foot">${opts.foot}</p>
      </article>`;
  }

  function topSellingHtml(stats) {
    if (!stats.topSelling.length) {
      return UI.empty({
        icon: 'trend',
        title: 'No sales yet',
        message: 'Create an order to see your best-performing products here.'
      });
    }
    const max = Math.max(...stats.topSelling.map((t) => t.qty), 1);
    return `
      <ul class="rank-list">
        ${stats.topSelling.map((item, index) => `
          <li>
            <span class="rank-index">${index + 1}</span>
            <div class="rank-main">
              <div class="rank-line">
                <strong>${Utils.escapeHtml(item.name)}</strong>
                <span class="mono">${Utils.money(item.revenue)}</span>
              </div>
              <div class="rank-bar"><span style="width:${Math.max(6, Math.round((item.qty / max) * 100))}%"></span></div>
              <span class="subtle tiny">${Utils.number(item.qty)} unit${item.qty === 1 ? '' : 's'} sold</span>
            </div>
          </li>`).join('')}
      </ul>`;
  }

  function recentOrdersHtml(stats) {
    if (!stats.recentOrders.length) {
      return UI.empty({
        icon: 'cart',
        title: 'No orders yet',
        message: 'Orders will show up here as soon as they are created.',
        action: '<button class="btn primary sm" type="button" data-act="new-order">Create order</button>'
      });
    }
    return `
      <ul class="recent-list">
        ${stats.recentOrders.map((o) => `
          <li>
            <button class="recent-row" type="button" data-order="${o.id}">
              <div class="recent-main">
                <strong class="mono">${o.orderNo}</strong>
                <span class="subtle">${Utils.escapeHtml(o.customer)}</span>
              </div>
              <div class="recent-side">
                <span class="strong">${Utils.money(o.total)}</span>
                ${UI.statusBadge(o.status)}
              </div>
              <span class="recent-time subtle tiny">${Utils.timeAgo(o.createdAt)}</span>
            </button>
          </li>`).join('')}
      </ul>`;
  }

  function pipelineHtml(stats) {
    const total = Math.max(stats.totalOrders, 1);
    const rows = Object.keys(Store.STATUS);
    return `
      <div class="pipeline">
        <div class="pipeline-bar">
          ${rows.filter((s) => stats.statusCounts[s] > 0).map((s) => `
            <span class="pipeline-seg ${s}" style="width:${(stats.statusCounts[s] / total) * 100}%" title="${Store.STATUS[s].label}: ${stats.statusCounts[s]}"></span>`).join('')}
          ${stats.totalOrders === 0 ? '<span class="pipeline-empty"></span>' : ''}
        </div>
        <ul class="pipeline-legend">
          ${rows.map((s) => `
            <li><span class="legend-dot ${s}"></span>${Store.STATUS[s].label}<span class="mono subtle">${stats.statusCounts[s]}</span></li>`).join('')}
        </ul>
      </div>`;
  }

  function render() {
    const stats = Store.stats();
    const lowCount = stats.lowStock.length + stats.outOfStock.length;
    const alertNames = [...stats.outOfStock.map((p) => p.name), ...stats.lowStock.map((p) => p.name)];

    return `
      <section class="page">
        <div class="page-head">
          <div>
            <h1>Overview</h1>
            <p>Live snapshot of catalogue health, revenue and order flow.</p>
          </div>
          <div class="head-actions">
            <button class="btn ghost" type="button" data-goto="inventory">${UI.icon('layers', 16)} Inventory</button>
            <button class="btn primary" type="button" data-act="new-order">${UI.icon('plus', 16)} Create order</button>
          </div>
        </div>

        ${lowCount ? `
          <div class="alert-banner ${stats.outOfStock.length ? 'danger' : 'warn'}">
            <span class="alert-ico">${UI.icon('alert', 18)}</span>
            <div>
              <strong>${stats.outOfStock.length ? `${stats.outOfStock.length} out of stock` : ''}${stats.outOfStock.length && stats.lowStock.length ? ' · ' : ''}${stats.lowStock.length ? `${stats.lowStock.length} low on stock` : ''}</strong>
              <p>${Utils.escapeHtml(alertNames.slice(0, 4).join(', '))}${alertNames.length > 4 ? ` +${alertNames.length - 4} more` : ''}</p>
            </div>
            <button class="btn ghost sm" type="button" data-goto="inventory">Review stock</button>
          </div>` : ''}

        <div class="stat-grid">
          ${metricCard({
            icon: 'box',
            label: 'Total products',
            value: Utils.number(stats.totalProducts),
            foot: `${Utils.number(stats.inventoryValue)} in stock value`
          })}
          ${metricCard({
            icon: 'cart',
            label: 'Total orders',
            value: Utils.number(stats.totalOrders),
            foot: `${stats.activeOrders} active · ${stats.statusCounts.cancelled} cancelled`
          })}
          ${metricCard({
            icon: 'dollar',
            label: 'Total revenue',
            value: Utils.money(stats.revenue),
            foot: 'Excludes cancelled orders'
          })}
          ${metricCard({
            icon: 'alert',
            label: 'Low-stock products',
            value: Utils.number(lowCount),
            foot: `${stats.outOfStock.length} out of stock · ${stats.lowStock.length} low`,
            tone: lowCount ? 'warn' : ''
          })}
        </div>

        <div class="dash-grid">
          <div class="stack">
            <div class="card">
              <div class="card-head">
                <div>
                  <h2>Top-selling products</h2>
                  <p>Ranked by units sold, excluding cancelled orders</p>
                </div>
                <span class="card-tag">${Utils.number(stats.unitsSold)} units sold</span>
              </div>
              ${topSellingHtml(stats)}
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <h2>Order pipeline</h2>
                  <p>Where every order currently sits</p>
                </div>
                <button class="btn ghost sm" type="button" data-goto="orders">Open orders</button>
              </div>
              ${pipelineHtml(stats)}
            </div>
          </div>

          <div class="stack">
            <div class="card">
              <div class="card-head">
                <div>
                  <h2>Recent orders</h2>
                  <p>Latest activity across the store</p>
                </div>
                <button class="btn ghost sm" type="button" data-goto="orders">View all</button>
              </div>
              ${recentOrdersHtml(stats)}
            </div>

            <div class="card quick-card">
              <div class="card-head">
                <div>
                  <h2>Quick actions</h2>
                  <p>Common stock and catalogue tasks</p>
                </div>
              </div>
              <div class="quick-actions">
                <button class="quick-btn" type="button" data-act="new-order">
                  <span class="quick-ico">${UI.icon('cart', 17)}</span>
                  <span><strong>Create order</strong><small>Check stock &amp; reserve units</small></span>
                </button>
                <button class="quick-btn" type="button" data-goto="products" data-open-add="1">
                  <span class="quick-ico">${UI.icon('box', 17)}</span>
                  <span><strong>Add product</strong><small>Grow the catalogue</small></span>
                </button>
                <button class="quick-btn" type="button" data-goto="inventory">
                  <span class="quick-ico">${UI.icon('layers', 17)}</span>
                  <span><strong>Adjust stock</strong><small>Record a delivery or loss</small></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }

  function bind(root) {
    root.addEventListener('click', (e) => {
      const orderBtn = e.target.closest('[data-order]');
      if (orderBtn) {
        global.Orders.openDetails(orderBtn.dataset.order);
        return;
      }
      if (e.target.closest('[data-act="new-order"]')) {
        global.Orders.openCreate();
        return;
      }
      const target = e.target.closest('[data-goto]');
      if (target) {
        const page = target.dataset.goto;
        if (target.dataset.openAdd) {
          global.App.navigate(page, () => global.Products.openForm(null));
        } else {
          global.App.navigate(page);
        }
      }
    });
  }

  global.Dashboard = { render, bind };
})(window);
