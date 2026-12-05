# Food Plan 3.2.0 — Test report

Date: 4 December 2026

## Verified in this build workspace

- `npm run check` — passed for `server.js`, `public/app.js`, `public/kitchen3d.js`, and `public/sw.js`.
- `npm test` — 60/60 automated tests passed. Tests include source-level feature checks, SQLite schema/data smoke tests and a real VACUUM INTO backup snapshot restore check.
- Scheduled SQLite backup code, retention configuration, real snapshot restore, admin-only status/manual backup routes and route ordering — covered by regression tests (the automatic timer was not exercised in an HTTP server startup).
- ZIP integrity — verified after archive creation.
- Archive contents — no `.env`, no SQLite user database, and no known real API keys.
- Project version and PWA cache name both identify 3.2.0.

## Not verified

- `npm install` could not complete because DNS lookup for `registry.npmjs.org` failed with `EAI_AGAIN`. Express is therefore not installed in the build workspace, and live HTTP startup/API/browser end-to-end testing could not be performed here.
- Gemini and OpenAI calls were not tested because no user API keys were supplied.
- Resend verification/reset email delivery was not tested because no Resend API key, verified sender domain or public deployment URL was supplied.
- Live supermarket APIs and inventory were not tested or connected. Price imports remain manual, dated and source-attributed.
- Gusio OAuth was not verified against Gusio because the required client credentials and server endpoints are external.

## Automated suite coverage

The suite checks the app's additive SQLite schema, family sharing, AI configuration and meal-plan preview/apply paths, nutrition lookup integration, auth/account routes, persistent family notifications, cooking lesson progress, 27 built-in recipes, WebGL appliance/ingredient/chop/mix states, PWA shell, offline change queue, and multiplayer exclusions. Static/source tests do not prove that every browser interaction or external provider works in production.

## Install and recheck on Chromebook

Requires Node.js 22.5 or newer and network access to the npm registry:

```bash
cp .env.example .env
npm install
npm run check
npm test
npm start
```

Then test login, recipes, AI only after configuring a provider key, family updates with a second test account, and the 3D kitchen in Chrome.
