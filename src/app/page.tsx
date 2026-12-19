"use client";

import { useState, type FormEvent } from "react";
import type { RateLimitInfo, RepoSummary } from "@/lib/github";
import type { FileTreeNode, FileTreeStats } from "@/lib/file-tree";
import FileTree from "@/components/FileTree";

interface TreeApiResponse {
  repo?: RepoSummary;
  branch?: string;
  tree?: FileTreeNode[];
  stats?: FileTreeStats;
  truncated?: boolean;
  rateLimit?: RateLimitInfo;
  tokenRejected?: boolean;
  error?: string;
  code?: string;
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
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(1)} MB`;
  }
  return `${kb.toLocaleString()} KB`;
}

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [repo, setRepo] = useState<RepoSummary | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [tree, setTree] = useState<FileTreeNode[] | null>(null);
  const [stats, setStats] = useState<FileTreeStats | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [tokenRejected, setTokenRejected] = useState(false);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste a public GitHub URL first, for example github.com/owner/repo.");
      setErrorCode("invalid_url");
      return;
    }

    setLoading(true);
    setError(null);
    setErrorCode(null);
    setRepo(null);
    setBranch(null);
    setTree(null);
    setStats(null);
    setTruncated(false);
    setTokenRejected(false);

    try {
      const response = await fetch(`/api/tree?url=${encodeURIComponent(trimmed)}`);
      const data = (await response.json()) as TreeApiResponse;

      if (data.rateLimit) {
        setRateLimit(data.rateLimit);
      }
      if (data.tokenRejected) {
        setTokenRejected(true);
      }

      if (!response.ok || !data.repo || !data.tree || !data.stats) {
        setError(data.error ?? "GitHub did not return tree data for that address.");
        setErrorCode(data.code ?? "api_error");
        return;
      }

      setRepo(data.repo);
      setBranch(data.branch ?? data.repo.defaultBranch);
      setTree(data.tree);
      setStats(data.stats);
      setTruncated(Boolean(data.truncated));
    } catch {
      setError(
        "The request never reached the local API route. Check that the dev server is running.",
      );
      setErrorCode("network_error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 md:px-12 md:py-12">
      {/* Top index masthead */}
      <header className="reveal-1 flex flex-wrap items-baseline justify-between gap-4 border-b border-ink pb-4">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-vermilion">
            TM—02
          </span>
          <span className="text-sm font-medium tracking-tight text-ink">
            Carbon
          </span>
        </div>
        <p className="font-mono text-xs text-graphite">
          Survey 02 / 10 &middot; File tree view
        </p>
      </header>

      {/* Asymmetric two-column drafting sheet */}
      <main className="mt-10 grid grid-cols-1 gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
        {/* Left column: editorial title + legend */}
        <section className="reveal-2 lg:col-span-5">
          <h1 className="font-display text-4xl font-medium leading-[1.03] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.5rem]">
            Read a codebase before you touch it.
          </h1>
          <p className="mt-5 max-w-md text-[0.975rem] leading-[1.65] text-graphite">
            Paste a public GitHub repository URL. Carbon pulls its file tree,
            traces parsed imports, checks which files keep changing together,
            and drafts a grounded guide for someone opening the repo for the
            first time.
          </p>

          {/* Compact schematic legend previewing the signature visual language */}
          <div className="mt-8 border-t border-ink/20 pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-graphite">
              Map key
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li className="flex items-center gap-3">
                <svg
                  width="36"
                  height="10"
                  viewBox="0 0 36 10"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <line
                    x1="0"
                    y1="5"
                    x2="36"
                    y2="5"
                    stroke="#1C1917"
                    strokeWidth="1.5"
                  />
                </svg>
                <span>Parsed import edge (JS/TS, Python)</span>
              </li>
              <li className="flex items-center gap-3">
                <svg
                  width="36"
                  height="10"
                  viewBox="0 0 36 10"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <line
                    x1="0"
                    y1="5"
                    x2="36"
                    y2="5"
                    stroke="#B5382A"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                </svg>
                <span>Co-change correlation (heuristic, not proof)</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Right column: repository intake form + live dossier */}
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
                placeholder="https://github.com/expressjs/express"
                className="min-w-0 flex-1 border border-ink bg-paper px-3.5 py-2.5 font-mono text-sm text-ink placeholder:text-graphite/60 focus:border-vermilion focus:bg-vellum/40 focus:outline-none"
                aria-invalid={error ? "true" : "false"}
                aria-describedby="repo-url-hint"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center justify-center gap-2 border border-ink bg-ink px-5 py-2.5 text-sm font-medium text-paper transition hover:border-vermilion hover:bg-vermilion disabled:cursor-wait disabled:opacity-60"
              >
                {loading ? "Surveying..." : "Inspect repo"}
                {!loading && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M3 8h10M9 4l4 4-4 4" />
                  </svg>
                )}
              </button>
            </div>
            <p id="repo-url-hint" className="mt-2 text-xs text-graphite">
              Private repositories are rejected. An expired or invalid{" "}
              <code className="font-mono text-ink">GITHUB_TOKEN</code>{" "}
              automatically falls back to unauthenticated public access.
            </p>
          </form>

          {/* Fallback warning if a stale token was rejected */}
          {tokenRejected && !error && (
            <div className="mt-4 border-l-2 border-vermilion bg-vellum/60 px-3.5 py-2 text-xs text-ink">
              Your configured <code className="font-mono">GITHUB_TOKEN</code>{" "}
              was rejected by GitHub, so this request automatically retried
              without a token (60 req/hr limit). Remove or refresh the token when
              convenient.
            </div>
          )}

          {/* Rate limit strip */}
          {rateLimit && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-y border-ink/20 py-2 font-mono text-[11px] text-graphite tabular-nums">
              <span>
                API quota: {rateLimit.remaining ?? "—"} /{" "}
                {rateLimit.limit ?? "—"} left
              </span>
              {rateLimit.resetAt && (
                <span>
                  Resets {new Date(rateLimit.resetAt).toLocaleTimeString()}
                </span>
              )}
            </div>
          )}

          {/* Error state */}
          {error && (
            <div
              role="alert"
              className="mt-6 border-l-2 border-vermilion bg-vellum/60 px-4 py-3.5"
            >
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

          {/* Loading state */}
          {loading && !error && (
            <div className="mt-6 border-t border-b border-ink/20 py-6">
              <p className="font-mono text-xs text-graphite">
                Fetching repository metadata and recursive file tree from
                api.github.com&hellip;
              </p>
            </div>
          )}

          {/* Empty state */}
          {!repo && !error && !loading && (
            <div className="mt-8 border-t border-dashed border-ink/30 pt-6">
              <p className="font-display text-lg italic text-graphite">
                No repository loaded yet.
              </p>
              <p className="mt-1.5 text-sm text-graphite">
                Enter any public GitHub URL above to inspect its repository
                metadata and browse its complete file tree.
              </p>
            </div>
          )}

          {/* Summary dossier */}
          {repo && (
            <article className="mt-8 border-t border-ink pt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
                    Public repository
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

              <p className="mt-3 text-sm leading-relaxed text-graphite">
                {repo.description ?? "No description written in this repository."}
              </p>

              <dl className="mt-6 grid grid-cols-2 border-t border-ink/20 sm:grid-cols-4">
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

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-graphite">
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

      {/* Full-width drafting plate for the file tree */}
      {repo && tree && stats && (
        <FileTree
          nodes={tree}
          stats={stats}
          repoHtmlUrl={repo.htmlUrl}
          branch={branch ?? repo.defaultBranch}
          truncated={truncated}
        />
      )}

      {/* Footer note */}
      <footer className="mt-16 border-t border-ink/20 pt-4 text-xs text-graphite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Every node and edge comes from fetched repository data, never
            guesswork.
          </span>
          <span className="font-mono">
            Carbon &middot; Ashwadhaaa/Carbon
          </span>
        </div>
      </footer>
    </div>
  );
}
