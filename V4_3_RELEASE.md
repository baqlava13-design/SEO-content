# V4.3 — Integrated workflow foundation (staging only)

Based on V4.2 Optimization Studio. Adds project/page selector, new-versus-existing content entry points, SERP research action using the existing backend, competitor word count summary where source data exists, saved architecture internal-link suggestions, and direct handoff to existing full AI writing / evidence-based optimization workflow. No automatic overwrites.

## Important limitations
- This is a staged integration, not yet a unified one-click writer. The AI generation flow still runs in the existing Growth workspace with its validation gates.
- Competitor rows only appear if stored benchmark includes page-level counts. No inferred counts.
- Internal links are suggestions from saved architecture; insertion is not automated.
- GSC refresh remains in existing project workflow.
- Full frontend build was NOT verified because npm dependencies were unavailable offline.
- Node test suite: 10 pass, 1 fails because a core test cannot load a missing dependency.
- Deploy only to Railway staging; back up project data first.
