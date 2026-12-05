# Food Plan 3.6.0 — test report

## Checks completed

- `npm run check` — passed for `server.js`, `public/app.js`, `public/kitchen3d.js` and `public/sw.js`.
- `npm test` — **98 tests passed, 0 failed**. This includes release metadata, Academy routes/progress, one-time XP reward logic, substitution cautions, dated recipe offers, all nine recipe photos, all 36 texture assets, six additional themes, Railway storage/health checks and the no-multiplayer requirement.
- SQLite schema smoke check — database schema and Academy table loaded in a temporary SQLite database; the 3.5 recipe insert statement executed successfully after the app's additive recipe-column migrations.
- Asset check — all new food photos and all 36 premium texture files are present.

## Not verified in this environment

Installing the project's npm dependencies timed out, so I could not start the full Express server or run browser end-to-end checks here. A live Railway deployment, account signup, AI calls, emails, push notifications, Gusio OAuth and live retailer feeds have not been tested. Railway post-deploy smoke checks are listed in the install guide.
