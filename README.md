# Carbon (Time Machine)

Carbon maps any public GitHub repository so a new contributor can see:
1. How files connect via parsed imports (`entry → module → leaf`)
2. Which files change together most often (co-change correlation, not proof)
3. How the repository grew over time via a chronological time slider
4. A plain-English contributor guide grounded strictly in fetched files

Repository: https://github.com/Ashwadhaaa/Carbon

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Environment variables (optional)

Copy `.env.example` to `.env`:
- `GITHUB_TOKEN` — raises GitHub REST API rate limit from 60 to 5,000 req/hr. If a configured token is invalid or expired, Carbon automatically falls back to unauthenticated public access.
- `LLM_API_KEY` — optional Gemini API key for the onboarding guide. Without it, Carbon builds a deterministic grounded summary strictly from fetched paths and edges.
- `LLM_MODEL` — optional model name (defaults to `gemini-2.0-flash`).
- `NEXT_PUBLIC_SELF_REPO` — repository URL used by the **Analyze this app** button (defaults to `https://github.com/Ashwadhaaa/Carbon`).

## Features

- **URL validation & access checks:** accepts public `github.com` URLs; rejects invalid or private repositories clearly.
- **Schematic transit map (`@xyflow/react`):** left-to-right directional layout for JS/TS and Python imports. Click any file node to highlight its upstream/downstream chain (`this → this → this → that`).
- **Co-change analysis:** computes `coupling = co-changes / min(changesA, changesB)` over sampled commits, shows top 15 pairs, and overlays dashed vermilion survey lines on the map.
- **Time slider:** scrub or play through commit history and watch files appear chronologically (clearly labelled when sampled).
- **Onboarding guide:** 5-part contributor guide citing real file paths only (says `"not determined"` when ungrounded).
- **Offline demo mode:** two cached sample repos (TypeScript Next.js app and Python CLI) that work with zero network calls.
- **`/how-it-was-built`:** reads `BUILD_LOG.md` and `git log` from disk with full build transparency disclosure.

## Scripts

```bash
npm run dev        # start local dev server
npm run typecheck  # TypeScript strict check
npm run test       # run Node unit tests
npm run build      # production build
npm run start      # serve production build
```

## Build Transparency

All steps, honest AI vs. human attribution, problems hit, and verification outputs are recorded in [BUILD_LOG.md](./BUILD_LOG.md) and surfaced in-app at `/how-it-was-built`.
