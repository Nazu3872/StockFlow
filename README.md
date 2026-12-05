# StockFlow

**Smart Inventory & Order Management System** — a local-first internal dashboard for a fictional e-commerce store. Built with plain HTML, CSS and vanilla JavaScript (ES6+), with every change persisted in `localStorage`.

No frameworks, no build step, no backend. Open `index.html` and it runs.

![Dashboard](screenshots/dashboard-desktop-light.png)

---

## Live demo

- **Repository:** https://github.com/Nazu3872/StockFlow
- **Live site:** enable GitHub Pages → Settings → Pages → Branch `main`, folder `/ (root)`, then visit `https://nazu3872.github.io/StockFlow/`.

---

## Features

### Dashboard
- Total products, total orders, total revenue and low-stock count, all calculated from live data.
- Revenue excludes cancelled orders; stock value and units sold are derived from the same store.
- Top-selling products ranked by units sold, with revenue and proportional bars.
- Recent orders with status badges and relative timestamps.
- Order pipeline breakdown (pending → processing → shipped → completed / cancelled).
- Quick actions and a low-stock alert banner.

### Product management
- Create, edit and delete products.
- Search by name, SKU or category; filter by category; sort by name, price, stock or creation date.
- Full validation: required fields, unique SKU, positive price, non-negative whole-number stock and thresholds.
- Deleting a product referenced by an **active** order is blocked; past orders keep a snapshot of the item.

### Inventory management
- Current stock, low-stock threshold and health status per product.
- Quick ±1 buttons and an adjustment modal (add / remove stock + note + threshold).
- Stock can never become negative; failed adjustments change nothing.
- Full movement history (`stock-in`, `stock-out`, `order`, `cancel`) with before → after values.
- Low-stock / out-of-stock filters and alert banners.

### Order management
- Create orders with multiple product lines; stock is checked **before** any deduction.
- Insufficient stock rejects the order and leaves stock untouched (all-or-nothing).
- Validated lifecycle: `pending → processing → shipped → completed`, with cancellation allowed until completion.
- Cancelling restores stock exactly once; cancelling the same order again is rejected without restoring stock twice.
- Completed orders are final and cannot move back to pending.
- Search by order number, customer or product; filter by status; detail view with item table and status timeline.

### Activity log
- Timestamped audit trail for product create/update/delete, stock adjustments, threshold changes, order creation, status changes and cancellations.
- Filter by category (products / inventory / orders / system) and grouped by date.

### UI/UX
- Responsive layout for desktop, tablet and mobile (off-canvas navigation on small screens).
- Light and dark themes, remembered per browser.
- Loading skeleton, empty states, success/error toasts, inline validation and confirmation dialogs for destructive actions.
- Keyboard-accessible dialogs and interactive table rows.

---

## Tech stack

| Layer | Choice |
|---|---|
| Markup | HTML5 |
| Styling | CSS3 (custom properties, grid, flexbox, media queries) |
| Logic | Vanilla JavaScript (ES6+, classic scripts, IIFE modules) |
| Persistence | `localStorage` (`stockflow.v1`) |
| Tests | Plain Node.js assertions (`node:assert`), no dependencies |

No React/Vue/Angular, no bundler, no CSS framework.

---

## Project structure

```
StockFlow/
├── index.html              App shell, sidebar, topbar, skeleton
├── css/
│   ├── base.css            Design tokens, reset, typography
│   ├── layout.css          App shell, grid, responsive breakpoints
│   └── components.css      Cards, tables, modals, toasts, badges…
├── js/
│   ├── utils.js            Formatting, escaping, dates, debounce
│   ├── store.js            State, persistence, business rules, seed data
│   ├── ui.js               Icons, toasts, modal, confirm, empty states
│   ├── dashboard.js        Analytics derived from the store
│   ├── products.js         Product CRUD, search/filter/sort
│   ├── inventory.js        Stock adjustments, thresholds, history
│   ├── orders.js           Order creation, details, lifecycle, cancel
│   ├── activity.js         Audit log with filters
│   └── app.js              Routing, theme, shared chrome, bootstrap
├── tests/
│   └── store.test.js       18 business-rule tests (Node)
├── screenshots/
└── AI_USAGE.md
```

---

## Running locally

### Option 1 — just open it
Double-click `index.html`, or drag it into a browser. Classic scripts are used, so the app works directly from the file system.

> Note: data is stored per origin. Opening the file directly gives `file://` its own storage, and some browsers restrict `localStorage` on `file://` — use the local server option if you need persistence across reloads.

### Option 2 — local static server (recommended)

```bash
# Node
npx serve .

# Python 3
python -m http.server 8000
```

Then open `http://localhost:8000` (or the port shown).

The workspace is seeded with 11 products, 6 orders, stock movements and activity the first time it loads. Use **Reset demo data** in the sidebar to restore the original sample workspace at any time.

---

## Running the tests

```bash
node tests/store.test.js
```

The suite loads the real `js/utils.js` and `js/store.js` in a Node VM with an in-memory `localStorage` shim and asserts the business rules:

- order creation deducts stock
- insufficient stock rejects without side effects
- duplicate lines are merged before the stock check
- one failing line prevents all deductions
- cancel restores stock exactly once (both cancel paths)
- completed → pending is rejected
- invalid status jumps are rejected
- stock cannot go negative
- movements and thresholds are recorded
- duplicate SKUs and invalid values are rejected
- active-order products cannot be deleted
- revenue excludes cancelled orders
- top-selling ranking order
- reset and reload persistence

Expected output: `18 passed, 0 failed`.

---

## Business rules (implementation notes)

### Creating an order
1. Validate customer name and every line (product exists, quantity is a whole number ≥ 1).
2. Merge duplicate product lines.
3. Check **all** lines against available stock before deducting anything.
4. Deduct stock, write one `order` movement per line, create the order with a timestamped history entry, and log activity.

### Cancelling an order
- Allowed from `pending`, `processing` or `shipped`.
- Restores each line's quantity, records `cancel` movements, sets the status to `cancelled` and appends a history entry.
- `cancelInternal` checks `status === 'cancelled'` first, so a second cancel is rejected and never restores stock twice.
- Completed orders cannot be cancelled.

### Status transitions
The only source of truth is the `STATUS` map in `js/store.js`:

```js
pending:    ['processing', 'cancelled']
processing: ['shipped', 'cancelled']
shipped:    ['completed', 'cancelled']
completed:  []
cancelled:  []
```

The UI only offers valid next steps, and the store independently rejects anything not in the map (so editing the DOM cannot bypass the rules).

### Money handling
Prices and totals are rounded to two decimals with a helper to avoid floating-point drift (`Utils.round`), and rendered with `Intl`-style formatting.

---

## Data model

Single `localStorage` key: `stockflow.v1`.

```js
{
  version: 1,
  products: [{
    id, name, sku, category, price, stock, lowStockThreshold, createdAt, updatedAt
  }],
  orders: [{
    id, orderNo, customer,
    items: [{ productId, name, sku, price, qty, lineTotal }],
    total, status, createdAt, updatedAt,
    history: [{ status, at, note? }]
  }],
  movements: [{
    id, productId, productName, sku, delta, type,
    before, after, note, ref, at
  }],
  activity: [{ id, action, description, at }],
  counters: { order: 1000 }
}
```

Dashboard values are **never stored as counters** — they are recomputed from products and orders on every render, so they can never drift out of sync.

---

## Screenshots

**Products — desktop, light**

![Products](screenshots/products-desktop-light.png)

**Inventory + stock history — desktop, dark**

![Inventory](screenshots/inventory-desktop-dark.png)

**Orders — desktop, dark**

![Orders](screenshots/orders-desktop-dark.png)

**Order detail with status timeline**

![Order detail](screenshots/order-detail-dark.png)

**Mobile dashboard**

![Mobile](screenshots/dashboard-mobile-light.png)

---

## AI usage

The project was built with AI assistance. See [AI_USAGE.md](AI_USAGE.md) for the prompts used, what was generated, what was changed, how it was tested, and a real AI bug that was caught and fixed.

---

## Known limitations

- Single-user, browser-local data. There is no server, authentication or multi-device sync.
- Clearing site data removes the workspace (the demo can be re-seeded from the sidebar).
- No CSV import/export (listed as an optional bonus) — data can still be inspected via DevTools → Application → Local Storage.

---

## License

MIT — created for a learning/assessment project. No real customer or production data is included.
