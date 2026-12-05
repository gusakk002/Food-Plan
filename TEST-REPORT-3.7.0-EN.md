# Food Plan 3.7.0 — Test report

- `npm run check`: passed (server, app, kitchen and service-worker JavaScript syntax).
- `npm test`: passed, 106 tests, 0 failures.
- ZIP packaging: archive integrity checked with `unzip -t`.
- Runtime startup: not verified in this environment. `npm install --no-audit --no-fund` timed out, so Express and web-push were not installed and a live server/browser test could not be completed.
- Railway: deployment has not been run. Follow `INSTALL-3.7.0-EN.md` and attach a persistent Volume at `/data`.

The test suite includes structural and SQLite-focused tests. Passing tests do not guarantee live retailer feeds, Gusio OAuth, AI, email, push, or a working Railway deployment without their real external services and credentials.
