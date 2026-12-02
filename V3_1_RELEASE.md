# SEO Content Engine V3.1 — Railway only

## Changes
- One-click **Research + Generate page** on any saved topical map page. Research is cached per page and reused for subsequent generation.
- **Keyword Opportunity Planner** ranks measured Search Console queries (impressions, CTR and position). Ranking score is a heuristic, not SEO difficulty or forecast.
- Assign an observed GSC keyword to the currently selected page; warns on exact-match overlap.
- Async task completion retains the selected page rather than jumping back to the first page.
- Content still requires human editorial review and approval.

## Deploy
Use the existing GitHub repository and Railway service. Preserve its data volume and environment variables. No new API keys required. Do not remove the old volume.

## First content workflow
1. Open Topical Growth, load the saved CustomSocks360 project.
2. Select a P1 commercial page.
3. Click Research + Generate page. The engine retrieves ranking pages and observed People Also Ask questions, then drafts the page.
4. Review the competitor diagnostics, edit the content and verify [VERIFY] placeholders.
5. Save the draft, enter human editorial notes, approve, and download Markdown.

## Limits
No verified live Google OAuth, Google Ads connection, actual AI citation frequency, or backlink authority measurements. Avoid assuming that a heuristic priority score predicts ranking success. The server currently has no authentication for non-Google content endpoints; do not expose sensitive project data publicly without adding access controls.
