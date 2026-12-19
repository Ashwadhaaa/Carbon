# Build Log — Time Machine

Every step is logged honestly under the Build Transparency Protocol.

---

## Step 0 — Design Brief

- **Timestamp:** 2026-12-19T11:27:49+05:30
- **What was built:** `DESIGN_BRIEF.md` (6-line visual and editorial direction: archival drafting-table cartography, Newsreader + IBM Plex Sans, 5-color warm paper/carbon ink/graphite/vellum/vermilion palette, transit-map dependency graph signature element).
- **AI vs. Human:**
  - AI (Antigravity / Gemini Helium) drafted the 6-line `DESIGN_BRIEF.md`.
  - Human supplied the mandatory Design Direction constraints and explicitly approved `DESIGN_BRIEF.md`.
- **Problems hit:** None.

---

## Step 1 — Project setup and GitHub fetch layer

- **Timestamp:** 2026-12-19T11:32:45+05:30
- **What was built:**
  - Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 project scaffold in `time-machine/` (kept separate from existing Python school files in parent folder).
  - `.env.example` (for optional `GITHUB_TOKEN`, `LLM_API_KEY`, `LLM_MODEL`, `NEXT_PUBLIC_SELF_REPO`) and `.gitignore` (excludes `.env*` except `.env.example`).
  - `src/lib/github-url.ts`: validates and normalizes public GitHub repo URLs (`https://`, bare `github.com/owner/repo`, trailing `.git`, `/tree/branch`), rejecting non-GitHub or malformed URLs.
  - `src/lib/github.ts`: GitHub REST API layer with optional `GITHUB_TOKEN`, typed `GitHubApiError` codes (`invalid_url`, `private_or_not_found`, `rate_limited`, `unauthorized`, `network_error`, `api_error`), rate-limit header parsing, `fetchRepoSummary`, `fetchRepoTree`, `fetchRepoCommits` (up to 300), and `fetchFileContent`.
  - `src/app/api/repo/route.ts`: `GET /api/repo?url=...` endpoint returning repo metadata + rate-limit info or structured error responses.
  - UI shell matching `DESIGN_BRIEF.md`: `src/app/globals.css`, `src/app/layout.tsx` (Newsreader, IBM Plex Sans, IBM Plex Mono via `next/font/google`), `src/app/icon.svg`, `src/app/not-found.tsx`, and `src/app/page.tsx` (asymmetric drafting-sheet intake form, map key legend, loading/empty/error/rate-limit/success states).
- **AI vs. Human:**
  - AI (Antigravity / Gemini Helium) generated all scaffold, backend, and UI files.
  - Human defined requirements, Build Transparency Protocol, Design Direction, and approved `DESIGN_BRIEF.md`.
  - No manual human code edits recorded yet.
- **Problems hit & how fixed:**
  1. Initial Step 1 placeholder UI was written in dark mode before the Design Direction message arrived; replaced completely with the approved warm paper-and-ink archival layout once `DESIGN_BRIEF.md` was approved.
  2. `npm install` and `next build` (Google font fetching) failed inside the offline sandbox with `E403` / font fetch errors; re-ran those two commands outside the sandbox and both succeeded.
  3. Smoke testing via PowerShell `Invoke-WebRequest` failed on console buffer permissions and `curl.exe` hit the sandbox proxy; switched to `curl.exe --noproxy "*"` and verified all routes directly.
  4. `git` was not initially installed on this machine. The human installed `Git 2.56.1.2` via `winget`, linked `origin` to `https://github.com/Ashwadhaaa/Carbon.git`, and Step 1 was committed using `C:\Program Files\Git\cmd\git.exe`.
- **Git commit:**
  - `feat: scaffold Next.js app, design brief, instructions, and GitHub fetch layer`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`
  - Remote: `https://github.com/Ashwadhaaa/Carbon.git` (branch `main`)
  - Also added `INSTRUCTIONS.md` (copy of owner's main instructions) and set `NEXT_PUBLIC_SELF_REPO` in `.env.example`.
- **Verification run:**
  - `npm run typecheck` → exit code 0, zero errors.
  - `npm run build` → exit code 0 (`/` 3.17 kB, `/_not-found` 127 B, `/api/repo` dynamic, `/icon.svg` 0 B).
  - Live route smoke test against `node next start -p 3011`:
    - `GET /` → `200`
    - `GET /icon.svg` → `200`
    - `GET /does-not-exist` → `404`
    - `GET /api/repo?url=https://gitlab.com/a/b` → `400` `{"error":"Only github.com repository URLs are supported.","code":"invalid_url"}`
    - `GET /api/repo?url=` → `400` `{"error":"Please enter a GitHub repository URL.","code":"invalid_url"}`

---

## Step 2 — File tree view (+ rejected GITHUB_TOKEN auto-fallback fix)

- **Timestamp:** 2026-12-19T11:57:50+05:30
- **What was built:**
  - `src/lib/github.ts` & `src/app/api/repo/route.ts`: fixed the HTTP 401 failure when an invalid/expired/placeholder `GITHUB_TOKEN` is set in the environment. Requests now automatically retry once without the `Authorization` header for public repos and return `tokenRejected: true` so the UI displays a quiet, honest notice.
  - `src/lib/file-tree.ts`: pure `buildFileTree` helper converting GitHub's flat recursive tree into a sorted nested hierarchy (folders first, alphabetical), computing totals, top extensions, and JS/TS + Python parser eligibility.
  - `src/app/api/tree/route.ts`: `GET /api/tree?url=...` returning repo summary, branch, nested tree, stats, `truncated`, `rateLimit`, and `tokenRejected`.
  - `src/components/FileTree.tsx`: archival drafting-table file tree with collapsible folders, path filter input (auto-expands matches), Expand/Collapse all controls, file-size and parser-eligibility indicators, selected-file side strip with GitHub link, and explicit tree-only messaging for non-JS/TS/Python languages.
  - `src/app/page.tsx`: wired to `/api/tree`, displays the `tokenRejected` notice when applicable, updates branding/header to Carbon (`Survey 02 / 10`), and renders the full-width `FileTree` plate below the repo summary.
- **AI vs. Human:**
  - AI (Antigravity / Gemini Helium) generated the fallback fix, tree builder, API route, and `FileTree` component.
  - Human reported the live `GITHUB_TOKEN` rejection error, pushed Step 1 (`main`) to `https://github.com/Ashwadhaaa/Carbon`, and told the agent to fix and continue to Step 2.
  - No manual human code edits recorded yet.
- **Problems hit & how fixed:**
  1. User hit `GitHub rejected the configured GITHUB_TOKEN` when running locally with a stale/invalid token; added automatic unauthenticated fallback with `tokenRejected` transparency flag.
  2. Verified the fallback end-to-end by starting the production server with `GITHUB_TOKEN=ghp_invalid_test_token_0000000000` and fetching `https://github.com/Ashwadhaaa/Carbon` → returned `200 OK` with real repo data and tree.
- **Git commit:**
  - `feat: add file tree view and auto-fallback on rejected GITHUB_TOKEN`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`
- **Verification run:**
  - `npm run typecheck` → exit code 0, zero errors.
  - `npm run build` → exit code 0 (`/` 5.38 kB, `/api/repo` dynamic, `/api/tree` dynamic).
  - Live smoke test against `node next start -p 3012` with invalid `GITHUB_TOKEN`:
    - `GET /` → `200`
    - `GET /api/tree?url=https://gitlab.com/a/b` → `400` (`invalid_url`)
    - `GET /api/tree?url=https://github.com/Ashwadhaaa/Carbon` → `200 OK` (`fullName: "Ashwadhaaa/Carbon"`, `language: "TypeScript"`).

---

## Steps 3–10 — Complete Carbon application (batched per explicit user request)

- **Timestamp:** 2026-12-19T12:08:50+05:30
- **Note:** The user explicitly asked to continue through all remaining steps (3–10) and verify end-to-end against localhost and GitHub.
- **What was built:**
  - **Step 3 — Import graph parser:** `src/lib/import-parser.ts` (JS/TS + Python regex parser, `@/` alias and relative resolution, `selectParseableFiles` rate-limit cap, `traceFlowChain` transitive upstream/downstream helper) and `src/app/api/graph/route.ts`.
  - **Step 4 — React Flow transit map UI:** installed `@xyflow/react`; built `src/components/DependencyMap.tsx` with left-to-right topological layout, directional carbon-ink import arrows, dashed vermilion co-change edges annotated with coupling ratio, click-to-highlight flow chains (`this -> this -> this -> that`), and `Both` / `Imports` / `Co-change` filters.
  - **Step 5 — Co-change analysis:** `src/lib/co-change.ts` (`coupling = coChanges / min(changesA, changesB)`, excludes bulk commits >40 files, top 15 pairs, correlation disclaimer) and `src/components/CoChangePanel.tsx`.
  - **Step 6 — Time slider:** `src/lib/history.ts` (`sampleEvenly`, chronological `buildHistoryTimeline`), `src/app/api/history/route.ts`, and `src/components/TimeSlider.tsx` (Play/Pause, Prev/Next, scrubber, commit chain strip, added/modified/visible counts, sampled badge).
  - **Step 7 — Onboarding guide with citations:** `src/lib/onboarding.ts`, `src/app/api/guide/route.ts` (Gemini generateContent API when `LLM_API_KEY` is configured; deterministic grounded fallback otherwise; citations filtered strictly against fetched file paths), and `src/components/OnboardingGuide.tsx`.
  - **Step 8 — Demo mode and caching:** `src/lib/demo-repos.ts` (2 offline cached repos: `demo-atlas/field-notes` TS/Next.js and `demo-atlas/pocket-ledger` Python CLI) plus in-memory session cache per normalized repo URL in `src/app/page.tsx`.
  - **Step 9 — `/how-it-was-built` and self-analysis:** `src/app/how-it-was-built/page.tsx` (reads `BUILD_LOG.md` and `git log` from disk, self-reported AI disclosure, key prompts, known limitations) and **Analyze this app** button wired to `NEXT_PUBLIC_SELF_REPO` (defaults to `https://github.com/Ashwadhaaa/Carbon`).
  - **Step 10 — Polish, README, tests:** `README.md` and `tests/core.test.ts` (6 Node unit tests covering URL validation, file tree, import parser & flow chains, co-change coupling, time slider sampling/timeline, and grounded guide citations).
- **AI vs. Human:**
  - AI (Antigravity / Gemini Helium) generated all code, tests, and documentation for Steps 3–10.
  - Human directed the chain-based mental model (`this -> this -> this -> that`), pushed Step 1, requested completing Steps 3–10, and requested live verification against localhost and GitHub.
  - No manual human code edits recorded.
- **Problems hit & how fixed:**
  1. Node's `--experimental-strip-types` test runner failed on Next.js `@/` alias imports and `tsc` flagged `.ts` import extensions; enabled `allowImportingTsExtensions: true` in `tsconfig.json`, added `"type": "module"` in `package.json`, and switched pure `src/lib/*.ts` cross-imports to relative `.ts` paths. Both `npm run typecheck`, `npm test`, and `npm run build` then passed cleanly.
  2. `next build` required network access for Google Fonts (`Newsreader`, `IBM Plex Sans`, `IBM Plex Mono`); ran outside the sandbox and passed cleanly.
- **Git commit:**
  - `feat: complete import graph, transit map, co-change, time slider, guide, demos, transparency page, and tests`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`
- **Verification run:**
  - `npm run typecheck` → exit code 0, zero errors.
  - `npm test` → 6/6 tests passed in 325 ms.
  - `npm run build` → exit code 0 (all 9 routes compiled cleanly).
  - Live end-to-end check against `node next start -p 3015` + GitHub `Ashwadhaaa/Carbon`:
    - `GET /` → `HTTP 200`
    - `GET /how-it-was-built` → `HTTP 200` (`hasLog=true`)
    - `GET /icon.svg` → `HTTP 200`
    - `GET /missing` → `HTTP 404`
    - `GET /api/tree (Carbon)` → `HTTP 200` (`files=18`, `branch=main`)
    - `GET /api/graph (Carbon)` → `HTTP 200` (`nodes=9`, `edges=4`)
    - `GET /api/history (Carbon)` → `HTTP 200` (`commits=1`, `pairs=15`, `snapshots=1`)
    - `POST /api/guide` → `HTTP 200` (`mode=local-grounded`, `sections=5`)

---

## Palette Refresh — Bold Blueprint & Signal Vermilion

- **Timestamp:** 2026-12-19T12:30:00+05:30
- **What was built:** Refreshed the 5-color palette across `DESIGN_BRIEF.md`, `src/app/globals.css`, `src/app/icon.svg`, `src/app/page.tsx`, `src/components/DependencyMap.tsx`, and `src/components/TimeSlider.tsx`:
  - `#FFFCF5` — crisp ivory canvas (replaces `#F4EFE6`)
  - `#0F1F6B` — deep ultramarine blueprint ink (replaces `#1C1917`)
  - `#3E4E7A` — slate-blue secondary text (replaces `#6B6257`)
  - `#E6EDFF` — ice-cobalt active wash (replaces `#E7DFD1`)
  - `#FF3B1F` — signal vermilion-orange accent (replaces `#B5382A`)
  - Also gave the header `TM—10` badge and primary `Map repo` button solid vermilion fills for stronger visual hierarchy.
- **AI vs. Human:**
  - Human requested more eye-catching colors and moved the project folder to `C:\Users\Ashwadh\Downloads\time-machine`.
  - AI (Antigravity / Gemini Helium) chose and applied the updated 5-color Swiss blueprint palette.
- **Git commit:**
  - `feat: refresh palette to crisp ivory, blueprint ultramarine, and signal vermilion`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`

---

## Performance Pass — Parallel Fetching & Caching

- **Timestamp:** 2026-12-19T12:37:00+05:30
- **What was built:**
  - `src/lib/github.ts`: added 5-minute in-memory TTL cache (up to 300 entries) plus in-flight request deduplication so `/api/tree`, `/api/graph`, and `/api/history` share GitHub API responses instead of making duplicate requests.
  - `src/app/api/graph/route.ts`: raised file-fetch concurrency from 6 to 10.
  - `src/app/api/history/route.ts`: added 10-minute commit-detail cache (up to 400 entries) and raised batch size from 5 to 10.
  - `src/app/page.tsx`: runs `/api/graph` and `/api/history` in parallel via `Promise.all` right after `/api/tree` resolves, updating each section as soon as it arrives, and persists results in `sessionStorage` so tab refreshes are instant.
- **AI vs. Human:**
  - Human requested making the app significantly faster.
  - AI (Antigravity / Gemini Helium) implemented the server/client caching, deduplication, and parallel fetching changes.
- **Git commit:**
  - `perf: add server TTL cache, request dedup, parallel graph/history fetches, and sessionStorage cache`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`

---

## Origin Commit Callout — Time Slider

- **Timestamp:** 2026-12-19T12:38:40+05:30
- **What was built:** Added a `Day one` origin banner (`"This is where the billion-dollar idea started."`) when viewing the earliest commit in `src/components/TimeSlider.tsx`, plus `· origin` / `· latest` SHA labels.
- **AI vs. Human:**
  - Human requested a memorable "starting of your billion dollar idea" line in the history preview.
  - AI (Antigravity / Gemini Helium) added the conditional callout on commit index `0`.
- **Git commit:**
  - `feat: add Day one origin callout in TimeSlider preview`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`

---

## Editorial Storytelling Captions Across All Sections

- **Timestamp:** 2026-12-19T12:40:30+05:30
- **What was built:** Extended the human storytelling callout voice across the entire app:
  - `src/components/TimeSlider.tsx`: dynamic chapter captions for every point in history (`Day one`, `Early days`, `Big leap`, `Plot twist`, `Momentum`, `Dialed in`, `Present day`).
  - `src/components/DependencyMap.tsx`: clearer `this → that` wiring caption.
  - `src/components/CoChangePanel.tsx`: `Frequent flyers` callout spotlighting the top real co-change pair.
  - `src/components/OnboardingGuide.tsx`: `Skip the guessing` editorial framing before guide generation.
  - `src/components/FileTree.tsx`: concise *"Every file on the table"* caption.
- **AI vs. Human:**
  - Human requested expanding the storytelling caption style across the whole time slider and all other sections.
  - AI (Antigravity / Gemini Helium) wrote and applied the conditional captions.
- **Git commit:**
  - `feat: add dynamic chapter captions and editorial callouts across all sections`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`

---

## Animated Story Bubbles

- **Timestamp:** 2026-12-19T12:43:30+05:30
- **What was built:**
  - `src/components/StoryBubble.tsx`: reusable blueprint speech/callout bubble with vermilion marker dot, pill badge, crisp speech tail, and pop-in entrance animation (`@keyframes bubble-pop` in `src/app/globals.css`, respecting `prefers-reduced-motion`).
  - Wired into `TimeSlider.tsx` (re-animates on every commit scrubbed), `CoChangePanel.tsx` (`Frequent flyers`), and `OnboardingGuide.tsx` (`Skip the guessing`).
- **AI vs. Human:**
  - Human requested displaying the storytelling texts in animated bubbles.
  - AI (Antigravity / Gemini Helium) built `StoryBubble.tsx` and updated the CSS keyframes and panels.
- **Git commit:**
  - `feat: render storytelling callouts inside animated StoryBubble speech bubbles`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`

---

## Time Slider Playback Pace

- **Timestamp:** 2026-12-19T12:46:50+05:30
- **What was built:** Increased `TimeSlider` autoplay interval in `src/components/TimeSlider.tsx` from `900` ms to `3500` ms (3.5 seconds per commit) so chapter bubbles and commit messages are comfortable to read.
- **AI vs. Human:**
  - Human requested a 3.5-second playback interval.
  - AI (Antigravity / Gemini Helium) updated the interval.
- **Git commit:**
  - `fix: increase TimeSlider autoplay interval to 3.5 seconds`
  - Trailer: `AI-Assisted: yes (Antigravity / Gemini Helium)`
