# V4.1.2 Google Integrations

- Adds prominent Google Integrations navigation page.
- Reuses existing OAuth connect endpoint; reconnecting the same Google identity updates the encrypted refresh token while retaining the account ID and project assignments.
- Adds authenticated live account health endpoint `/api/google/accounts/:id/health` using the Google Search Console properties API.
- Corrects Command Center label from misleading Connected to Configured, not tested.
- Does not change saved project files, stored tokens, generation code, or Railway environment variables.

## Acceptance checklist
1. Back up projects via Download backup.
2. Deploy and verify build.
3. Open Google Integrations; click Test GSC access to confirm expired status.
4. Click Connect / Reconnect Google, authorize the *same* Google account.
5. Test GSC access again: Connected and accessible properties.
6. In Topical Growth, confirm saved property and refresh project GSC.

OAuth in-production status does not automatically restore expired tokens. No credentials are bundled in this ZIP.
