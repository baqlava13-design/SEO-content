# V3.4 — Website-first workspace (initial implementation)

## Included
- Projects is the default landing screen, rather than a keyword-first brief.
- Start an **existing website** using its URL, or a **new website** with a business description. Seed keywords are optional.
- Initial AI-generated topical map, with clear disclaimers that it is *not* verified keyword discovery, an actual crawl, a SERP gap audit, or measured search volume.
- Group saved growth analyses by website, open individual analyses, rename and delete them.
- Rename and deletion require `ADMIN_API_KEY` entered in the UI and sent as `x-admin-key`; delete removes only the selected growth JSON file and is irreversible.
- New projects require explicit architecture approval before content generation. Existing projects are not automatically blocked.
- Existing V3.3 Google account and GSC features remain in Topical Growth.

## Limitations / next phase
- Website crawling, automated keyword discovery based on actual SERP evidence, site-wide GSC query-page matching, real competitor-gap comparisons, and live Surfer-style editor feedback are **not implemented** in this release. The generated plan is an AI hypothesis and must be validated before publishing.
- Multiple analyses are grouped by website, not merged into a canonical project record.
- No production OAuth flow, browser interaction or full build was verified in this environment.

## Deploy
Unzip at repository root and commit changes to the existing GitHub repo. Railway redeploys from that repo. Preserve the existing `DATA_DIR` and mounted volume. Never delete the volume to install a new version. Ensure `OPENAI_API_KEY`, `SERPER_API_KEY`, `ADMIN_API_KEY` and the existing Google environment variables are retained.
