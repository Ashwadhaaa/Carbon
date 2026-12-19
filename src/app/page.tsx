"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { RateLimitInfo, RepoSummary } from "@/lib/github";
import type { FileTreeNode, FileTreeStats } from "@/lib/file-tree";
import type { ImportGraphResult } from "@/lib/import-parser";
import type { CoChangeAnalysis } from "@/lib/co-change";
import type { HistoryTimeline } from "@/lib/history";
import type { OnboardingGuideData } from "@/lib/onboarding";
import { DEMO_REPOS, type DemoSnapshot } from "@/lib/demo-repos";
import FileTree from "@/components/FileTree";
import DependencyMap from "@/components/DependencyMap";
import CoChangePanel from "@/components/CoChangePanel";
import TimeSlider from "@/components/TimeSlider";
import OnboardingGuide from "@/components/OnboardingGuide";

const SELF_REPO_URL =
  process.env.NEXT_PUBLIC_SELF_REPO || "https://github.com/Ashwadhaaa/Carbon";

interface CachedAnalysis {
  repo: RepoSummary;
  branch: string;
  tree: FileTreeNode[];
  stats: FileTreeStats;
  truncated: boolean;
  graph: ImportGraphResult | null;
  coChange: CoChangeAnalysis | null;
  timeline: HistoryTimeline | null;
  partialDueToRateLimit: boolean;
}

const memoryCache = new Map<string, CachedAnalysis>();
const SESSION_CACHE_PREFIX = "carbon-cache-v1:";

function readCachedAnalysis(key: string): CachedAnalysis | null {
  const inMem = memoryCache.get(key);
  if (inMem) return inMem;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAnalysis;
    memoryCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedAnalysis(key: string, value: CachedAnalysis): void {
  memoryCache.set(key, value);
  try {
    window.sessionStorage.setItem(
      SESSION_CACHE_PREFIX + key,
      JSON.stringify(value),
    );
  } catch {
    // Ignore sessionStorage quota or private-mode errors.
  }
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatSize(kb: number): string {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${kb.toLocaleString()} KB`;
}

function flattenBlobPaths(nodes: FileTreeNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.type === "file") {
      out.push(n.path);
    } else {
      flattenBlobPaths(n.children, out);
    }
  }
  return out;
}

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [activeModeLabel, setActiveModeLabel] = useState<string | null>(null);
  const [loadingStage, setLoadingStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [tokenRejected, setTokenRejected] = useState(false);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  const [repo, setRepo] = useState<RepoSummary | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [tree, setTree] = useState<FileTreeNode[] | null>(null);
  const [stats, setStats] = useState<FileTreeStats | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [graph, setGraph] = useState<ImportGraphResult | null>(null);
  const [coChange, setCoChange] = useState<CoChangeAnalysis | null>(null);
  const [timeline, setTimeline] = useState<HistoryTimeline | null>(null);
  const [partialHistory, setPartialHistory] = useState(false);
  const [sliderIndex, setSliderIndex] = useState(0);

  const [guide, setGuide] = useState<OnboardingGuideData | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);

  const activeFilesSet = useMemo(() => {
    if (!timeline || timeline.snapshots.length === 0) return null;
    const snap = timeline.snapshots[sliderIndex];
    if (!snap) return null;
    // Show full map once scrubbed to the latest snapshot so nothing looks hidden by default.
    if (sliderIndex >= timeline.snapshots.length - 1) return null;
    return new Set(snap.cumulativeFiles);
  }, [timeline, sliderIndex]);

  function loadDemo(demo: DemoSnapshot) {
    setError(null);
    setErrorCode(null);
    setLoadingStage(null);
    setTokenRejected(false);
    setRateLimit(null);
    setActiveModeLabel(demo.label);
    setUrl(demo.repo.htmlUrl);
    setRepo(demo.repo);
    setBranch(demo.branch);
    setTree(demo.tree);
    setStats(demo.stats);
    setTruncated(false);
    setGraph(demo.graph);
    setCoChange(demo.coChange);
    setTimeline(demo.timeline);
    setPartialHistory(false);
    setSliderIndex(Math.max(0, demo.timeline.snapshots.length - 1));
    setGuide(demo.guide);
  }

  async function runLiveAnalysis(targetUrl: string) {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setError("Paste a public GitHub URL first, for example github.com/owner/repo.");
      setErrorCode("invalid_url");
      return;
    }

    setError(null);
    setErrorCode(null);
    setGuide(null);
    setActiveModeLabel(null);
    setTokenRejected(false);

    const cacheKey = trimmed.toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "");
    const cached = readCachedAnalysis(cacheKey);
    if (cached) {
      setRepo(cached.repo);
      setBranch(cached.branch);
      setTree(cached.tree);
      setStats(cached.stats);
      setTruncated(cached.truncated);
      setGraph(cached.graph);
      setCoChange(cached.coChange);
      setTimeline(cached.timeline);
      setPartialHistory(cached.partialDueToRateLimit);
      setSliderIndex(Math.max(0, (cached.timeline?.snapshots.length ?? 1) - 1));
      setActiveModeLabel("Loaded from session cache");
      return;
    }

    setRepo(null);
    setBranch(null);
    setTree(null);
    setStats(null);
    setTruncated(false);
    setGraph(null);
    setCoChange(null);
    setTimeline(null);
    setPartialHistory(false);
    setSliderIndex(0);

    try {
      // 1. Tree + repo summary
      setLoadingStage("Fetching repository metadata and file tree…");
      const treeRes = await fetch(`/api/tree?url=${encodeURIComponent(trimmed)}`);
      const treeData = (await treeRes.json()) as {
        repo?: RepoSummary;
        branch?: string;
        tree?: FileTreeNode[];
        stats?: FileTreeStats;
        truncated?: boolean;
        rateLimit?: RateLimitInfo;
        tokenRejected?: boolean;
        error?: string;
        code?: string;
      };

      if (treeData.rateLimit) setRateLimit(treeData.rateLimit);
      if (treeData.tokenRejected) setTokenRejected(true);

      if (!treeRes.ok || !treeData.repo || !treeData.tree || !treeData.stats) {
        setError(treeData.error ?? "GitHub did not return tree data for that address.");
        setErrorCode(treeData.code ?? "api_error");
        return;
      }

      const resolvedBranch = treeData.branch ?? treeData.repo.defaultBranch;
      setRepo(treeData.repo);
      setBranch(resolvedBranch);
      setTree(treeData.tree);
      setStats(treeData.stats);
      setTruncated(Boolean(treeData.truncated));

      // 2 & 3. Run import graph + commit history IN PARALLEL for ~2x faster loading.
      let loadedGraph: ImportGraphResult | null = null;
      let loadedCoChange: CoChangeAnalysis | null = null;
      let loadedTimeline: HistoryTimeline | null = null;
      let loadedPartial = false;

      setLoadingStage("Mapping imports and commit history in parallel…");

      const graphPromise =
        treeData.stats.supportedGraphCount > 0
          ? fetch(
              `/api/graph?url=${encodeURIComponent(trimmed)}&branch=${encodeURIComponent(resolvedBranch)}&maxFiles=24`,
            )
              .then(async (res) => {
                const data = (await res.json()) as {
                  graph?: ImportGraphResult;
                  rateLimit?: RateLimitInfo;
                  tokenRejected?: boolean;
                };
                if (data.rateLimit) setRateLimit(data.rateLimit);
                if (data.tokenRejected) setTokenRejected(true);
                if (res.ok && data.graph) {
                  loadedGraph = data.graph;
                  setGraph(data.graph);
                }
              })
              .catch(() => {
                // Non-fatal: tree and history still render.
              })
          : Promise.resolve();

      const historyPromise = fetch(
        `/api/history?url=${encodeURIComponent(trimmed)}&sample=20`,
      )
        .then(async (res) => {
          const data = (await res.json()) as {
            coChange?: CoChangeAnalysis;
            timeline?: HistoryTimeline;
            rateLimit?: RateLimitInfo;
            tokenRejected?: boolean;
            partialDueToRateLimit?: boolean;
          };
          if (data.rateLimit) setRateLimit(data.rateLimit);
          if (data.tokenRejected) setTokenRejected(true);
          if (res.ok && data.coChange && data.timeline) {
            loadedCoChange = data.coChange;
            loadedTimeline = data.timeline;
            loadedPartial = Boolean(data.partialDueToRateLimit);
            setCoChange(data.coChange);
            setTimeline(data.timeline);
            setPartialHistory(loadedPartial);
            setSliderIndex(Math.max(0, data.timeline.snapshots.length - 1));
          }
        })
        .catch(() => {
          // Non-fatal: tree and graph still render.
        });

      await Promise.all([graphPromise, historyPromise]);

      writeCachedAnalysis(cacheKey, {
        repo: treeData.repo,
        branch: resolvedBranch,
        tree: treeData.tree,
        stats: treeData.stats,
        truncated: Boolean(treeData.truncated),
        graph: loadedGraph,
        coChange: loadedCoChange,
        timeline: loadedTimeline,
        partialDueToRateLimit: loadedPartial,
      });
    } catch {
      setError(
        "The request never reached the local API route. Check that the dev server is running.",
      );
      setErrorCode("network_error");
    } finally {
      setLoadingStage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runLiveAnalysis(url);
  }

  async function handleGenerateGuide() {
    if (!repo || !tree) return;
    setGuideLoading(true);
    try {
      const filePaths = flattenBlobPaths(tree);
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoFullName: repo.fullName,
          description: repo.description,
          defaultBranch: branch ?? repo.defaultBranch,
          language: repo.language,
          filePaths,
          importEdges: (graph?.edges ?? []).map((e) => ({
            source: e.source,
            target: e.target,
          })),
          coChangePairs: (coChange?.pairs ?? []).map((p) => ({
            fileA: p.fileA,
            fileB: p.fileB,
            coupling: p.coupling,
            coChanges: p.coChanges,
          })),
        }),
      });
      const data = (await res.json()) as { guide?: OnboardingGuideData };
      if (data.guide) {
        setGuide(data.guide);
      }
    } finally {
      setGuideLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 md:px-12 md:py-12">
      {/* Top masthead */}
      <header className="reveal-1 flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-ink pb-4">
        <div className="flex items-baseline gap-3">
          <span className="bg-vermilion px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-paper">
            TM—10
          </span>
          <span className="text-sm font-semibold tracking-tight text-ink">
            Carbon
          </span>
        </div>
        <nav className="flex items-center gap-5 font-mono text-xs">
          <button
            type="button"
            onClick={() => {
              setUrl(SELF_REPO_URL);
              void runLiveAnalysis(SELF_REPO_URL);
            }}
            className="text-vermilion underline decoration-vermilion/40 underline-offset-4 transition hover:decoration-vermilion"
          >
            Analyze this app
          </button>
          <Link
            href="/how-it-was-built"
            className="text-graphite underline decoration-ink/25 underline-offset-4 transition hover:text-ink"
          >
            How it was built
          </Link>
        </nav>
      </header>

      {/* Asymmetric drafting sheet */}
      <main className="mt-10 grid grid-cols-1 gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
        <section className="reveal-2 lg:col-span-5">
          <h1 className="font-display text-4xl font-medium leading-[1.03] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.5rem]">
            Read a codebase before you touch it.
          </h1>
          <p className="mt-5 max-w-md text-[0.975rem] leading-[1.65] text-graphite">
            Paste a public GitHub repository URL. Carbon maps its file tree,
            traces directional import chains, scores which files move together
            across history, and drafts a grounded guide for new contributors.
          </p>

          <div className="mt-8 border-t border-ink/20 pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-graphite">
              Map key
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li className="flex items-center gap-3">
                <svg width="36" height="10" viewBox="0 0 36 10" aria-hidden="true" className="shrink-0">
                  <line x1="0" y1="5" x2="36" y2="5" stroke="#0F1F6B" strokeWidth="1.5" />
                </svg>
                <span>Parsed import chain (JS/TS, Python)</span>
              </li>
              <li className="flex items-center gap-3">
                <svg width="36" height="10" viewBox="0 0 36 10" aria-hidden="true" className="shrink-0">
                  <line
                    x1="0"
                    y1="5"
                    x2="36"
                    y2="5"
                    stroke="#FF3B1F"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                </svg>
                <span>Co-change correlation (heuristic, not proof)</span>
              </li>
            </ul>
          </div>
        </section>

        <section className="reveal-3 lg:col-span-7 lg:border-l lg:border-ink/20 lg:pl-12">
          <form onSubmit={handleSubmit} noValidate>
            <label
              htmlFor="repo-url"
              className="block font-mono text-[11px] uppercase tracking-[0.14em] text-graphite"
            >
              Public GitHub repository URL
            </label>
            <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
              <input
                id="repo-url"
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/Ashwadhaaa/Carbon"
                className="min-w-0 flex-1 border border-ink bg-paper px-3.5 py-2.5 font-mono text-sm text-ink placeholder:text-graphite/60 focus:border-vermilion focus:bg-vellum/40 focus:outline-none"
                aria-invalid={error ? "true" : "false"}
              />
              <button
                type="submit"
                disabled={Boolean(loadingStage)}
                className="inline-flex shrink-0 items-center justify-center gap-2 border border-vermilion bg-vermilion px-5 py-2.5 text-sm font-medium text-paper transition hover:border-ink hover:bg-ink disabled:cursor-wait disabled:opacity-60"
              >
                {loadingStage ? "Surveying..." : "Map repo"}
                {!loadingStage && (
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="M3 8h10M9 4l4 4-4 4" />
                  </svg>
                )}
              </button>
            </div>
          </form>

          {/* Offline demo mode */}
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="text-graphite">Offline demo:</span>
            {DEMO_REPOS.map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => loadDemo(demo)}
                className="border border-ink/35 bg-vellum/35 px-2.5 py-1 text-ink transition hover:border-vermilion hover:text-vermilion"
              >
                {demo.label}
              </button>
            ))}
          </div>

          {activeModeLabel && (
            <p className="mt-3 font-mono text-[11px] text-vermilion">
              Active source: {activeModeLabel}
            </p>
          )}

          {tokenRejected && !error && (
            <div className="mt-4 border-l-2 border-vermilion bg-vellum/60 px-3.5 py-2 text-xs text-ink">
              Your configured <code className="font-mono">GITHUB_TOKEN</code> was
              rejected by GitHub, so Carbon automatically fell back to
              unauthenticated public access (60 req/hr).
            </div>
          )}

          {rateLimit && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-ink/20 py-2 font-mono text-[11px] text-graphite tabular-nums">
              <span>
                API quota: {rateLimit.remaining ?? "—"} / {rateLimit.limit ?? "—"} left
              </span>
              {rateLimit.resetAt && (
                <span>Resets {new Date(rateLimit.resetAt).toLocaleTimeString()}</span>
              )}
            </div>
          )}

          {error && (
            <div role="alert" className="mt-5 border-l-2 border-vermilion bg-vellum/60 px-4 py-3.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
                {errorCode === "rate_limited"
                  ? "Rate limit reached"
                  : errorCode === "invalid_url"
                    ? "Check that URL"
                    : "Repository unavailable"}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{error}</p>
            </div>
          )}

          {loadingStage && (
            <div className="mt-5 border-t border-b border-ink/20 py-5">
              <p className="font-mono text-xs text-graphite">{loadingStage}</p>
            </div>
          )}

          {!repo && !error && !loadingStage && (
            <div className="mt-8 border-t border-dashed border-ink/30 pt-6">
              <p className="font-display text-lg italic text-graphite">
                No repository loaded yet.
              </p>
              <p className="mt-1.5 text-sm text-graphite">
                Paste a public GitHub URL, click &ldquo;Analyze this app&rdquo;
                in the header, or open one of the two offline demos above.
              </p>
            </div>
          )}

          {repo && (
            <article className="mt-7 border-t border-ink pt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
                    {activeModeLabel?.startsWith("Demo:")
                      ? "Cached demo snapshot"
                      : "Public repository"}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                    <a
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="break-words underline decoration-ink/30 underline-offset-4 transition hover:text-vermilion hover:decoration-vermilion"
                    >
                      {repo.fullName}
                    </a>
                  </h2>
                </div>
                <span className="border border-ink px-2 py-0.5 font-mono text-[11px] text-ink">
                  {branch ?? repo.defaultBranch}
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-graphite">
                {repo.description ?? "No description written in this repository."}
              </p>
              <dl className="mt-5 grid grid-cols-2 border-t border-ink/20 sm:grid-cols-4">
                <div className="border-b border-ink/20 py-3 pr-4 sm:border-r">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                    Language
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {repo.language ?? "Mixed / none"}
                  </dd>
                </div>
                <div className="border-b border-ink/20 py-3 sm:border-r sm:px-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                    Stars
                  </dt>
                  <dd className="mt-1 font-mono text-sm text-ink tabular-nums">
                    {repo.stars.toLocaleString()}
                  </dd>
                </div>
                <div className="border-b border-ink/20 py-3 pr-4 sm:border-r sm:px-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                    Forks
                  </dt>
                  <dd className="mt-1 font-mono text-sm text-ink tabular-nums">
                    {repo.forks.toLocaleString()}
                  </dd>
                </div>
                <div className="border-b border-ink/20 py-3 sm:pl-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                    Size
                  </dt>
                  <dd className="mt-1 font-mono text-sm text-ink tabular-nums">
                    {formatSize(repo.sizeKb)}
                  </dd>
                </div>
              </dl>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-graphite">
                <span>Last pushed {formatDate(repo.pushedAt)}</span>
                <span>
                  {repo.hasToken
                    ? "Authenticated via GITHUB_TOKEN"
                    : "Unauthenticated (60 req/hr)"}
                </span>
              </div>
            </article>
          )}
        </section>
      </main>

      {/* Full-width plates */}
      {repo && tree && stats && (
        <>
          <DependencyMap
            nodes={graph?.nodes ?? []}
            importEdges={graph?.edges ?? []}
            coChangePairs={coChange?.pairs ?? []}
            activeFiles={activeFilesSet}
            capped={graph?.capped ?? false}
            scannedFiles={graph?.scannedFiles ?? 0}
          />

          {timeline && timeline.snapshots.length > 0 && (
            <TimeSlider
              timeline={timeline}
              value={sliderIndex}
              onChange={setSliderIndex}
            />
          )}

          {coChange && (
            <CoChangePanel
              analysis={coChange}
              partialDueToRateLimit={partialHistory}
            />
          )}

          <OnboardingGuide
            guide={guide}
            loading={guideLoading}
            onGenerate={() => void handleGenerateGuide()}
            hasData={Boolean(repo && tree)}
          />

          <FileTree
            nodes={tree}
            stats={stats}
            repoHtmlUrl={repo.htmlUrl}
            branch={branch ?? repo.defaultBranch}
            truncated={truncated}
          />
        </>
      )}

      <footer className="mt-16 border-t border-ink/20 pt-4 text-xs text-graphite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Every node and edge comes from fetched repository data, never guesswork.
          </span>
          <span className="font-mono">Carbon &middot; Ashwadhaaa/Carbon</span>
        </div>
      </footer>
    </div>
  );
}
