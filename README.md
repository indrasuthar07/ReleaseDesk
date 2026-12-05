# ReleaseDesk

Prepare the copy for your next song, short film or music video. ReleaseDesk takes a creative brief and uses Gemini to draft YouTube titles, a description, hashtags, thumbnail text and a social caption.

Built for the **Idea Machine** challenge from TheMoonDevs and Zone Studios.

[Open ReleaseDesk](https://releasedesk-theta.vercel.app). The hosted workspace currently runs in demo mode; live generation requires a Gemini API key.

![ReleaseDesk workspace](docs/screenshots/workspace.png)

## Features

- Five title options with a preferred-title selection and YouTube metadata preview.
- Editable descriptions, hashtags, thumbnail text and social captions.
- Section regeneration with optional direction and undo.
- Copy individual sections or download the complete kit as text or JSON.
- Browser history with save, rename, duplicate and delete actions.
- Three editable examples that work without an API key.

## Run locally

Requires Node.js 24 and npm.

```sh
git clone https://github.com/indrasuthar07/ReleaseDesk.git
cd ReleaseDesk
npm ci
```

Copy `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local`.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Dooriyan**, **The Last Light** or **Neon Nights** to try editing, previews, exports and history. These examples are prewritten and labeled as demos.

## Configure Gemini

Create an API key in [Google AI Studio](https://aistudio.google.com/apikey), then set these values in `.env.local`:

```dotenv
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-4-hydrogen
DEMO_MODE_ENABLED=true
```

Restart the server after changing the file. The key stays on the server; `.env.local` is excluded from Git. Use a model available to your account that supports structured output. Set `DEMO_MODE_ENABLED=false` to hide the example picker.

To generate a kit, choose a content type and describe your concept. Language and tone have defaults; creator names, credits and release links are optional. Each generated section can be edited or regenerated independently.

## Development

The app uses Next.js App Router, React, TypeScript, Tailwind CSS and Zod. Node.js route handlers call the official Google Gen AI SDK and validate its JSON output before returning it to the browser.

| Location             | Purpose                                    |
| -------------------- | ------------------------------------------ |
| `src/app`            | Pages, styles and API routes               |
| `src/components`     | Brief form, workspace and content editor   |
| `src/lib/ai`         | Gemini client, prompts and error handling  |
| `src/lib/schemas.ts` | Input, output and saved-release validation |
| `src/lib/storage.ts` | Browser history                            |
| `src/lib/demo.ts`    | Example releases                           |
| `src/lib/export.ts`  | Text and JSON exports                      |
| `tests`              | Unit, integration and browser tests        |

The API exposes `POST /api/generate`, `POST /api/regenerate` and `GET /api/health`. Generation requests are size-limited and use bounded retries. Section regeneration returns only the requested section, preserving edits elsewhere in the kit.

```sh
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
```

Tests use a mocked AI provider and need no API key. Playwright covers the main editing and history workflows, error handling, keyboard navigation and responsive layouts. GitHub Actions runs these checks on pushes and pull requests.

Use `npm run format` to format the source and `npm run format:check` to check formatting.

## Deployment

Import this repository into Vercel using the Next.js preset. Select Node.js 24, use `npm ci` to install dependencies and `npm run build` to build. Add the environment variables above in the project settings.

After deploying, check `/api/health`, generate a live kit and regenerate a section. For a local production preview, run `npm run build` followed by `npm start`.

## Limitations

- History is stored in the current browser, with a limit of 50 releases. It does not sync across devices. Export important work before clearing browser data.
- Generated copy needs review, especially names, credits and factual claims.
- The rate limiter is per process and resets on restart. Public deployments should add durable abuse protection.
- Demo kits support editing and export; AI regeneration requires a configured Gemini key.
- Live Gemini generation has not yet been verified with a real API key.

[Mobile preview](docs/screenshots/mobile-preview.png)
