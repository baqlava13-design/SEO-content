# V3.4.1 — Shared admin key and Search Console diagnostics

- One admin key input in the application header, shared between Projects and Topical Growth while the page remains open. It is not stored in localStorage or cookies and is cleared by refreshing the page.
- The Google Account Manager no longer has a duplicate admin-key field.
- The Website Portfolio no longer has a duplicate admin-key field.
- Google property selection now shows a Refresh properties button, accessible-property count and explicit API/permission errors instead of a silently empty dropdown.
- On opening a saved project, the selected Google account's properties are fetched again.
- Unverified properties are excluded from the accessible-property list; they cannot provide performance data.

## Deployment and testing
Deploy the ZIP to the existing repository as usual. Preserve the Railway data volume and existing environment variables. Enter ADMIN_API_KEY once in the header, open Projects and test rename/delete; then open Topical Growth and select each connected Google account, click Refresh properties. If the API reports an error, inspect the displayed message and Railway logs. Do not share the admin key.

## Scope and limitations
This is a targeted UI/authentication correction. Google account OAuth tokens and the existing API remain unchanged. No live OAuth test or full frontend build was possible in the current environment; validate in a Railway test deployment before production.
