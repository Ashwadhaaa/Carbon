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
