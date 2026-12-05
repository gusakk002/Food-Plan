# Gusio collaboration handoff — Food Plan 3.6.0

Food Plan keeps its existing OAuth 2.0 Authorization Code + PKCE client flow. No live Gusio collaboration is claimed in this release.

To activate the integration, the Gusio service owner must provide a test environment and confirm these compatible endpoints and claims:

- `GET /oauth/authorize` — consent screen, exact redirect URI validation, one-time short-lived authorization code, PKCE S256 challenge verification.
- `POST /oauth/token` — validate client authentication, redirect URI and verifier; issue access token and optional refresh token.
- `GET /api/oauth/userinfo` — bearer-token-protected profile with stable `sub` identifier.
- Token lifetime, scopes, revocation behaviour, rate limits, privacy policy and account deletion semantics.

Food Plan environment variables: `GUSIO_BASE_URL`, `GUSIO_CLIENT_ID`, `GUSIO_CLIENT_SECRET`, `GUSIO_REDIRECT_URI`, `GUSIO_TOKEN_ENCRYPTION_KEY`. Configure secrets in Railway Variables, never in the repository or ZIP.

Run OAuth tests against the test environment before enabling it for users.
