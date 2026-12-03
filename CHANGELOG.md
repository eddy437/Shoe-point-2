# Changelog

## Initial Shoe Point project

Follow-up:
- Admin sign-in distinguishes missing `ADMIN_PASSWORD` configuration from an incorrect password and reports API connection errors.
- Admin sign-in tests cover missing configuration, invalid password, and successful login.
- Added admin modules for order search/details/status and advance-payment verification, printable slips, catalog create/edit/archive, inventory adjustment history, expenses, date-range profit reports, exports, and store settings.
- Added schema migration for payment references, variant activity, inventory adjustments, and persisted store settings.

Added:
- `.env.example`
- `CHANGELOG.md`
- `docs/ADMIN_GUIDE.md`
- `docs/NOTIFICATIONS.md`
- `migrations/001_initial.sql`
- `server/app.ts`
- `server/db.ts`
- `server/env.ts`
- `server/index.ts`
- `server/schemas.ts`
- `src/data/store.ts`
- `src/lib/money.ts`
- `tests/api.test.ts`
- `tests/money.test.ts`
- `tsconfig.server.json`

Updated/scaffolded:
- `.gitignore`
- `README.md`
- `index.html`
- `package.json`
- `package-lock.json`
- `public/favicon.svg`
- `src/App.css`
- `src/App.tsx`
- `src/index.css`
- `src/main.tsx`
- `vite.config.ts`
- `tsconfig.app.json`

