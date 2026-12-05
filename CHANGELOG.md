## 3.7.0 — 2026-12-05

- Private receipt capture with attachment upload, manual total entry and linked budget expenses.
- 25 fictional demo receipt records (25% of the 100-example target).
- First-stage store basket estimator using dated offers, with coverage/missing-item disclosure.
- Admin overview, Gusio setup diagnostics, initial four-language shell translations.
- PWA release metadata and Railway deployment guide updated.

# Food Plan 3.6.0

- Added persistent server-scored Academy quizzes, ingredient substitution guide and recipe offer matching.
- Added nine illustrated recipes, 36 premium material textures and six 3D kitchen themes.
- Added Railway deployment config, persistent Volume-aware SQLite paths, readiness check and graceful shutdown.

# Food Plan changelog

## v2.0.0 - 4 December 2026

### Added
- Points wallet with a daily 5-Point check-in, recipe creation rewards (25 Points), planner rewards (10 Points), and expense-entry rewards (2 Points).
- In-app Stars progress: 100 Points = 1 Food Plan Star. Stars are virtual app points and have no cash value.
- Achievement milestones for first personal recipe, five planned meals, and 100 Points.
- Persistent shopping checklist: checked items remain checked for the signed-in account.
- Weekly budget setting and manual expense tracking in DKK.
- Food Plan AI interface and a server-only OpenAI-compatible provider integration. It is disabled until `OPENAI_API_KEY` is configured on the server.
- Food Plan v2.0 navigation and app-shell cache version.

### Preserved
- Existing registration/login, SQLite users, sessions, recipes, meal plans, price snapshot, store sources, Gusio OAuth client flow, and PWA assets.
- Existing database is extended with additive `CREATE TABLE IF NOT EXISTS` migrations; existing tables are not dropped.

### Not included / still needs external setup
- Gusio OAuth cannot complete until Gusio provides matching OAuth endpoints and client credentials.
- AI requires a server-side API key and may incur provider usage costs. Never put the key in browser code.
- Family shared spaces, automatic retailer price refresh, payments, and cloud/offline database sync are not implemented in this release.
- The price snapshot remains the uploaded 4 December 2026 snapshot and expires offer-by-offer; it has not been refreshed in this update.

## 2.1.0 - Pantry and store directory

- Added a private Pantry inventory with add/list/remove operations and optional expiry dates.
- Added authenticated pantry API routes and an additive SQLite table migration; existing account, recipe, planner and budget tables are retained.
- Added a dedicated Stores directory listing all five configured supermarket chains.
- Added an in-app store detail page for each supermarket with its valid saved offers, flyer period, branch references and source link.
- Added direct links to the original flyer pages so users can inspect the retailer's current published offers.
- Added Points rewards for adding pantry items.
- Updated the PWA cache version so installed clients fetch the new interface.
- Price data remains a dated flyer snapshot, not live branch inventory. Lidl remains flyer-only where item-level prices are unavailable.
- Added verified retailer homepage links separately from flyer-source links; store detail pages now offer both.
- Shopping list now flags exact ingredient-name matches already present in the user's Pantry.

## 2.2.0 — Family space and virtual kitchen

- Added a family roster with household roles (stored locally in the current browser).
- Added a cooking mission board with assignments and completion checkboxes.
- Added an interactive first-person-inspired kitchen scene with four clickable learning stations and movement controls.
- Added real-life practice guidance and kitchen-safety prompts.


## 2.3.0 — Family collaboration and first-person WebGL kitchen

- Added authenticated family groups with unique invite codes, shared roster, member removal, and invite-code refresh for owners.
- Added server-persisted shared missions, due dates, categories, per-member points, family goals and completed lesson tracking.
- Added family JSON export/import for backup and restoration.
- Replaced the CSS room mock-up with a dependency-free WebGL first-person scene, keyboard/mouse/touch controls, five interactable kitchen stations and five structured lessons.
- Added ten local material textures and included them in the PWA offline app shell.
- Added additive SQLite family-group tables; existing user data tables and records are preserved.
- Updated app version and service-worker cache to v2.3.0.


## 2.4.0 — Gemini AI Chef
- Added Google Gemini API support for the in-app AI Chef, with server-side key handling.
- Kept optional OpenAI-compatible provider support and provider selection through environment variables.
- Added quick prompts for cooking lessons, family meal planning, ingredient-based recipes and kitchen safety.
- Added local `.env` loading without an additional dependency, plus setup instructions in the AI tab.
- The API key is never embedded in browser JavaScript or the downloadable `.env.example`.

## 3.0.0 — Food Plan Universe (upgrade foundation)

- Preserved the v2.4 SQLite schema and existing account, recipe, planner, pantry, budget, family, store-price and WebGL kitchen features. Database changes remain additive; no existing tables are dropped.
- AI provider selection now defaults to `auto`: Gemini is tried first and OpenAI-compatible chat completions are used as fallback when configured. Explicit `gemini` and `openai` preferences are supported.
- Added server-side AI request timeouts, per-account request throttling, provider failure handling and a status response that reports whether a backup provider is configured.
- AI Chef now follows the language used by the user, including Russian, and the interface includes a virtual chef panel and browser-based read-aloud for text responses.
- Updated app-shell cache version and product metadata to 3.0.0.
- Added syntax-check script and release documentation. No multiplayer or matchmaking feature is included.

### Still requires external services or further development

- Gemini/OpenAI answers require a valid server-side API key and may incur provider charges. AI fallback only works when both providers are configured.
- Retailer prices remain a dated snapshot in `data/prices.json`; they are not live shelf prices or stock availability.
- Browser speech playback depends on the device's installed speech voices; it is not generated audio from the AI provider.
- Existing 3D kitchen is an interactive WebGL learning environment, not a photorealistic physics simulator.
- Gusio OAuth remains conditional on matching Gusio-side OAuth endpoints and credentials.

## Food Plan Universe feature pass (4 December 2026)

- Added account-persistent recipe favourites with additive SQLite storage and an authenticated toggle API. Recipe library now supports favourites-only view and search across recipe titles, categories, descriptions and ingredient names.
- Added browser speech-to-text input for AI Chef where the browser supports the Web Speech Recognition API and the user grants microphone permission. Typed input remains available as a fallback.
- Added AI Chef display/persona modes (character, hologram-style response, and combined) that adjust the response style while keeping provider credentials server-side.
- Added a test covering these new paths. These additions do not claim to implement a photorealistic 3D kitchen, live retailer feeds, or a full voice conversation system.

## 3.0.0 material-pack update

- Added 14 original, tileable kitchen material textures: walnut, veined marble, terrazzo, copper, subway tile, natural linen, granite, sage ceramic, chalk concrete, pale ash, jute, speckled stoneware, deep-sage lacquer and blush limestone.
- Applied the new finishes to the 3D kitchen: marble serving island, terrazzo coffee nook, cabinetry, a coffee counter, tile panel, copper fixtures, fabric drapes, woven floor runner and cookware.
- Added `public/assets/textures/catalog.json` with the material names and intended scene uses.
- Updated the PWA shell cache so these resources are available after the app shell has been installed/cached online.
- Added automated checks for the texture catalog, scene mapping and offline precache list.
- Материалы обновлены по результатам визуальной проверки: древесная текстура и мраморная прожилка получили более естественный рисунок.


## 3.1.0 — Food Plan Universe feature expansion

- Added 12 new built-in recipes while preserving existing custom recipes and account records. Recipe metadata can include allergens, dietary tags, approximate Easy/Medium/Advanced difficulty and clearly marked per-serving nutrition estimates.
- Added recipe metadata filters, portion scaling, account-specific favourites, AI recipe generation and save-to-library support.
- Added a monthly personal meal calendar and a family-shared meal calendar backed by SQLite; users can schedule a recipe or enter a custom meal title.
- Added durable shopping list items, meal-plan-to-list ingredient generation and pantry name matching for the personal list.
- Added a family-shared shopping list with add/check/remove actions and ingredient generation from the family meal plan. Family backup v2 now includes the shared meals and shopping list; only the family owner can restore a shared backup.
- Added light/dark/system theme preferences and an offline read-only account snapshot stored in the browser after a successful sign-in. Account APIs and writes still require the server connection.
- Added personal backup export/restore for recipes, plans, pantry, budget, expenses and personal shopping items. Family collaboration data continues to use its own family export.
- Added two WebGL kitchen lessons/stations (oven and pantry cupboard), bringing the existing kitchen to seven learning stations, and added fourteen additional texture materials.
- Added a server-side administrator-only price import endpoint. Admin access is configured with `FOOD_PLAN_ADMIN_EMAILS`; imports require a known store, an HTTPS source, a checked date, validity dates and validated price records. Imported offers expire automatically from the active view. This is a manual, sourced import—not a live retailer API.
- Updated PWA precache for kitchen materials and a recipe photo; added a new cache namespace.
- Added security headers, same-origin checks for browser state-changing API calls, request size limits and further validation.

### 3.1.0 limits

- Nutrition figures in the seeded catalogue are estimates, not laboratory nutrition data. Allergy information depends on each recipe's declared ingredients and must be checked against product packaging and cross-contamination warnings.
- Retailer prices are still not automatically retrieved from stores. An administrator must import a verified JSON update; branch inventory and member-app prices are not confirmed.
- The offline account snapshot is read-only and stored in browser local storage. Do not use it on a shared/public device; sign out when finished. No offline write queue or cross-device offline merge is implemented.
- AI voice input and speech playback depend on browser support and permissions. Speech audio is processed by the browser; it is not an AI voice clone.
- The kitchen is an interactive WebGL learning simulation, not a photorealistic physics simulator. The chef portrait modes are interface presentation modes, not a separate animated 3D humanoid model.
- Gusio linking still requires the matching Gusio OAuth endpoints and credentials. Email verification, password reset and production security review remain future work.


## 3.2.0 — extended AI, account security and interactive cooking (4 December 2026)

- Added persistent AI Chef history and personal context sourced from the signed-in user's pantry, upcoming meal plan and allergen exclusions.
- Added preview-and-approve AI meal planning that only references recipes in the user's own library; added clear-history control.
- Added Open Food Facts nutrition product search with source links, retrieval dates and community-data warnings.
- Added one-use password reset and email verification tokens, password change, account deletion with password confirmation, and optional Resend email delivery.
- Added persistent family notifications and per-step lesson progress with a completion gate.
- Added visible WebGL interactions for fridge, cupboard and oven doors, sink, simulated stove, ingredient pick-up/placement, a chopping animation, and a mixing animation.
- Expanded the built-in recipe catalogue to 27 recipes and added a kitchen-safety reminder in the recipe library.
- Added a limited local offline write queue for selected endpoints; edits are retried when the browser reconnects. Conflict resolution is not included.
- Added scheduled SQLite snapshots via `VACUUM INTO`, configurable interval/directory/retention, and automatic old-snapshot pruning. Backups are kept outside the public web root.
- Added a focused 3.2 regression suite and bumped the PWA cache to `food-plan-shell-v3.2.0-universe-pack-4`.
- Updated server `.env` examples for Resend and Gusio token encryption.

### 3.2.0 constraints

Retailer live stock/prices, automated store feeds, full voice-conversation streaming, animated 3D humanoid chef/lip-sync, realistic cooking physics, advanced offline conflict resolution, and a verified Gusio OAuth handshake still require external systems or further engineering. Email verification and password reset delivery require the operator's Resend credentials and verified sender domain. Server startup could not be verified in the build environment because npm registry DNS resolution failed (`EAI_AGAIN`).


## 3.3.0 — Food Plan Universe expansion

- Added persistent guided cooking and a simulated multi-stage 3D cooking sequence.
- Added family reward shop and owner moderation of claims.
- Added opt-in nearby supermarket discovery via OpenStreetMap and directions links.
- Added HTTPS retailer feed adapters, scheduled feed refresh and imported price history/compare.
- Added CSRF double-submit/session token validation.
- Added Gusio PKCE and access-token refresh handling.
- Added optional Web Push subscriptions and service-worker notification handling.
- Added four recipe photographs and updated PWA cache.

## 3.4.0 — AI app actions, animated WebGL chef and offline recovery

- Added a server-validated AI action preview/apply flow for shopping items, pantry entries and calendar meals. The UI requires explicit user approval; unsupported/destructive action types are rejected.
- Added twelve more family-friendly recipes with declared allergen lists and approximate per-serving nutrition values.
- Added unit-price comparisons only when product keys and measurement bases can be compared (kg, L or piece); displays retain dates and branch-stock caveats.
- Added a procedural WebGL chef with idle motion, eye blinking, mouth movement while browser speech synthesis plays, and five XP-unlocked colour outfits.
- Added a continuous browser speech conversation loop where the Web Speech APIs are available and permitted.
- Added an offline change-recovery panel with queued/pending/conflict/retry/blocked states and per-item retry/removal. Rejected requests stay visible instead of being silently dropped.
- Added four original local recipe photos to the PWA precache.
- Multiplayer remains excluded.

### 3.4.0 constraints

- The WebGL chef is procedural geometry, not a fully rigged or photorealistic 3D character. Cooking remains a learning simulation, not a physics/temperature model.
- Voice is browser speech recognition/synthesis, not streaming AI audio. Support varies by browser.
- Retailer feeds, Gusio, email and web push require real provider endpoints/credentials. No retailer API or Gusio account is claimed connected by default.
- Offline recovery is a local limited queue with user-visible conflict review; it is not a multi-device offline-first database or automatic merge engine.
- The build environment could not complete a live Express/browser test because npm registry DNS was unavailable. Run `npm install`, `npm run check`, `npm test` and `npm start` in a network-enabled environment before production deployment.
