# Gusio × Food Plan

Food Plan now contains a collaboration status panel and retains its existing Gusio OAuth client flow.

**Current state:** not connected until the Gusio server implements `/oauth/authorize`, `/oauth/token`, and `/api/oauth/userinfo`, and valid client credentials are added to Food Plan's server `.env`.

No fake linked status is shown. Once the OAuth server is ready, the user must approve the requested profile permission before linking. Disconnect remains available in Account & Gusio.

This file records the collaboration plan; it does not claim that cross-app login is already operational.

Family synchronization is limited to shared household planning, missions, goals, lessons and shopping. This is not a multiplayer game system; there are no public rooms, matchmaking, tournaments or player voice chat.
