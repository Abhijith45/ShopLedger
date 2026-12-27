# Repository Guidelines

## Project Structure

`server.js` serves the UI, mounts routers under `/api`, and handles `GET /orders/:id/invoice`. Keep HTTP validation in `routes/` and business rules in `lib/`.

The browser uses `public/index.html`, `public/js/app.js`, and `public/css/style.css`. See `docs/architecture.svg` for the order flow. Shop details, GST slabs, and coupons live in `config.js`.

## Local Development

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `node --test` runs the suite. `npm test` is a placeholder that exits with code 1.

There is no build step. Restart the server after changing server-side JavaScript.

## Coding Style

Match the existing JavaScript style with two-space indentation, single quotes, semicolons, and CommonJS `require()` calls. Use lowercase filenames such as `inventory.js` and camelCase functions such as `getSellableStock()`. Export library functions through `exports` and routers through `module.exports`. No formatter or linter is configured.

## Testing and Data Safety

Use `node:test` and `node:assert/strict` with in-memory fixtures in `test/<module>.test.js`. Run individual suites with `node --test test/orders-ledger.test.js` or `node --test test/invoice.test.js`.

Use a disposable working copy with sample data. `lib/store.js` rewrites all of `data/db.json` when saving changes. Keep customer records, credentials, and local test transactions out of commits.

## Business Rules and Regression Checks

- **Inventory.** In `lib/inventory.js`, sellable units equal `max(0, stock - reserved)`. `check()` rejects exact availability and checks duplicate lines independently. Test both cases. `reserve()` matches `item.id` to `product.id` and deducts `item.qty` from physical stock.
- **Cancellation.** `lib/orders.js` calls `inventory.release()` from `cancel()`. It currently skips saved lines because it expects `productId`. Even on a match, it reduces `reserved` instead of restoring `stock`. Check both fields and the Khata balance before checkout, after cancellation, and after a repeated cancellation attempt.
- **Order dates.** Preserve `DD/MM/YYYY` storage. `orders.list()` compares year-first keys for newest-first sorting and inclusive filtering. Test ranges across months and years.
- **Khata settlements.** `lib/ledger.js` converts decimal strings before addition. Test repeated payments and verify invalid amounts leave customers and settlements unchanged.
- **Invoices.** Checkout and `lib/invoice.js` share `pricing.computeTotals()`. Compare line GST, coupon discount, and final total separately using mixed HSN slabs and a capped coupon.

## Commits and Pull Requests

Follow the existing scoped commit style, for example `fix(orders): sort orders chronologically`. Stage only relevant files. Link the issue, describe the behavior change, and include verification steps in the pull request. Attach redacted screenshots for UI or printed invoice changes.
