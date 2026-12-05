# AI Usage

**Project:** StockFlow — Smart Inventory & Order Management
**AI assistant:** OpenCode coding agent (its output is a mix of generated code, my edits, and browser/Node testing)

This document records how AI was used, which parts of the code came from it, what I changed, how I verified it, and one incorrect suggestion I had to fix.

---

## 1. Meaningful prompts used

### Prompt 1 — Architecture and data model
> "I have 48 hours to build an inventory + order management system with vanilla JS and localStorage only (HTML/CSS/JS, no frameworks). Propose a file structure and a single localStorage data model that supports products, orders, stock movements and an activity log. Keep business rules out of the DOM layer."

What I used: the one-key `stockflow.v1` state shape (`products`, `orders`, `movements`, `activity`, `counters`), the IIFE-module split (`store.js` for rules, page modules for rendering) and the idea of recomputing dashboard metrics instead of storing them.

### Prompt 2 — Order stock rules
> "Write the order creation and cancellation logic in vanilla JS. Requirements: validate every line before deducting any stock, merge duplicate lines, never allow negative stock, restore stock when an order is cancelled, and make cancellation idempotent so double-cancelling cannot restore stock twice. Completed orders cannot be moved back to pending."

What I used: the two-phase check/deduct loop, the `STATUS` transition map, and the `cancelInternal` guard. I rewrote the validation errors and added the activity/movement records called by the project brief.

### Prompt 3 — Dashboard analytics
> "Given this state shape, write functions that compute total products, total orders, revenue excluding cancelled orders, low-stock and out-of-stock products, top 5 sellers by units, recent 6 orders, and status counts. Do not store derived values."

What I used: the aggregation logic, including merging order line items into a `Map` for top sellers and sorting ties by revenue. I adjusted revenue to exclude cancelled orders and added inventory value and units sold.

### Prompt 4 — Responsive UI shell
> "Create a responsive dashboard shell with a fixed sidebar, sticky topbar, CSS custom properties for light/dark themes, and a breakpoint at 920px where the sidebar becomes an off-canvas panel with a backdrop. Avoid heavy shadows and gradient AI-looking visuals."

What I used: the CSS token set and grid shell, which I then restyled into a warm paper/green palette and tightened the breakpoints (1180px for stat grids, 720px for table columns, 520px for forms).

### Prompt 5 — Validation and feedback
> "Design a validation approach for a vanilla JS product form: per-field error messages, store-level validation as the single source of truth, and toast notifications. Show how the UI can map a returned `{ok:false, errors}` object to fields."

What I used: the `validateProduct` function returning `{ errors, value }` and the field-error rendering pattern. I moved SKU uniqueness into the store (the first version checked it in the form, which let the store be called with a duplicate directly).

### Prompt 6 — Tests without dependencies
> "Write plain Node.js tests (no Jest) that load my browser store script in a VM context with a fake localStorage shim and assert the order/stock business rules."

What I used: the VM harness, the in-memory storage shim and most assertions. I added the reload/persistence test and fixed a cross-realm assertion problem (see section 5).

### Prompt 7 — Review pass
> "Review this vanilla JS inventory app for bugs around modals, focus, duplicate DOM ids and event handling. Point out anything that would break when the user clicks quickly."

What I used: several real bugs were surfaced and fixed (see section 5).

### Prompt 8 — CSV bonus
> "Add dependency-free CSV export and import to a vanilla JS app. Export products, a filtered stock report and orders with correct quoting for commas, quotes and newlines. For import, parse quoted fields, normalise headers, validate every row through the existing store rules, import valid rows, and show a summary of skipped rows with line numbers."

What I used: the structure of `js/csv.js` (escape → toCsv → parse → download), the import result modal pattern, and the test cases. I tightened the header aliases, added the BOM for Excel, and routed every imported row through `Store.addProduct` instead of writing state directly.

---

## 2. Examples of AI-generated code I used

### 2.1 Stock check before deduction

```js
/* Merge duplicate lines first so the stock check is done against the
   total requested quantity, not line by line. */
const requested = new Map();
for (const raw of rawItems) {
  const productId = String(raw.productId || '');
  const qty = Number(raw.qty);
  const product = getProduct(productId);
  if (!product) return fail('A selected product no longer exists.');
  if (!Number.isInteger(qty) || qty < 1) {
    return fail(`Quantity for "${product.name}" must be a whole number, 1 or more.`);
  }
  requested.set(productId, (requested.get(productId) || 0) + qty);
}

/* Validate every line BEFORE touching any stock. */
for (const [productId, qty] of requested) {
  const product = getProduct(productId);
  if (product.stock < qty) {
    return fail(`Not enough stock for "${product.name}". Available: ${product.stock}, requested: ${qty}.`);
  }
}
```

I kept this structure because it makes the all-or-nothing rule obvious and testable.

### 2.2 Idempotent cancellation

```js
function cancelInternal(order, at) {
  if (order.status === 'cancelled') return fail('This order is already cancelled.');
  if (order.status === 'completed') return fail('Completed orders cannot be cancelled.');
  order.items.forEach((item) => { /* restore stock + movement */ });
  order.status = 'cancelled';
  /* ...history + activity... */
}
```

### 2.3 Field error mapping

```js
function showErrors(errors) {
  Object.entries(errors).forEach(([key, message]) => {
    const el = wrap.querySelector(`[data-error="${key}"]`);
    if (el) {
      el.textContent = message;
      el.closest('.field').classList.add('has-error');
    }
  });
}
```

### 2.4 Test harness

```js
const context = { console, Date, Math, JSON, Map, Set, Object, Array, Number, String,
  localStorage: { getItem, setItem } };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('js/utils.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('js/store.js', 'utf8'), context);
vm.runInContext('Store.init()', context);
```

---

## 3. Modifications I made to AI-generated code

1. **Removed stored counters.** The first dashboard draft stored `totalRevenue` and `totalOrders` in state and incremented them. I deleted those fields and made `Store.stats()` recompute everything from `products` and `orders`, so cancellations and deletions cannot make the dashboard drift.
2. **Revenue definition.** The draft counted every order. I changed it to exclude `cancelled` orders and labelled that explicitly on the dashboard.
3. **SKU uniqueness moved into the store.** Originally only the form checked duplicates. Calling `Store.addProduct` directly (or double-submitting) could create duplicates. Validation now lives in `validateProduct` and the form only displays the returned errors.
4. **Wrote my own error copy.** AI messages were generic ("Invalid input"); I replaced them with specific, actionable messages that include available vs requested stock and current stock values.
5. **Redesigned the visual layer.** The generated shell used blue/violet accents and soft gradients. I replaced the palette with warm neutrals and a single green accent, removed gradients/glows, added tabular numerals, and made tables respond with `hide-sm` columns instead of horizontal scroll on phones.
6. **Split the CSS.** The AI returned one large stylesheet; I split it into `base.css`, `layout.css` and `components.css` so breakpoints and tokens are easy to find.
7. **Hardened the UI.** Added confirmation dialogs for delete/cancel/reset, blocked deleting products used by active orders, disabled minus buttons at zero stock, and added empty states for every list.
8. **Accessibility details.** Added a skip link, `aria-current` on navigation, `role="dialog"`/`aria-modal`, focus on the safest button in destructive confirms, keyboard activation for clickable order rows, and `aria-live` toasts.
9. **Seed data made deterministic in shape.** The AI proposed random data; I fixed the catalogue, dates and order mix so the dashboard always demonstrates low-stock, out-of-stock, completed, shipped, processing, pending and cancelled states.
10. **Pluralisation.** Fixed "1 units sold", "1 line(s)" and similar strings after seeing them in screenshots.
11. **Render-scoped event listeners.** The page modules originally bound their click handlers to `#view`, which is never replaced. Every store update added another listener, so one click could export four files, open duplicate dialogs or run an action repeatedly. `renderCurrent()` now builds a fresh wrapper, binds to it and replaces the old one, so listeners are discarded with the previous page.
12. **CSV import uses the store.** Import does not push objects into state directly; each row goes through `Store.addProduct`, so duplicate SKUs, invalid prices and bad stock values are rejected exactly as in the form, and every added product is logged in the activity trail.

---

## 4. How I tested the generated code

### Automated (business logic)
`node tests/store.test.js` — 18 assertions against the real store module with an in-memory `localStorage`. It covers deductions, insufficient stock, duplicate lines, no partial deductions, idempotent cancellation through both cancellation paths, completed-order locking, invalid jumps, negative-stock prevention, movement/threshold history, validation, delete guards, revenue, ranking, reset and reload persistence.

`node tests/csv.test.js` — 11 assertions against `js/csv.js`: escaping commas/quotes/newlines, BOM + CRLF output, quoted-field parsing, embedded newlines, header normalisation, BOM stripping, blank lines, short rows, empty input and an export → import round-trip.

Result: `18 passed, 0 failed` and `11 passed, 0 failed`.

### Browser (UI and integration)
Using the in-app Chromium browser against a local static server:

- Loaded the app and confirmed **zero console errors**.
- Products: created a product with `price = 0` → saw the inline "Price must be greater than 0." error and the modal stayed open; corrected it and the product appeared (11 → 12 rows).
- Orders: attempted an order for 1000 units → rejected with "Available: 39, requested: 1000", no order created, stock unchanged; retried with 2 units → stock 39 → 37 and SF-1007 created.
- Order cancellation: confirmed "Cancel order & restore stock" → status cancelled, stock 37 → 39, activity entry written; a second cancellation is rejected.
- Status updates: pending → processing worked and logged; completed order detail showed no status select and no cancel button, with "Completed orders are final and cannot be changed."
- Inventory: quick +1 on a zero-stock item (0 → 1), modal adjustment +5 with a note and new threshold (39 → 44, threshold 10 → 12), movement history and toast verified.
- Delete: deleted a test product and confirmed removal + activity entry.
- Activity: filtered by "Orders" and confirmed only order events were shown.
- Theme: toggled dark/light and verified the choice persisted in `localStorage`.
- Responsive: rendered the app at 1440px (desktop), 820px (tablet) and 390px (mobile) widths and screenshotted each; checked the sidebar becomes off-canvas, tables hide secondary columns and stat cards reflow.
- CSV: imported a 3-row valid file (11 → 14 products, "Import finished" summary); imported a mixed file where 1 row was valid and 5 were invalid → only the valid row was added and every skipped row was listed with its line number and reason; exported products, the stock report and orders and verified the generated filenames, one download per action and the success toasts.

Screenshots in `screenshots/` were captured during these runs.

---

## 5. An incorrect AI suggestion and how I handled it

### The bug: the confirmation dialog's "Yes" never worked
The AI's first `UI.confirm` implementation wired the buttons like this:

```js
// AI suggestion (buggy)
wrap.querySelector('[data-yes]').addEventListener('click', () => {
  closeModal();       // closeModal() calls onClose -> resolve(false)
  finish(true);       // ignored: the promise was already settled
});
```

`closeModal()` invoked the modal's `onClose` callback, which resolved the promise with `false` **before** `finish(true)` ran. Because the resolver was guarded against double-settling, every destructive confirmation returned `false`. In testing, cancelling order SF-1007 closed both dialogs, the toast never appeared, the status stayed `pending`, and stock was **not** restored.

**Fix:** settle the promise first, then close the dialog:

```js
wrap.querySelector('[data-yes]').addEventListener('click', () => {
  finish(true);
  closeModal();
});
```

Retested: cancellation moved SF-1007 to `cancelled`, restored stock 37 → 39, and wrote the `order.cancelled` activity entry.

### Four more issues found while testing the AI output

1. **Modal content collapsed to zero height.** The details dialog's item table was invisible. Flex children in a scrollable column with `overflow-x:auto` get an automatic minimum size of `0`, so `.table-wrap` shrank to 0px. Fixed with `.modal-body > * { flex: none; }`.
2. **Duplicate modal ids during rapid actions.** Closing a dialog kept it in the DOM for 160ms for the fade-out, so a new dialog could coexist and `document.querySelector('#o-status')` targeted a stale element (one test attempted an update against the wrong order). Fixed by removing any existing backdrops immediately when a new modal opens.
3. **Desktop menu button visible.** `.menu-btn { display:none }` in `layout.css` lost to `.icon-btn { display:inline-flex }` in `components.css` because both are single-class selectors and the latter loads later. Fixed with `.topbar .menu-btn`, which is also overridden correctly inside the mobile media query.
4. **Duplicate event listeners stacked on every render.** Page modules bound handlers to the persistent `#view` element while only its inner HTML was replaced. Each store update or navigation added another handler, so with a few products imported, one "Export CSV" click downloaded the same file four times. Fixed by rendering each page into a fresh wrapper and binding there, so old listeners are dropped with the old DOM. Verified after repeated navigation: exactly one download and one toast per action.

These were all caught by testing rather than assumption — the Node suite passed while the UI bugs remained, which is why browser-level checks were part of the process.

---

## 6. What I can explain in an interview

- Why stock is checked for every line before any deduction.
- Why the `STATUS` map is the single source of truth and why the UI check is not enough.
- Why cancellation is guarded inside the store, not just by hiding the button.
- How duplicate order lines are merged and why that matters for the stock check.
- Why dashboard metrics are derived rather than stored.
- How the Node VM tests load browser code without a framework.
- How `localStorage` is versioned and normalised on load.
- The trade-offs of a single-user local-first design.
