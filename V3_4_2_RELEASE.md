# V3.4.2 — Project setup and admin key usability

- One shared Admin key in sticky header. Verify key button checks protected backend endpoint. Key stays in React memory only; never saved in browser storage.
- Existing website: required URL. New website: optional planned URL, required business description. Backend accepts and normalizes optional new-site URL.
- Projects rename/delete continue to use same key.
- No database migration or Railway variable changes required.
- This patch does not change Search Console property filtering.
