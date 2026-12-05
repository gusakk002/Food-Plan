# Food Plan 3.4.0 — integration handoff for the next collaborator

This handoff identifies the exact contracts a collaborator can implement or verify. Current code must not display a service as connected until its handshake/feed has actually succeeded.

## 1. Gusio OAuth 2.0

Food Plan uses authorization-code flow with PKCE S256 and the following Gusio endpoints:

- `GET /oauth/authorize`
  - Query: `response_type=code`, `client_id`, exact `redirect_uri`, `scope=profile`, random `state`, `code_challenge`, `code_challenge_method=S256`.
  - Gusio must authenticate its own user, show a consent screen, validate the client and redirect URI, and issue a short-lived single-use authorization code bound to the code challenge.
- `POST /oauth/token`
  - JSON authorization-code exchange: `{grant_type:"authorization_code",code,code_verifier,client_id,client_secret,redirect_uri}`.
  - Food Plan expects at least `access_token`; it optionally stores `refresh_token`, `expires_in` and `scope`.
  - Refresh exchange uses `{grant_type:"refresh_token",refresh_token,client_id,client_secret}`.
- `GET /api/oauth/userinfo`
  - Bearer access token.
  - Response must include stable `sub` (or `id`); `email` and `name` are optional.

Food Plan callback URI: `/auth/gusio/callback` on the deployed Food Plan origin. The exact public callback URI must be registered in Gusio. Use HTTPS in production. Test expired codes, mismatched state, wrong verifier, denied consent, revoked refresh token and disconnect/reconnect. No real Gusio account has yet been linked in this build.

## 2. Retailer / authorised price data feeds

Food Plan does **not** scrape retailer websites and does not invent live availability. It accepts configured HTTPS JSON feeds from the retailer or an authorised data provider.

Configure `FOOD_PLAN_STORE_FEEDS_JSON` in the server `.env`, mapping known store IDs to `{url,sourceName,sourceUrl,tokenEnv}`. Optional bearer-token values stay in server environment variables.

A feed response must contain:

```json
{
  "storeId": "netto",
  "sourceName": "Official or authorised data provider",
  "sourceUrl": "https://provider.example/source-description",
  "checkedAt": "2026-12-04",
  "offers": [
    {
      "productKey": "whole milk 1 l",
      "display": "Whole milk 1 L",
      "product": "Whole milk",
      "price": 12.5,
      "unit": "1 L",
      "category": "Dairy",
      "details": "Pack size / promotion details",
      "validFrom": "2026-12-04",
      "validUntil": "2026-12-10"
    }
  ]
}
```

`storeId` must match a store already present in `data/prices.json`. Price must be positive; `checkedAt`, `validFrom` and `validUntil` must be valid ISO dates; each offer must have an HTTPS source provenance. The feed response is limited to 2 MB. `FOOD_PLAN_PRICE_FEED_SYNC_HOURS` sets refresh cadence. Test expiry, unavailable feeds, invalid JSON, redirects, token errors, repeated offers, wrong units and price corrections. A provider must separately define branch identifiers/stock if it can lawfully expose those fields; the current UI does not claim branch stock.

## 3. Email delivery

The existing Resend adapter needs:
- `RESEND_API_KEY`
- `MAIL_FROM` using a sender address verified by Resend

Test registration verification, resend limits, expired and one-use verification tokens, password reset, unknown email response and mail-provider failure. Do not log full reset/verification links.

## 4. Web Push

Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Requires HTTPS and browser permission. Test permission denied, subscription replacement, invalid/expired endpoints (404/410 cleanup), and push delivery after the page is closed.

## 5. AI providers and speech

- `FOOD_PLAN_AI_PROVIDER=auto` tries Gemini first and configured OpenAI-compatible provider second.
- Secrets are server-only. Validate timeout, quota, malformed JSON, provider fallback and prompt-injection boundaries.
- Continuous voice uses browser Web Speech recognition and speech synthesis. It is not a low-latency duplex audio model or a generated voice identity. A voice/realtime collaborator would need to define an authenticated server-side streaming contract, user consent, retention policy and browser fallback before integration.

## 6. 3D character and cooking simulator

Current renderer is custom WebGL and has procedural chef geometry, idle motion, blink/mouth animation, five color outfits and seven kitchen stations. A 3D artist can provide a properly licensed `.glb`/glTF rig with:
- humanoid skeleton and named bones;
- idle, talk, walk, point and interaction clips;
- facial blendshapes or a defined mouth rig for lip-sync;
- PBR materials and texture maps;
- low/medium mesh LODs and mobile draw-call budget;
- explicit licence and attribution.

The current 3D cooking path is an educational visual simulation, not physical cooking or real appliance control. Any future heat/food model must clearly be labelled as simulated and keep safety advice age-appropriate.

## 7. Required acceptance checks with collaborator

1. Provider documentation and staging credentials supplied securely (never inside the ZIP or chat transcript).
2. Contract tests and staging integration tests added to the repository.
3. No fake availability, prices, connection state or successful OAuth status.
4. Timeouts, rate limits, retries, revocation and error messaging tested.
5. Secrets stored in deployment environment variables; rotate any credentials used in staging.
6. Existing user database migrations remain additive and a pre-upgrade backup is tested.
7. Multiplayer remains excluded.
