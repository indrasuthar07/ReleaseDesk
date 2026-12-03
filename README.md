# StudioPilot

**From concept to release.**

StudioPilot turns a song, short film or music-video concept into an editable promotional kit: five YouTube title options, a description, hashtags, thumbnail text and a social caption. It addresses **Option 2 — Idea Machine** in TheMoonDevs / Zone Studios' Software Developer Intern challenge.

The point is to save a studio the repetitive work between finishing a release and writing the words that introduce it. This is a workspace for preparing content; it does not upload or publish anything.

![StudioPilot workspace](docs/screenshots/workspace.png)

[View the mobile preview](docs/screenshots/mobile-preview.png).

## Try it locally

Use Node.js 24 and npm.

```powershell
git clone https://github.com/indrasuthar07/ReleaseDesk.git
cd ReleaseDesk
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open [localhost:3000](http://localhost:3000). On macOS or Linux, use `cp .env.example .env.local` instead of `Copy-Item`.

No API key is needed to explore the three examples: **Dooriyan**, **The Last Light**, and **Neon Nights**. Choose one from the empty workspace, edit its content, select a title, inspect the preview, and save or export the kit. Use **New release** to return to the example picker.

Examples are prewritten and always labeled as demo content. They support editing, copying, preview, exports and history. Demo regeneration explains that live AI is required; it never pretends to generate new text.

## Live generation

Create a key in [Google AI Studio](https://aistudio.google.com/apikey), following Google's [API key guide](https://ai.google.dev/gemini-api/docs/api-key). Put it in `.env.local`:

```dotenv
GEMINI_API_KEY=your-server-side-key
GEMINI_MODEL=gemini-4-hydrogen
DEMO_MODE_ENABLED=true
```

Restart the development server after changing environment variables. Both the key and model must be configured for live generation. The model is configurable: choose a currently available model with structured-output support from the [official model catalog](https://ai.google.dev/gemini-api/docs/models). The checked documentation lists `gemini-4-hydrogen`; availability and quotas can differ by account.

Keys stay on the server. Do not add a `NEXT_PUBLIC_` prefix or commit `.env.local`. Set `DEMO_MODE_ENABLED=false` to hide the example picker. Existing browser history is unaffected.

Enter a concept of at least ten characters and choose a content type. Other fields have defaults or are optional. Advanced fields let you supply actual credits and HTTP(S) links. The model is instructed to use only supplied facts and to avoid invented collaborators, dates, awards or links. Review the result before publishing.

## Working with a kit

- Edit titles, description, hashtags, thumbnail text and social caption directly. Counters show title and description lengths.
- Select a preferred title; the YouTube metadata preview reflects current edits without invented views or publication dates.
- Regenerate a section of a live kit with an optional refinement. Other sections stay editable and unchanged. Undo restores the replaced section and its previous title selection.
- Copy one title, a hashtag, a section or the complete kit. Downloads include the current content as plain text or versioned JSON.
- Save to browser history, reopen, rename, duplicate or delete. Repeated saves update the same record. A working draft is also retained where browser storage is available.

History is stored **only in this browser**, with up to 50 saved releases. Export important work before clearing browser data or changing devices. JSON export is for keeping or sharing a copy; importing kits is outside this MVP.

## Architecture

Next.js App Router provides the page and Node.js route handlers. React owns the interactive workspace. TypeScript is strict; Zod is the source of truth for inputs, model output, saved releases and regeneration requests. Tailwind CSS is available alongside a small set of CSS design tokens. Lucide supplies interface icons.

```text
src/app/                 Page, layout, styles and API routes
src/components/          Workspace, brief form and section editor
src/lib/ai/              Server-only client, prompts, generation and safe errors
src/lib/schemas.ts       Shared contracts and bounded normalization
src/lib/demo.ts          Three complete, validated sample kits
src/lib/storage.ts       Versioned history validation and persistence
src/lib/export.ts        Text formatting, filenames and downloads
tests/                   Unit, mocked integration and Playwright tests
```

The official `@google/genai` SDK requests native JSON-schema output. The server validates every response, trims fields, normalizes hashtag prefixes and removes duplicate tags. A request makes at most two provider calls: the initial call plus either one transient retry or one invalid-output repair. Authentication, quota and timeout failures are not retried. IDs and timestamps are generated in application code.

Section regeneration asks the provider for a complete validated kit for context, then returns only the requested section. This is simpler to validate consistently, but uses more output tokens than a specialized per-section schema would.

### API contracts

| Endpoint               | Input                                 | Output                                    |
| ---------------------- | ------------------------------------- | ----------------------------------------- |
| `POST /api/generate`   | `ReleaseBrief`                        | `ReleaseKit`                              |
| `POST /api/regenerate` | `{ brief, kit, section, refinement }` | `{ section, value }`                      |
| `GET /api/health`      | None                                  | `{ status, liveConfigured, demoEnabled }` |

Responses use `{ success: true, data }` or `{ success: false, error: { code, message } }`. Errors use appropriate HTTP statuses and never return provider internals or credentials. Health checks do not call Gemini.

## Verification

```powershell
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
```

`npm run format` formats source; `npm run format:check` checks formatting. Normal tests use a mocked provider and require no credentials. Playwright runs Chromium against a local server and produces an HTML report and screenshots under ignored test-artifact directories.

Unit and integration tests cover validation, hashtag normalization, title limits, filenames, exports, history, demo data, prompts, successful requests, malformed JSON, request size limits, missing configuration, invalid responses, transient errors, quotas, timeouts and section regeneration. Browser tests exercise editing, copying, preview, export, persistence, history management, errors and layouts at 375, 768, 1024 and 1440 pixels.

GitHub Actions installs from the lockfile and runs lint, type checking, unit/integration tests, a production build and browser tests. It does not deploy the app.

**Live Gemini verification is still outstanding:** the implementation has been tested through mocked provider calls, but this development environment has no Gemini API key. Configure your key, generate a real kit and regenerate one section before submitting a live-AI demo.

## Deploy to Vercel

1. Import `indrasuthar07/ReleaseDesk` in Vercel and select the Next.js preset with the repository root as the project root.
2. Use Node.js 24, install command `npm ci`, and build command `npm run build`.
3. Add `GEMINI_API_KEY`, `GEMINI_MODEL` and `DEMO_MODE_ENABLED` to the deployment environment. They are server-only variables.
4. Deploy, then check `/api/health`. Open an example to verify the basic workspace; make a real generation request to verify credentials and quota.
5. Before sharing a public URL broadly, configure durable rate limiting or gateway protection for the generation endpoints.

No deployment URL is claimed here. For a local production preview, run `npm run build`, then `npm start`.

## Tradeoffs and limitations

- localStorage keeps the MVP small and avoids account/database setup. History is not synchronized, browser storage can be blocked or cleared, and simultaneous edits in multiple tabs are not coordinated.
- The in-memory limiter permits eight requests per minute per forwarded address within a single process. It resets on restart and is not durable protection across serverless instances. Its forwarded-header trust depends on deployment infrastructure.
- Requests are limited to 40 KB; provider calls have 25-second timeouts, at most two calls, and an output-token cap. The route duration budget is 60 seconds.
- AI output is schema-validated, not independently fact-checked. Studio staff must review language, credits and promotional claims.
- User and model text is rendered as text, never raw HTML. Supplied links are validated but are not automatically fetched or opened.
- The dark workspace uses native form controls, visible keyboard focus, labeled actions, reduced-motion support and responsive layouts. Browser tests are Chromium-based; a full assistive-technology and cross-browser audit has not been performed.

The project deliberately excludes accounts, billing, media generation, cloud storage, analytics and social publishing. The useful unit of work is one release kit.
