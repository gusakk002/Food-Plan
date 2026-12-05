# Food Plan 3.7.0 — Food Plan Universe

This release continues the supplied v2.4.0 project and prior 3.x releases while preserving the SQLite account, recipe, planner, pantry, budget, family, store-price and WebGL-kitchen foundation. Database migrations are additive; existing user tables are not dropped.

**3.4 additions:** AI Chef can prepare reviewable app actions (shopping, pantry and calendar meals); twelve family-friendly recipes were added; compatible unit-price comparisons are available; the AI tab contains a procedural animated WebGL chef with outfit unlocks and browser voice-conversation support; and the account page now exposes an offline queue recovery panel with retry/removal for conflicts. Four new local recipe images are included in the PWA shell.

- Russian installation guide: [`INSTALL-3.4.0-RU.md`](INSTALL-3.4.0-RU.md)
- Russian release notes: [`RELEASE-NOTES-3.4.0-RU.md`](RELEASE-NOTES-3.4.0-RU.md)
- Test report: [`TEST-REPORT-3.4.0-RU.md`](TEST-REPORT-3.4.0-RU.md)
- External integration handoff: [`COLLABORATOR-HANDOFF-3.4.md`](COLLABORATOR-HANDOFF-3.4.md)
- Changes by release: [`CHANGELOG.md`](CHANGELOG.md)

**AI default:** `FOOD_PLAN_AI_PROVIDER=auto` (Gemini first, OpenAI-compatible provider second). API keys stay in the server-side `.env`. Multiplayer, public rooms, matchmaking, tournaments and player voice chat are excluded.


## Food Plan 3.7.0 and Railway

3.7.0 adds private receipt capture, sample receipts, basket estimates and first-stage localisation.

3.6.0 adds four server-scored Cooking Academy quizzes, ingredient substitutions, recipe-price offer matching, nine recipes with local photos, 36 premium kitchen materials, six more kitchen themes, and Railway deployment readiness.

For Railway, deploy from GitHub and mount a persistent Volume at `/data` before allowing real accounts to use the app. SQLite data and automatic backups use `RAILWAY_VOLUME_MOUNT_PATH`. Run one service replica with SQLite. Follow [`RAILWAY-DEPLOY-EN.md`](RAILWAY-DEPLOY-EN.md) or [`INSTALL-3.7.0-RU.md`](INSTALL-3.7.0-RU.md).

## Run locally

Requires Node.js 22.5 or newer.

```bash
cp .env.example .env
npm install
npm run check
npm test
npm start
```

Open http://localhost:8081. The database is created in `data/food-plan.sqlite`. Back up this folder before replacing project files, and keep `.env` private.

## Current limitations (3.7.0)

- **AI:** provider calls require valid server-side keys and may incur costs. AI-generated actions are limited to adding shopping/pantry items and proposing meals, and require explicit approval. The AI does not run arbitrary app commands.
- **AI voice:** continuous recognition/playback uses browser Web Speech APIs and varies by browser/device. It is not streamed or generated audio from the AI provider.
- **3D kitchen:** a custom WebGL kitchen with seven stations, a procedural chef mascot, speaking/idle animation and five outfits. It is an educational visual simulation, not full rigid-body physics, realistic thermal modelling, or real appliance control.
- **Nutrition/allergens:** built-in nutrition is approximate and community product-label data can be incomplete. Verify packaging and cross-contamination information; allergen filters can only act on declared data.
- **Receipts:** the receipt book stores private image/PDF attachments and manually entered totals. OCR, line-item extraction and automatic receipt date/total recognition are not included. The sample catalog contains 25 fictional examples, not real receipts. Portable JSON backups retain receipt metadata but not uploaded binary files.
- **Basket estimate:** compares unmatched shopping-list names with current valid dated offers. It currently assumes one pack per matching line and does not total requested quantities, transport cost or verified branch-specific stock.
- **Stores/prices:** OpenStreetMap provides community-mapped supermarket locations, not confirmed opening hours or stock. Prices are sourced snapshots/imports. Automatic refresh works only for configured official/authorised HTTPS JSON feeds; no Netto, føtex, REMA 1000, Lidl or 365discount private feed is supplied in this ZIP. Unit-price comparison skips ambiguous/unparseable package units.
- **Localisation/admin:** the main navigation and hero labels have first-stage English, Russian, Ukrainian and Danish translations, not a fully translated interface. The admin view is a basic protected overview, not a full user-management console.
- **Gusio:** OAuth 2.0 PKCE client code is present, but linking is inactive until Gusio implements matching endpoints and provides credentials. See `COLLABORATOR-HANDOFF-3.4.md`.
- **Email/push:** verification/reset requires Resend credentials and a verified sender domain. Web Push requires HTTPS, VAPID keys and browser permission.
- **Offline:** selected writes may queue locally and show pending/conflict status with manual retry/removal. This is not a conflict-free multi-device offline-first database. Account APIs and AI require connectivity.
- **Security/operations:** password hashing, CSRF-token checks, origin checks, request limits and scheduled local SQLite backups are present. Still perform a production security review, configure HTTPS, secure external backups, monitoring and a persistent/distributed rate limiter before public deployment.
- **Runtime validation:** the source test suite and JavaScript syntax checks run locally, but this build environment could not resolve the npm registry to install Express and web-push. A live Express startup/browser end-to-end test remains unverified; run the installation commands on a network-enabled Chromebook/server before deploying.

## External integrations

Use `.env.example` as the template. Never commit `.env`, API keys, passwords, user databases or backup files. Store all real credentials in the deployment platform's secret/environment settings.

- **AI:** `GEMINI_API_KEY`, optionally `OPENAI_API_KEY` and model settings.
- **Email:** `RESEND_API_KEY`, `MAIL_FROM`.
- **Gusio:** `GUSIO_BASE_URL`, `GUSIO_CLIENT_ID`, `GUSIO_CLIENT_SECRET`, `GUSIO_REDIRECT_URI`, `GUSIO_TOKEN_ENCRYPTION_KEY`.
- **Retailer price feeds:** `FOOD_PLAN_STORE_FEEDS_JSON`, optional per-feed token variables.
- **Web Push:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.


# Food Plan v2.0

A fresh Node.js + SQLite meal-planning app with account registration, built-in recipes, personal recipes, a meal planner, a generated shopping list, and a Gusio OAuth connection flow.

## Run locally

Requires Node.js 22.5 or newer.

```bash
cp .env.example .env
npm install
npm run check
npm test
npm start
```

Open http://localhost:8081

The database is created in `data/food-plan.sqlite`. Keep a copy of this folder before replacing project files, and keep `.env` private.

## Authentication

Registration and sign-in use server-side sessions in HttpOnly cookies. Passwords are hashed with Node.js `scrypt`; passwords are never stored as plain text. This release adds security headers, a same-origin `Origin` check for browser state-changing API requests, and a basic in-memory limit of 20 registration/sign-in attempts per IP/path in 15 minutes. This is still not a complete production identity system: email verification and password reset require Resend configuration; full CSRF-token protection, distributed/persistent rate limiting, monitoring and an independent security review are still required before public production use. Account deletion requires password confirmation.

## Recipes

System recipes are seeded into SQLite on first launch. Users can create private recipes and schedule them in their own meal plans. Shopping lists are generated from scheduled recipe ingredients.

## Gusio connection

Food Plan includes the client side of an OAuth 2.0 authorization-code connection. A real connection requires the Gusio server to implement matching endpoints:

- `GET /oauth/authorize` - show the Gusio user a clear consent screen; validate client, redirect URI and requested scope; issue a short-lived one-time authorization code.
- `POST /oauth/token` - exchange the code after validating client credentials and redirect URI.
- `GET /api/oauth/userinfo` - return at least `{ "sub": "stable-user-id" }` for a valid bearer token.

Configure `.env`:
- `GUSIO_BASE_URL`
- `GUSIO_CLIENT_ID`
- `GUSIO_CLIENT_SECRET`
- `GUSIO_REDIRECT_URI`

Register the exact redirect URI in Gusio. The Food Plan callback is `/auth/gusio/callback`. Do not put the client secret in browser JavaScript. The connection is not active until the Gusio OAuth endpoints exist and the user grants consent.

The requested “wait 1-2 minutes” is not simulated: OAuth should redirect back immediately after actual consent and successful verification. Showing a fake delay would make the flow less trustworthy.

## Local supermarket price snapshot (4 December 2026)

A manually checked, date-bounded offer snapshot is included for **Aalborg and Nørresundby, Denmark**. It contains 45 item-price records from the current flyers of Netto, REMA 1000, 365discount and føtex. Lidl's current Aalborg flyer is linked, but the inspected sources did not expose a structured product-price list, so Food Plan shows the flyer status without inventing item prices.

The snapshot is in `data/prices.json`, and `/api/prices` returns only records whose validity dates include the current date in the Europe/Copenhagen timezone. The Store prices page includes store filters, product search, validity dates, source links and known nearby branches:

- Netto: https://spareposen.dk/netto
- REMA 1000: https://spareposen.dk/rema1000
- 365discount: https://spareposen.dk/365/tilbud-avis
- føtex: https://spareposen.dk/fotex/n%C3%A6ste-uge-avis
- Lidl current Aalborg flyer: https://radarsuper.com/dk/lidl/tilbudsavis/aalborg

These are published flyer prices, not real-time branch inventory. Flyers are chain-wide where the source says so; product stock, local coupons, membership conditions and pack variants can differ. The app deliberately labels incomplete pack-size information and does not invent missing prices. The snapshot is **not auto-refreshed**: replace `data/prices.json` after checking the next valid leaflets. Do not leave expired records marked as current.

## PWA installation (v3.4.0)

Food Plan includes a web app manifest, branded PNG icons, a service worker, and an install control.

- **Android / desktop Chromium:** open the deployed HTTPS address (or `localhost` during development), then use **Install app** when the browser offers it.
- **iPhone / iPad:** open the deployed HTTPS address in Safari, tap **Share**, then **Add to Home Screen**.
- **Offline:** the app shell and local 3D/chef/recipe assets are cached. After a successful online sign-in, Food Plan can display a last-saved account snapshot from local storage. Account APIs and AI require a network connection. Selected writes may queue locally; the Account page shows pending/rejected items and lets you retry or remove them. Cross-device offline merge is not supported. Sign out after use and do not use the snapshot on a shared device.
- **Updates:** the service worker replaces the previous app-shell cache when a new version is deployed.

PWA installation requires HTTPS on a public server. `localhost` is accepted by browsers for local development. This update does not turn the server/database into an offline-first sync system.

## v2.0 additions

- Points: 25 for creating a personal recipe, 10 for adding a meal, 2 for recording an expense, and a daily 5-Point check-in. 100 Points show progress to one in-app Star. These are virtual rewards, not cash.
- Achievements and a Points history.
- Shopping-list checkboxes persist per account.
- Weekly budget and manually recorded expenses in DKK.
- Food Plan AI is available after server configuration. Add `OPENAI_API_KEY` to `.env`; optionally set `FOOD_PLAN_AI_MODEL` and `FOOD_PLAN_AI_URL`. The key stays on the server. AI use may incur provider costs.
- New tables are additive. Keep a backup of `data/food-plan.sqlite` before upgrading.

Historical v2.0 note: at that point family shared spaces, supermarket refresh and database offline sync were not implemented. Later releases added family collaboration and manual price imports. Automatic retailer feeds and full offline database synchronisation still require external systems/further work; Gusio linking still requires matching OAuth endpoints on the Gusio server. See `CHANGELOG.md`.


## v2.1 Pantry and Stores

After signing in:
- Open **Pantry** to add products you already have, optional quantities, categories and expiry dates.
- Open **Stores** to see Netto, REMA 1000, 365discount, føtex and Lidl.
- Select a store to open its Food Plan detail page, inspect recorded flyer prices and branch references, then open the retailer's official website or the original flyer source in a new browser tab.

Store prices are only the dated offers included in `data/prices.json`. They are not live shelf prices or confirmed branch stock. Some stores may have a flyer but no structured item prices. Do not treat expired offers as current.

Pantry records are private to the signed-in account. The new SQLite table is created additively; do not delete the existing database.

## v2.2 Family space and virtual kitchen

- **Family space:** add household members with roles and create assigned cooking missions. In this starter release, these entries are stored in the browser's local storage on the current device; they are not yet synced between family accounts/devices.
- **Virtual kitchen:** a lightweight first-person-inspired 3D-style room with movement controls and clickable stations for food preparation, washing, stove/pasta practice and kitchen safety.
- **Learn here, try it in real life:** short lesson prompts connect the virtual stations to practical cooking steps. Real cooking involving knives, heat or appliances should be supervised by a responsible adult where appropriate.

The virtual room in the current release is a real-time WebGL scene implemented in `public/kitchen3d.js`. It is a learning simulation, not a photorealistic physics simulator. Multiplayer presence and multiplayer gameplay are intentionally excluded.


## v2.3.0 — Family collaboration and first-person 3D kitchen

### Family spaces

- The first signed-in account is given a private family space and an owner invite code.
- Other people create or sign in to their own Food Plan accounts and use the 10-character invite code to join that family.
- Members see the same family roster, missions, goals and completed kitchen lessons on their own devices after refresh; a Refresh data control is provided in the Family tab.
- The owner can refresh the invite code and remove invited accounts. An account can belong to one family space at a time.
- Missions can be assigned to a named account or to everyone, with categories, optional due dates and a simple points leaderboard.
- Family goals have a target and progress counter. Family data can be exported to or restored from a JSON backup.
- This is account-based family collaboration; users must have a deployed Food Plan server and their own sign-in. It is not anonymous peer-to-peer multiplayer.

### Virtual Kitchen

- Replaced the earlier decorative CSS mock-up with a dependency-free WebGL 3D room and first-person camera.
- Keyboard: W/A/S/D to move, arrow keys to turn, mouse to look after clicking the scene, E to interact, Esc to release mouse capture.
- Touch users can use the on-screen movement pad and station shortcuts.
- Five interactive learning stations: sink and washing, preparation counter, stove, fridge and serving island.
- Each station has a short simulation lesson, a practical real-life activity and a safety reminder.
- Added ten locally stored high-resolution material textures: oak floor, sage cabinets, cream quartz, sage tile, brushed steel, warm plaster, maple butcher block, charcoal stone, sage linen and warm ceramic. They are included in the offline PWA app shell.
- The scene is real-time WebGL geometry rendered in the browser. It is a learning simulation, not an exact physics model or a substitute for adult supervision around knives, heat and appliances.

### Run the project

1. Install Node.js 22.5 or newer.
2. In the project folder run `npm install`.
3. Copy `.env.example` to `.env` and set any optional server integrations you intend to use.
4. Run `npm start` and open `http://localhost:8081`.
5. Create a Food Plan account. Open **Family & 3D kitchen** to find the family invite code and enter the virtual kitchen.

The SQLite database is extended using additive table creation; existing recipes, plans, budgets, Pantry items and account data are retained. Back up `data/food-plan.sqlite` before upgrading a deployed installation.


## v2.4.0 — Gemini AI Chef

Food Plan includes an AI Chef endpoint that supports Google Gemini and an optional OpenAI-compatible provider. Gemini is selected by default when `GEMINI_API_KEY` is present.

### Connect Gemini (recommended)

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. In the project root (the same folder as `server.js`), copy `.env.example` to `.env`.
3. Open `.env` and set:
   ```
   GEMINI_API_KEY=your_real_key_here
   GEMINI_MODEL=gemini-2.5-flash
   FOOD_PLAN_AI_PROVIDER=gemini
   ```
4. Restart Food Plan (`npm start`).
5. Sign in, open **Food Plan AI**, and ask the AI Chef a cooking question.

The server reads `.env` at startup. The API key is used only by the server and is not exposed to browser JavaScript. Never commit or share `.env`; keep it out of public ZIP files and source control. The archive includes `.env.example` with blank secret fields only. Protect the key in Google AI Studio and review Google's current quotas and billing terms.

### Optional OpenAI provider

Set `OPENAI_API_KEY` and `FOOD_PLAN_AI_PROVIDER=openai`. You can configure `FOOD_PLAN_AI_MODEL` and optionally `FOOD_PLAN_AI_URL`. Do not put either provider key in `public/` files.

### AI Chef capabilities

- Recipe ideas and step-by-step cooking help
- Ingredient substitutions and pantry-based meal ideas
- Family meal plans and budget-friendly suggestions
- Beginner cooking lessons and kitchen safety reminders
- Food storage guidance

AI output can be inaccurate; verify food safety information. Children should have adult supervision around knives, hot surfaces and appliances. Provider usage may incur costs.

## Food Plan Universe feature pass

- Recipe library includes a per-account favourites list stored in SQLite, favourites-only filtering and search across recipe title, description, category and ingredient names.
- AI Chef offers browser speech-to-text when the browser supports Web Speech Recognition and the user grants microphone permission. Typing remains available.
- AI Chef has character, hologram-style response and combined modes. These alter presentation and response style; they are not separate 3D character assets.
- Automated tests cover the added features. See `TEST-REPORT-3.2.0-RU.md` for checks and environment limitations.

## Expanded 3D Kitchen Material Pack

The 3D kitchen now includes 14 additional original, tileable materials alongside the original ten: walnut grain, warm veined marble, light terrazzo, brushed copper, ivory subway tile, natural linen, dark granite, sage ceramic, chalk concrete, pale ash wood, woven jute, speckled stoneware, deep-sage lacquer and blush limestone. They are used on the serving island, coffee nook, cabinets, cookware, fixtures, window drapes and floor runner. See `public/assets/textures/catalog.json` for the asset catalogue. The service worker pre-caches the material files as part of the app shell; the first cache installation requires an internet connection.


## v3.2.0 additions and setup

### Family shared shopping

Open **Family & 3D kitchen → Family shopping list**. Members in the same invite-code family space can add items, mark them complete and remove them. Generate ingredients from the shared family meal plan; this does not automatically infer each member's pantry stock, so check the pantry first.

### Cooking Academy

The Points & awards tab shows XP-based levels, five skill tracks, achievements and daily missions. Mission progress is calculated from account records (today’s planned meals, pantry items, personal recipes and shopping items); each mission reward can be claimed once on its day.

### Administrator price imports

Add administrator email addresses to the server `.env`:

```env
FOOD_PLAN_ADMIN_EMAILS=admin@example.com,another-admin@example.com
```

Restart Food Plan and sign in using one of those accounts. The **Price comparison** page will show the JSON import control. Start from `data/price-import-template.json`, use a known store ID (`netto`, `rema1000`, `365discount`, `fotex`, or `lidl`), replace the example values with verified data, include an HTTPS source URL and checked/validity dates, then import. Expired entries are hidden automatically. The importer does not scrape stores or guarantee local stock.

### Backups and offline data

Personal backup export/restore covers recipes, meal plans, pantry, personal shopping list and budget/expense data. Family missions and shared state retain their separate family export. A successful online load stores a read-only snapshot in the current browser for offline viewing. A limited queue can also store selected changes (recipes, plans, shopping, pantry, budget and preferences) and retry them after reconnection. There is no conflict resolution or multi-device merge; review saved data after reconnecting. Do not use the snapshot on a public/shared device; sign out when finished.


## v3.2.0 account, AI and kitchen additions

- AI conversations persist in SQLite and can be cleared from the AI Chef page. Personal AI context can include saved pantry items, upcoming meals and configured allergen exclusions.
- AI weekly meal plans are previewed first and only use recipe IDs already present in the user's library; the user explicitly approves before the server applies the plan. AI-generated recipes can be reviewed and then saved to the recipe library.
- Open Food Facts lookup can return packaged-food nutrition details with a source URL and retrieval timestamp. Values may be community-submitted and must be checked against the package label.
- Account flows include change password, delete account with password confirmation, one-time password-reset tokens and email-verification tokens. Email delivery requires a configured Resend API key and a sender domain accepted by the provider.
- Family updates create persistent in-app notifications. Family lesson step progress is stored and the completion award is gated on checking every practice step.
- The first-person WebGL kitchen now responds visually to interactions: fridge and pantry doors open, the oven door moves, sink water toggles, the simulated burner changes appearance, a tomato can be picked up and chopped in an animation, slices can be plated, then mixed in a bowl. These are learning-simulation interactions, not real appliance control or cooking physics.
- A limited offline write queue stores selected first-party changes on the current browser and retries them after reconnection. It does not provide conflict resolution, background sync guarantees or safe multi-device merging; inspect the app after reconnecting to confirm the queued edits.

### v3.2.0 configuration

Optional email verification and password-reset delivery:

```env
RESEND_API_KEY=your_resend_key
MAIL_FROM=Food Plan <noreply@your-verified-domain.example>
BASE_URL=https://your-public-food-plan-domain.example
```

Optional Gusio token encryption key (keep private and stable between restarts):

```env
GUSIO_TOKEN_ENCRYPTION_KEY=use-a-long-random-secret-here
```

Do not put any secret in `public/`, frontend JavaScript, GitHub or the ZIP archive.


## Automatic SQLite backups (v3.2.0)

The server creates a consistent SQLite snapshot about one minute after startup and then at the configured interval. Configured admins can also create a snapshot immediately and inspect the latest backup timestamps from Account & Gusio. Defaults are `data/backups`, every 24 hours, retaining up to 14 recent snapshots within the 14-day window. Configure with `FOOD_PLAN_BACKUP_DIR`, `FOOD_PLAN_BACKUP_INTERVAL_HOURS` and `FOOD_PLAN_BACKUP_RETENTION_DAYS`. Keep the backup directory on persistent storage, outside `public/`; copy backups off-device regularly.

The 3.2.0 seed catalog now contains 27 built-in recipes. Nutrition values are estimates, not clinical or laboratory analysis. The recipe page includes reminders that an adult should supervise knife work and hot appliances.


## 3.3.0 additions

- **Guided cooking:** persistent step-by-step recipe sessions, progress restore, a simple kitchen timer and a one-time 40 XP completion reward. The 3D kitchen now simulates ingredient preparation, transfer to a pan, a timed visual heat cycle, plating and mixing. It is an educational visual simulation only; it does not heat real food or model physical cooking.
- **Family rewards:** owners can create reward items, members can request them using points earned on assigned completed missions, and owners can approve, decline or mark approved requests fulfilled. Pending and approved requests reserve points.
- **Nearby supermarkets:** the user must explicitly click the location button and grant browser geolocation permission. Coordinates are sent to the server for one OpenStreetMap Overpass lookup, are not stored, and results may be incomplete.
- **Retailer feed connectors:** administrators can configure official or authorised HTTPS JSON feeds in `FOOD_PLAN_STORE_FEEDS_JSON`. The feed payload contains `sourceName`, `sourceUrl`, `checkedAt`, and an `offers` array compatible with `price-import-template.json`. Optional bearer credentials are referenced by environment-variable name. The app can manually sync configured feeds or refresh them on the configured schedule. It does not pretend a retailer is connected until an endpoint and valid credentials are configured.
- **Price history and comparison:** imported price records can be searched and compared when the product name and unit match exactly. Imported history is not a continuous daily price series.
- **CSRF protection:** state-changing API requests require a same-site CSRF token stored in a cookie and checked against the authenticated session.
- **Gusio OAuth:** the authorization request uses PKCE S256, tokens are encrypted at rest, and expiring access tokens are refreshed when a refresh token is available. The Gusio server must support the matching OAuth/token/userinfo endpoints and PKCE.
- **Browser push:** the project supports Web Push subscriptions through `web-push`. Generate VAPID credentials and set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` on the server. Users must opt in on each device.

### Retailer feed JSON contract

Configure `FOOD_PLAN_STORE_FEEDS_JSON` as a JSON object keyed by a store ID from the app's store catalog. Example shape (replace the example domain with a real official/authorised endpoint):

```json
{
  "netto": {
    "url": "https://api.example-retailer.dk/food-plan/offers",
    "sourceName": "Retailer official feed",
    "sourceUrl": "https://www.netto.dk/tilbud",
    "tokenEnv": "NETTO_FEED_TOKEN"
  }
}
```

The endpoint must return JSON with `checkedAt` (`YYYY-MM-DD`), `sourceName`, `sourceUrl` (HTTPS), and `offers` (1–300 records). Each offer needs `display`, `product` or `productKey`, `price`, `unit`, `validFrom`, and `validUntil`. Price data is imported only after validation. The app cannot connect to private retailer systems without a retailer/authorised provider API contract.

### Web Push setup

Install the dependencies with `npm install`, generate a VAPID pair using `npx web-push generate-vapid-keys`, and set the three VAPID variables in the server `.env`. Use HTTPS in production; localhost is suitable for local development. The optional push dependency is `web-push`.

### 3.3 limitations

- The 3D kitchen is custom WebGL geometry and visual state simulation, not a photorealistic physics simulator or animated rigged 3D chef.
- Store lookup uses OpenStreetMap community data, not verified store hours, stock, loyalty prices or live inventory. Retailer price feeds require real endpoints and credentials.
- Push delivery requires VAPID credentials, browser support and user permission.
- Gusio linking is not verified until the target Gusio service has compatible OAuth2 PKCE, token, refresh and userinfo endpoints plus valid client credentials.
- Offline changes queue locally and are retried; full multi-device conflict-free offline editing is not guaranteed.
- Automated tests and static syntax checks do not replace a real production browser/server, email, push, AI or retailer integration test.


## 3.7 receipt capture and basket estimate

Budget now includes a private receipt book. Enter the store, date and total, then optionally attach a JPEG, PNG, WebP or PDF up to 3 MB. The saved total is linked to an expense. OCR is not yet available, so enter totals manually. `public/sample-receipts.json` contains 25 fictional examples (25% of the requested 100); these are not real store prices.

The Shopping List view can estimate a basket from current dated flyer/import offers. It matches item names conservatively and assumes one package per matched list row; unmatched items and coverage are shown. It cannot confirm branch stock or calculate quantities.

For 3.7.0 deployment, use `INSTALL-3.7.0-RU.md` or `INSTALL-3.7.0-EN.md`. Keep `/data` on a Railway Volume. Receipt attachments are private and are not included in portable JSON backups.
