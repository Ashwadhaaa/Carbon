import { NextRequest, NextResponse } from "next/server";
import { parseGitHubUrl } from "@/lib/github-url";
import {
  fetchRepoCommits,
  fetchRepoSummary,
  GitHubApiError,
  type RateLimitInfo,
} from "@/lib/github";
import { computeCoChanges, type CommitWithFiles } from "@/lib/co-change";
import { buildHistoryTimeline, sampleEvenly } from "@/lib/history";

interface RawCommitDetail {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name?: string; date?: string } | null;
  };
  author: { login?: string } | null;
  files?: Array<{
    filename: string;
    status: string;
    additions?: number;
    deletions?: number;
  }>;
}

const commitDetailCache = new Map<
  string,
  {
    commit: CommitWithFiles;
    rateLimit: RateLimitInfo;
    tokenRejected: boolean;
    expiresAt: number;
  }
>();

async function fetchCommitDetail(
  owner: string,
  repo: string,
  sha: string,
): Promise<{
  commit: CommitWithFiles;
  rateLimit: RateLimitInfo;
  tokenRejected: boolean;
} | null> {
  const cacheKey = `${owner}/${repo}@${sha}`;
  const cached = commitDetailCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const token = process.env.GITHUB_TOKEN?.trim();
  const useToken =
    token &&
    !["your_token_here", "your_github_token", "changeme", "none"].includes(
      token.toLowerCase(),
    );

  const baseHeaders: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "carbon-time-machine",
  };
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(sha)}`;

  let res = await fetch(url, {
    headers: useToken ? { ...baseHeaders, Authorization: `Bearer ${token}` } : baseHeaders,
    cache: "no-store",
  });
  let tokenRejected = false;

  if (res.status === 401 && useToken) {
    tokenRejected = true;
    res = await fetch(url, { headers: baseHeaders, cache: "no-store" });
  }

  const rateLimit: RateLimitInfo = {
    limit: Number(res.headers.get("x-ratelimit-limit")) || null,
    remaining:
      res.headers.get("x-ratelimit-remaining") !== null
        ? Number(res.headers.get("x-ratelimit-remaining"))
        : null,
    resetAt:
      res.headers.get("x-ratelimit-reset") !== null
        ? new Date(Number(res.headers.get("x-ratelimit-reset")) * 1000).toISOString()
        : null,
  };

  if (res.status === 429 || (res.status === 403 && rateLimit.remaining === 0)) {
    throw new GitHubApiError(
      "GitHub API rate limit reached while fetching commit diffs. Add a valid GITHUB_TOKEN in .env for 5,000 req/hr.",
      "rate_limited",
      429,
      rateLimit,
    );
  }

  if (!res.ok) return null;

  const data = (await res.json()) as RawCommitDetail;
  const entry = {
    commit: {
      sha: data.sha,
      message: data.commit.message.split("\n")[0] ?? "",
      authorName: data.commit.author?.name ?? "unknown",
      authorLogin: data.author?.login ?? null,
      date: data.commit.author?.date ?? "",
      htmlUrl: data.html_url,
      files: (data.files ?? []).map((f) => ({
        path: f.filename,
        status: f.status,
        additions: f.additions,
        deletions: f.deletions,
      })),
    },
    rateLimit,
    tokenRejected,
  };
  if (commitDetailCache.size >= 400) {
    const oldest = commitDetailCache.keys().next().value;
    if (oldest) commitDetailCache.delete(oldest);
  }
  commitDetailCache.set(cacheKey, {
    ...entry,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return entry;
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const parsed = parseGitHubUrl(rawUrl);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, code: "invalid_url" },
      { status: 400 },
    );
  }

  const maxDetailParam = Number(request.nextUrl.searchParams.get("sample") ?? "30");
  const maxDetail = Number.isFinite(maxDetailParam)
    ? Math.max(5, Math.min(80, Math.round(maxDetailParam)))
    : 30;

  try {
    const summaryRes = await fetchRepoSummary(
      parsed.value.owner,
      parsed.value.repo,
    );
    const commitsRes = await fetchRepoCommits(
      summaryRes.data.owner,
      summaryRes.data.repo,
      300,
    );

    const { sampledItems, wasSampled } = sampleEvenly(
      commitsRes.data,
      maxDetail,
    );

    const detailed: CommitWithFiles[] = [];
    let lastRateLimit = commitsRes.rateLimit;
    let tokenRejected = summaryRes.tokenRejected || commitsRes.tokenRejected;
    let rateLimitHitDuringDetail = false;

    const batchSize = 10;
    for (let i = 0; i < sampledItems.length; i += batchSize) {
      const slice = sampledItems.slice(i, i + batchSize);
      try {
        const results = await Promise.all(
          slice.map((c) =>
            fetchCommitDetail(summaryRes.data.owner, summaryRes.data.repo, c.sha),
          ),
        );
        for (const r of results) {
          if (!r) continue;
          detailed.push(r.commit);
          lastRateLimit = r.rateLimit;
          if (r.tokenRejected) tokenRejected = true;
        }
      } catch (err) {
        if (err instanceof GitHubApiError && err.code === "rate_limited") {
          rateLimitHitDuringDetail = true;
          lastRateLimit = err.rateLimit;
          break;
        }
        throw err;
      }
    }

    const coChange = computeCoChanges(detailed, {
      topN: 15,
      minCoChanges: 2,
      totalCommitsFetched: commitsRes.data.length,
      sampled: wasSampled || rateLimitHitDuringDetail,
    });

    const timeline = buildHistoryTimeline(
      detailed,
      commitsRes.data.length,
      wasSampled || rateLimitHitDuringDetail,
    );

    return NextResponse.json({
      repo: summaryRes.data,
      coChange,
      timeline,
      rateLimit: lastRateLimit,
      tokenRejected,
      partialDueToRateLimit: rateLimitHitDuringDetail,
    });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          rateLimit: err.rateLimit,
        },
        { status: err.status },
      );
    }

    return NextResponse.json(
      {
        error: "An unexpected error occurred while analyzing commit history.",
        code: "api_error",
      },
      { status: 500 },
    );
  }
}
