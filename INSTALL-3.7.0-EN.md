# Food Plan 3.7.0 on Railway

1. Extract the ZIP and push the project contents to a GitHub repository.
2. Create a Railway project from that repository. Start command: `npm start`; Node.js 22.5 or newer.
3. Create a Railway Volume mounted at `/data`. SQLite, scheduled backups and private receipt attachments are stored under the data directory.
4. Set health check path to `/api/ready`. After deploy, `/api/health` should return version `3.7.0`.
5. Put AI, email, push and Gusio credentials in Railway Variables only. Never commit secrets.
6. Configure `FOOD_PLAN_ADMIN_EMAILS` with the administrator email.
7. For store prices, obtain an official/authorised HTTPS JSON feed and configure `FOOD_PLAN_STORE_FEEDS_JSON`. Without a real feed, only included dated data is shown.

## First-run checks

- Create a test account.
- Save a receipt with a manually entered total and confirm it appears in Budget.
- The attachment should only open while signed in as its owner.
- Add shopping-list items and use “Compare my basket across stores”. Results disclose unmatched items and assume one package per line.
- Restart the service and verify receipt metadata and attachments persist on the Volume.

OCR is not included; enter the receipt total manually. Portable JSON backups include receipt metadata but not binary attachments. Run SQLite on one service replica.
