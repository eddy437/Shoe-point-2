# Shop owner quick guide

## Set up the store

1. Copy `.env.example` to `.env` in the project root; configure a strong `ADMIN_PASSWORD` and random `SESSION_SECRET`. Restart `npm run dev:api` after changing `.env` so the API reloads the setting.
2. Update shop contact details in `src/data/store.ts`. Replace all sample products, prices, cost prices and stock before launch.
3. Run `npm run dev:api` and `npm run dev` in separate terminals.
4. Open `/admin` and sign in with the configured owner password.

## Orders and profit

Use **Orders** to search by order number, customer, phone or city; filter by stage; inspect delivery/payment details; change a permitted order stage; and print a delivery slip from the browser print dialog. For an advance-booking order, compare the entered reference with the actual provider transaction and use **Verify payment** or **Reject** before confirming it. This is a manual review only, not payment-provider verification. COD collection reconciliation is not implemented.

Use **Catalog** to add and edit products, variants and per-size stock, and archive products without erasing past order references. Use **Inventory** for stock movements, selecting a reason and recording a note. **Expenses** records store expenses. **Reports** provides a date range, profit summary, CSV export and browser print/PDF.

Use **Settings** for the public store details and delivery/advance amounts. These values are saved in SQLite and visible in the admin, but public storefront settings are still using the typed defaults; editing them does not yet update customer-facing copy. Revenue and product cost are snapshotted when an order is placed. Demo product cost prices are zero; set actual cost prices before live orders. No demo orders or sales figures are seeded.

## Database and customer privacy

The default database is `data/shoe-point.sqlite`. Stop the API before making a manual copy. Keep backups encrypted and access-restricted. Customer phone, address, and email are order data: do not put them in logs, source control, or support screenshots.

## Before launch

This starter does not yet include staff roles, POS, payment-gateway integrations/reconciliation, notification delivery controls, full multidimensional reports, or all requested admin workflows. Verify store details, policies, payment workflow, backups, and hosting before accepting customer orders.
