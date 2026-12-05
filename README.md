# StockFlow

**Smart Inventory & Order Management System** — a local-first internal dashboard for a fictional e-commerce store. Built with plain HTML, CSS and vanilla JavaScript (ES6+), with every change persisted in `localStorage`.

No frameworks, no build step, no backend. Open `index.html` and it runs.

![Dashboard](screenshots/dashboard-desktop-light.png)

---

## Live demo

- **Live site:** https://nazu3872.github.io/StockFlow/
- **Repository:** https://github.com/Nazu3872/StockFlow

---

## Requirement checklist

| Brief requirement | Where it is implemented |
|---|---|
| Dashboard: products, orders, revenue, low stock, recent orders, top sellers, all dynamic | `js/dashboard.js`, `Store.stats()` in `js/store.js` |
| Products: add, edit, delete, search, category filter, price/stock sort, validation | `js/products.js`, `validateProduct()` in `js/store.js` |
| Inventory: view stock, increase/decrease, thresholds, low/out detection, history, never negative | `js/inventory.js`, `adjustStock()` / `setThreshold()` in `js/store.js` |
| Orders: create, details, search/filter, status update, cancel | `js/orders.js` |
| Order rules: stock check before deduction, no overselling, restore once, completed is final | `createOrderInternal()`, `cancelInternal()`, `setStatusInternal()` in `js/store.js` |
| Activity log: product changes, inventory changes, order create/status/cancel, description + timestamp | `recordActivity()` in `js/store.js`, rendered by `js/activity.js` |
| UI/UX: responsive desktop/tablet/mobile, loading + empty states, toasts, destructive confirmations | `css/*.css`, `js/ui.js`, skeleton in `index.html` |
| Tech restrictions: HTML5, CSS3, vanilla ES6+, localStorage, Git | Classic scripts, no framework/bundler, `stockflow.v1` key, Git history |
| AI policy: 5+ prompts, used code, modifications, testing, incorrect suggestion | `AI_USAGE.md` (8 prompts) |
| Submission: repo, live link, README, AI_USAGE, screenshots | Live link above, 8 screenshots in `screenshots/` |
| Bonus: smart low-stock alerts, CSV export, CSV import, dark mode | `js/csv.js`, `js/products.js`, `js/inventory.js`, `js/orders.js`, `js/app.js` |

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

### CSV export & import (bonus)
- **Export products** from the Products page — a UTF-8 CSV (with BOM for Excel) of name, SKU, category, price, stock and low-stock threshold.
- **Import products** from a CSV, with per-row validation and a result summary listing every skipped row, its line number and the reason.
- **Export the stock report** from Inventory — respects the active search/stock filter and includes on-hand, threshold, status, unit price and stock value.
- **Export orders** from Orders — respects the current search/status filter, one row per order line with order number, customer, date, status and totals.
- A ready-to-use example lives at [`samples/products-sample.csv`](samples/products-sample.csv).
- Import accepts `Product Name` + `SKU` as required columns; `Category`, `Price`, `Stock` and `Low Stock Threshold` are optional but still validated by the same store rules.
- Duplicate SKUs, non-positive prices, missing categories and invalid stock numbers are skipped individually — valid rows still import.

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
│   ├── csv.js              CSV build/parse/download helpers (no dependencies)
│   ├── dashboard.js        Analytics derived from the store
│   ├── products.js         Product CRUD, search/filter/sort, CSV import/export
│   ├── inventory.js        Stock adjustments, thresholds, history, stock CSV
│   ├── orders.js           Order creation, details, lifecycle, cancel, order CSV
│   ├── activity.js         Audit log with filters
│   └── app.js              Routing, theme, shared chrome, bootstrap
├── samples/
│   └── products-sample.csv Example product import file
├── tests/
│   ├── store.test.js       18 business-rule tests (Node)
│   └── csv.test.js         11 CSV parsing/escaping tests (Node)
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
node tests/csv.test.js
```

**Business rules** — `store.test.js` loads the real `js/utils.js` and `js/store.js` in a Node VM with an in-memory `localStorage` shim and asserts:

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

**CSV helpers** — `csv.test.js` loads `js/csv.js` in a Node VM and covers:

- escaping commas, quotes and newlines
- BOM and CRLF output
- quoted-field parsing with escaped quotes and embedded newlines
- header normalisation (`Product Name` → `product_name`) and BOM stripping
- blank lines, short rows and empty input
- export → import round-trip

Expected output: `11 passed, 0 failed`.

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

## CSV format

The product import expects a header row. Column names are matched case-insensitively and spaces become underscores, so `Product Name` and `product_name` are equivalent.

| Column | Required | Notes |
|---|---|---|
| `Product Name` | yes | 2–80 characters |
| `SKU` | yes | 3–20 letters, numbers or dashes; must be unique |
| `Category` | yes | Any non-empty text |
| `Price` | yes | Greater than 0 |
| `Stock` | yes | Whole number, 0 or more |
| `Low Stock Threshold` | yes | Whole number, 0 or more |

Fields containing commas, quotes or newlines must be wrapped in double quotes, with inner quotes doubled (`"14"" sleeve"`). A sample file is provided at `samples/products-sample.csv`.

Every row is validated through the same `Store.addProduct` rules as the form. Valid rows import even when other rows fail, and the result dialog lists each skipped line with the reason.

![CSV import result](screenshots/csv-import-result.png)

---

## Screenshots

**Products — desktop, light**

![Products](screenshots/products-desktop-light.png)

**CSV product import result**

![CSV import](screenshots/csv-import-result.png)

**Inventory + stock history — desktop, dark**

![Inventory](screenshots/inventory-desktop-dark.png)

**Orders — desktop, dark**

![Orders](screenshots/orders-desktop-dark.png)

**Order detail with status timeline**

![Order detail](screenshots/order-detail-dark.png)

**Tablet dashboard (820px, off-canvas navigation)**

![Tablet](screenshots/dashboard-tablet-light.png)

**Mobile dashboard**

![Mobile](screenshots/dashboard-mobile-light.png)

---

## AI usage

The project was built with AI assistance. See [AI_USAGE.md](AI_USAGE.md) for the prompts used, what was generated, what was changed, how it was tested, and a real AI bug that was caught and fixed.

---

## Known limitations

- Single-user, browser-local data. There is no server, authentication or multi-device sync.
- Clearing site data removes the workspace (the demo can be re-seeded from the sidebar).
- CSV export is a report/download, not a full backup: orders and stock history are not re-importable. Product import is the supported restore path.
- Import matches products only by SKU uniqueness through the normal validation; it does not update existing products (duplicate SKUs are skipped and reported).

---

## License

MIT — created for a learning/assessment project. No real customer or production data is included.
