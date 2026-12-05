# Food Plan Universe 3.7.0 — first 25% of missing features

## Added in this increment

- **Receipt book:** save store, date, total and notes; attach a JPEG, PNG, WebP or PDF up to 3 MB. Attachments are stored outside the public directory and served only to the signed-in owner.
- **Budget link:** saving a receipt also creates a matching expense; deleting the receipt removes that linked expense.
- **25 demo receipts:** synthetic entries in `public/sample-receipts.json`; these are not real receipts or real shop prices. This is 25% of the requested 100-example catalog.
- **Basket estimate:** compares unchecked shopping-list items with current dated offers using conservative product-name matching. It reports store coverage, unmatched items and an estimated package-price total. It assumes one package per matched line and does not apply quantities.
- **Admin overview:** aggregate counts for accounts, recipes, receipts, family groups, imported prices and SQLite file size.
- **Gusio diagnostics:** shows whether required settings exist and whether the account is linked, without exposing secrets. It does not replace a real Gusio OAuth contract.
- **Initial shell translations:** primary navigation and hero text in English, Russian, Ukrainian and Danish. Full app localisation remains unfinished.
- PWA cache and release metadata updated to 3.7.0.

## Still incomplete

- OCR and automatic receipt line-item/date/total extraction; totals are entered manually.
- Full 100-example catalog (25 are included).
- Basket totals that account for quantities, pack sizes, promotions and travel cost.
- Confirmed shelf stock or live store prices without an authorised retailer API/feed.
- Full localisation of every screen and message.
- Active Gusio integration until its API/OAuth contract and test credentials are supplied.
- Native APK/IPA builds; this remains an installable PWA.

Receipt attachments are stored privately under `FOOD_PLAN_DATA_DIR/receipts` (on Railway, the mounted Volume). Portable JSON backups retain receipt metadata but do not embed binary attachments; archive originals separately.
