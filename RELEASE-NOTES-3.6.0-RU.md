# Food Plan 3.6.0 — Universe update

## New in 3.5/3.6

- Four persistent Academy quizzes: hygiene, allergens, storage and budget planning. Results are scored on the server; 75% passes; each quiz awards 20 XP once.
- Ingredient substitution guide for common cooking ingredients, with an explicit allergen safety warning.
- Recipe ingredient offer matching using active built-in flyer snapshots and authenticated imported offers. Source links and expiry dates are shown.
- Nine additional recipes with local food photos, approximate nutrition and declared allergens.
- Six additional 3D kitchen themes: Market Garden, Chef Atelier, Nordic Stone, Bistro Evening, Mediterranean Kitchen and Seaside Villa (11 total).
- Thirty-six new 2048px procedural material textures, loaded lazily when a theme is selected.
- Quiz progress is included in personal backup export/restore and is removed with account deletion.
- Railway deployment config, health/readiness checks, graceful shutdown, and Volume-aware SQLite/backup directories.

## Railway storage

Mount a persistent Railway Volume at `/data`. The app uses `RAILWAY_VOLUME_MOUNT_PATH` automatically. With no volume, local development uses `./data`. Run one application replica with SQLite.

## Preserved

Existing authentication, CSRF protection, recipes, meal planner, pantry, budget, family, AI Chef, stores, price import, push-notification configuration, Gusio OAuth client and PWA remain in the project. Multiplayer is not included.

## Important limitations

Recipe offer matching is text-based and does not calculate portion cost or confirm local stock. Substitution ideas are not allergy-safe guarantees. AI/email/push/Gusio/retailer connections need valid external configuration and compatible services.
