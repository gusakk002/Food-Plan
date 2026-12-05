# Food Plan 3.1.0 — remaining development roadmap

The following are intentionally not presented as completed features:

1. Add email verification, password reset and account deletion/export workflows beyond the existing backup tools.
2. Complete and verify Gusio OAuth against the actual `/oauth/authorize`, `/oauth/token` and `/api/oauth/userinfo` endpoints and real client credentials.
3. Run real Gemini/OpenAI integration checks with test keys, including quota exhaustion and provider fallback; do not commit keys.
4. Connect licensed/official Danish supermarket APIs or approved feeds. Keep the current dated manual import and clearly dated price snapshot until verified live sources are available.
5. Add branch-level inventory and distance matching only when reliable branch coordinates, user location input and stock feeds are available.
6. Add offline mutation queue, conflict handling and safe cross-device sync; the current offline account snapshot is read-only.
7. Complete browser-based end-to-end testing on Chromebook, Android and desktop for PWA install, voice, responsive UI and WebGL kitchen.
8. Add automated server-side SQLite backup rotation, restore drills, monitoring and independent production security review.
9. Expand recipe image coverage and improve recipe difficulty estimates; nutrition and allergens must continue to be labelled as estimates/user-verifiable data.

## Explicit scope boundary

Food Plan remains a family meal-planning and cooking-learning application. It does not include Multiplayer, game rooms, matchmaking, player-vs-player competitions, public tournaments or player voice chat. Family members may share calendars, lists, cooking missions, goals and lesson progress.
