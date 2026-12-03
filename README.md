# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

# Shoe Point

A React 19, Vite, TypeScript storefront with an Express and SQLite API for Shoe Point, Shandar Chowk, Jhelum. Demo products are clearly identified in the typed catalog. No reviews, testimonials, or sales history are seeded.

## Requirements and local setup

Use Node.js 20.19+ (Node 22+ recommended).

```sh
npm install
cp .env.example .env
# Set SESSION_SECRET and ADMIN_PASSWORD in .env.
npm run dev:api
```

In another terminal, run `npm run dev`. The storefront runs at `http://localhost:5173`; Vite proxies `/api` to port 3001. SQLite creates `data/shoe-point.sqlite` on API startup. The database and `.env` are git-ignored.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite storefront |
| `npm run dev:api` | Start/restart the Express API |
| `npm run lint` | Run Oxlint |
| `npm test` | Run unit and API integration tests |
| `npm run build` | Type-check the app and API and build the frontend |
| `npm run preview` | Preview the frontend build |

For production, use HTTPS, a long random `SESSION_SECRET`, and a strong unique `ADMIN_PASSWORD`. Serve the API and built frontend behind a same-origin reverse proxy. Persist and back up the SQLite database; never expose its file or API port publicly.

## Implemented

- Responsive home, category, product detail, cart, checkout, order tracking, and authenticated admin screens.
- English/Urdu storefront language switch with saved preference, Urdu interface copy, RTL layout, Nastaliq font fallback, and editable Urdu product names/descriptions.
- Admin overview, order search/details/status transitions, advance-payment verification, printable order slips, product create/edit/archive, per-variant stock adjustments/history, date-range profit summary, CSV/print exports, expenses, and store settings.
- SQLite migration and typed demo catalog; Zod validation, parameterized SQL, secure HTTP-only SQLite sessions, CSRF, Helmet security headers, and rate-limited orders/login.
- Atomic stock reservations, idempotent order keys, order-time price/cost snapshots, guarded transitions (advance orders require verified payment), and audit records.
- `npm run build`, `npm run lint`, and `npm test` verify the project.

## Not yet production-complete

Role-based staff accounts, POS/counter sales, payment-provider verification (staff currently verify a submitted advance-payment reference manually), messaging delivery/retries, review and Q&A moderation, advanced report breakdowns, image upload/optimization, self-hosted fonts, full dynamic SEO/sitemap, and production monitoring are not included. Settings are persisted in SQLite but only the configured admin UI reads them at present; a public storefront settings API is not enabled. Do not accept advance payments until payment account details, reconciliation, and secure notification/payment flows are implemented and verified. See `docs/ADMIN_GUIDE.md` and `docs/NOTIFICATIONS.md`.

## Shop-specific details to replace

- Real logo; approved product/category images and product details; verified prices, costs, SKUs and stock.
- Store hours, phone/WhatsApp number, map pin, social URLs, delivery and exchange policies.
- Payment account details and advance payment/refund process.
- WhatsApp Cloud API and Resend credentials, approved WhatsApp template and verified email sender.
- Legal policies, final SEO content and Urdu translations/font assets.
