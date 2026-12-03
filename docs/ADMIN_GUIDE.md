# Shop owner quick guide

## Set up the store

1. Copy `.env.example` to `.env`; configure a strong `ADMIN_PASSWORD` and random `SESSION_SECRET`.
2. Update shop contact details in `src/data/store.ts`. Replace all sample products, prices, cost prices and stock before launch.
3. Run `npm run dev:api` and `npm run dev` in separate terminals.
4. Open `/admin` and sign in with the configured owner password.

## Orders and profit

Checkout reserves stock in a SQLite transaction and returns an `SP-…` order reference. Valid stages are Pending, Verified, Dispatched, Delivered, Cancelled and Returned, with guarded transitions recorded in the audit table. The dashboard reads aggregate order/profit figures from the protected API and exports the current summary as CSV.

Revenue and product cost are snapshotted when an order is placed. Demo product cost prices are zero; set actual cost prices before live orders. No demo orders or sales figures are created. The expenses table exists, but an expense-entry screen and complete report breakdowns are not included.

## Database and customer privacy

The default database is `data/shoe-point.sqlite`. Stop the API before making a manual copy. Keep backups encrypted and access-restricted. Customer phone, address, and email are order data: do not put them in logs, source control, or support screenshots.

## Before launch

This starter does not yet include complete order/catalog/inventory/settings management, role-based permissions, payment reconciliation, or notification delivery controls. Verify store details, policies, payment workflows, backups, and hosting before accepting customer orders.
