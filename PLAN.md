# StudioPilot implementation plan

## Challenge and scope

Build the Idea Machine hiring challenge: turn a song, film, or music-video brief into editable YouTube titles, description, hashtags, thumbnail text, and a social caption. Keep the workspace focused; no accounts, database, publishing, or generated media.

## Architecture

Next.js App Router and strict TypeScript; React client workspace; Tailwind and CSS tokens; Lucide icons. Node route handlers validate Zod contracts and call the official Google Gen AI SDK. Browser history uses a versioned, validated localStorage envelope. Credentials remain server-side. Vercel deployment is prepared, not automatically enabled.

Folders: src/app (pages/routes), src/components (workspace), src/lib (schemas, AI, demo, storage, export), tests (unit/integration/e2e).

Models: ReleaseBrief contains content type, concept and optional creative metadata. ReleaseKit contains five titles with application-generated IDs, description, hashtags, three thumbnail texts and caption. SavedRelease stores brief, kit, selected title, source, stable ID and timestamps. History envelope has schemaVersion 1.

API: POST /api/generate accepts a brief; POST /api/regenerate accepts brief, current kit, section and refinement; GET /api/health reports configuration flags. Responses use success/data or success/error with safe messages. Demo content is explicitly loaded locally, never substituted for failed AI requests.

UI: dark editorial workspace, history sidebar, brief column with advanced fields, editable output with YouTube/Social/Preview navigation, save/copy/export actions and explicit demo labels.

## Milestones

- [x] Inspect repository, tools, identity and requirements.
- [x] Initialize framework, strict TypeScript, lint and test scripts.
- [x] Define shared schemas and API contracts.
- [x] Implement server-only Gemini generation and bounded repair.
- [x] Implement validated API routes, request limits and safe errors.
- [x] Build responsive brief and output workspace.
- [x] Add editing, section regeneration with undo, copying and exports.
- [x] Add validated history, rename, duplicate and delete.
- [x] Add three complete, clearly labeled demo kits.
- [x] Verify error handling, accessibility and responsive layouts.
- [x] Run unit, integration and browser tests; fix failures.
- [x] Review performance and code quality.
- [x] Document setup, configuration, tradeoffs and deployment; add CI.
- [x] Complete final acceptance audit; report external live-AI verification separately.

## Testing and acceptance

Unit tests cover input/output validation, normalization, export, filenames, history and demos. Mocked integration tests cover provider failures and route contracts. Playwright covers demo/edit/preview/export/history and mobile overflow. Run lint, typecheck, test, test:e2e and build. Inspect actual screenshots at 375, 768, 1024 and 1440 pixels. Never label live Gemini verified without a successful real request.

## Security and limitations

Bound input/output size, validate JSON, render plain text, allow only HTTP(S) links, keep API keys out of bundles and Git. Use bounded provider requests and an explicitly best-effort in-memory limiter; public deployment should add durable abuse controls. History remains in this browser and may be cleared. No external data synchronization.

## Git workflow

Use small feature branches named feat/<description> and descriptive commits with the existing user's Git identity. Push, open reviewable PRs, verify checks, and merge as requested. Do not add Codex coauthor trailers or fabricate dates. Existing remote: https://github.com/indrasuthar07/ReleaseDesk.git.

## Environment findings

Clean repository with only README.md. Node 24.15.0, npm 11.12.1. Git Credential Manager configured; GitHub CLI absent from PATH. No Gemini environment variable detected. Live verification requires server-side credentials.

## Verification log

Initial implementation: 26 unit/integration tests and 9 Playwright workflows pass. Lint, strict TypeScript and production build pass. Real screenshots captured at 375, 768, 1024 and 1440px. Browser testing found an overlapping history action menu; menus now close after actions and share an exclusive native details group. A sandbox-denied initial build poisoned the Turbopack cache; clearing the generated .next directory and rerunning with local connection permission resolved it without changing bundlers.

Final reliability audit: expanded to 14 passing browser tests. Protected against stale regeneration after switching and reopening a release, restored preferred-title selection on undo, prevented edits during whole-kit replacement, and rejected duplicate edited hashtags. CI exposed an ambiguous example/history selector, fixed by scoping to the history landmark. Keyboard testing caught a hidden skip link, now visually clipped while remaining focusable. PR #1 passed both GitHub checks before merging. GitHub reports author and committer account indrasuthar07 for implementation commits.

Outstanding external verification: configure a Gemini key and perform live generation plus section regeneration. No production deployment has been performed. README contains Vercel setup instructions and actual application screenshots.

Production smoke check: built server returned HTTP 200 for the workspace and healthy configuration flags; a real HTTP generation request without credentials returned the expected safe HTTP 503 NOT_CONFIGURED response. Documentation screenshots were captured from this production build. Final PR: https://github.com/indrasuthar07/ReleaseDesk/pull/2 (merge only after its checks pass).
