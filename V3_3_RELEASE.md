# V3.3 — Multi-website Google Account Manager

Based on V3.2 Architecture & Gap Review. This is a source package, **not deployed**.

## Included
- Multiple Google OAuth accounts, each with a separate refresh token encrypted at rest (AES-256-GCM).
- A single OAuth client and callback for all accounts; new `GOOGLE_TOKEN_ENCRYPTION_KEY` is required.
- OAuth state supports concurrent authorization flows.
- Account listing, accessible GSC property discovery, disconnect, legacy-token import.
- Per-project Google account/property selection, server-side property permission verification.
- Search Console query data and a query/page API for each project, with optional fallback to SERP research when no GSC property is assigned.
- Existing V3.2 topical maps, architecture review, competitor research and content generation remain.

## Railway setup
1. Back up the existing Railway persistent volume, especially `growth-projects/` and `google-oauth-tokens.json`. Do not delete the volume.
2. Add `GOOGLE_TOKEN_ENCRYPTION_KEY` to Railway Variables. Generate with `openssl rand -hex 32` and store it securely. **Do not rotate this key without migrating encrypted tokens**.
3. Keep `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_API_URL`, `ADMIN_API_KEY`, `DATA_DIR`, `OPENAI_API_KEY`, `SERPER_API_KEY` unchanged.
4. In Google Cloud, confirm the OAuth callback `https://seo-content-production-854a718e.up.railway.app/api/google/callback` is authorized. If in Testing mode, client Google accounts may need to be listed as test users; production publishing/verification may be required.
5. Deploy the contents of this ZIP into the existing GitHub repo. Railway should build with `npm install` / `npm run build` and start with `npm start` according to existing settings.
6. In Topical Growth, enter your `ADMIN_API_KEY`. Click **Import previous Google connection** once to migrate the old token, or connect Google afresh.
7. Click **Connect another Google account** for each customer account. Select the account and its exact Search Console property under the relevant saved SEO project, then **Save project connection**.
8. Confirm each website's Search Console data loads. A website without GSC must still be usable with Serper + OpenAI.

## Limitations / known follow-up
- This package was syntax checked for backend JavaScript. Frontend build and end-to-end Google OAuth were **not** verified in this environment (npm dependency install unavailable). Test on a staging Railway deployment before production.
- Google Ads Keyword Planner requires a separate Ads OAuth integration; existing legacy Ads access is not guaranteed after migrating to the new read-only Search Console OAuth scope. This is not a Keyword Planner release.
- Admin-key protection is retained from the existing project; for external customer access, implement proper user authentication and authorization before sharing the app. Do not send clients the `ADMIN_API_KEY`.
- Google OAuth credentials and token storage require a persistent Railway volume. If OAuth is in Testing mode, Google may expire refresh tokens after seven days.
- The current `Topical Growth` page still combines project creation and project editing. Future UI work can separate a dedicated portfolio dashboard.
