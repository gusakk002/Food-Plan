# Food Plan 3.7.0 — Railway deployment

1. Put the ZIP contents in a GitHub repository. Railway deploys from a connected GitHub repository; it does not treat the ZIP as a running service by itself.
2. In Railway choose **New Project → Deploy from GitHub Repo** and select the repository.
3. Open the service **Volumes** settings and create a persistent Volume mounted at `/data`. Do this before creating real accounts. The app detects Railway-provided `RAILWAY_VOLUME_MOUNT_PATH` and places `food-plan.sqlite` and scheduled backups on that volume.
4. Use `npm start` as the start command and `/api/ready` as the health check. Set them in Deploy settings if Railway does not automatically apply `railway.json`.
5. Add external credentials only in Railway **Variables**. Never commit `.env` or put API keys in the ZIP.
6. Open the Railway public domain and verify `/api/health` returns `ok: true` and `version: 3.7.0`.
7. Create a test account, save a recipe, restart the service, and verify that it remains saved.

## Important

- A persistent `/data` Volume is required for SQLite durability across redeployments.
- Keep the service to one running replica while using SQLite. Multiple replicas should use a shared database (for example PostgreSQL) instead.
- Node.js 22.5+ is required for the built-in `node:sqlite` module. This project pins Node 22.16.0 in `.node-version`.
- The service binds to `0.0.0.0` and uses Railway's `PORT`.
- Built-in backups on `/data/backups` are not a substitute for off-platform backups.
