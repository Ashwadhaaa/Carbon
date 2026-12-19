export interface RateLimitInfo {
  limit: number | null;
  remaining: number | null;
  resetAt: string | null;
}

export interface RepoSummary {
  owner: string;
  repo: string;
  fullName: string;
  description: string | null;
  defaultBranch: string;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  isPrivate: boolean;
  htmlUrl: string;
  updatedAt: string;
  pushedAt: string;
  sizeKb: number;
  hasToken: boolean;
}

export interface TreeEntry {
  path: string;
  type: "blob" | "tree" | "commit";
  sha: string;
  size?: number;
}

export interface CommitSummary {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string | null;
  date: string;
  htmlUrl: string;
}

export type GitHubErrorCode =
  | "invalid_url"
  | "private_or_not_found"
  | "rate_limited"
  | "unauthorized"
  | "network_error"
  | "api_error";

export class GitHubApiError extends Error {
  readonly code: GitHubErrorCode;
  readonly status: number;
  readonly rateLimit: RateLimitInfo;

  constructor(
    message: string,
    code: GitHubErrorCode,
    status: number,
    rateLimit: RateLimitInfo = { limit: null, remaining: null, resetAt: null },
  ) {
    super(message);
    this.name = "GitHubApiError";
    this.code = code;
    this.status = status;
    this.rateLimit = rateLimit;
  }
}

export interface GitHubResponse<T> {
  data: T;
  rateLimit: RateLimitInfo;
}

const GITHUB_API_BASE = "https://api.github.com";

function parseRateLimit(headers: Headers): RateLimitInfo {
  const limitRaw = headers.get("x-ratelimit-limit");
  const remainingRaw = headers.get("x-ratelimit-remaining");
  const resetRaw = headers.get("x-ratelimit-reset");

  const limit = limitRaw !== null ? Number(limitRaw) : null;
  const remaining = remainingRaw !== null ? Number(remainingRaw) : null;
  const resetSeconds = resetRaw !== null ? Number(resetRaw) : null;

  return {
    limit: Number.isFinite(limit) ? limit : null,
    remaining: Number.isFinite(remaining) ? remaining : null,
    resetAt:
      resetSeconds !== null && Number.isFinite(resetSeconds)
        ? new Date(resetSeconds * 1000).toISOString()
        : null,
  };
}

function getHeaders(): { headers: HeadersInit; hasToken: boolean } {
  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "time-machine-app",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return { headers, hasToken: Boolean(token) };
}

async function githubFetchJson<T>(path: string): Promise<GitHubResponse<T>> {
  const { headers } = getHeaders();
  const url = `${GITHUB_API_BASE}${path}`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers,
      cache: "no-store",
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Network request failed";
    throw new GitHubApiError(
      `Could not reach the GitHub API: ${detail}`,
      "network_error",
      502,
    );
  }

  const rateLimit = parseRateLimit(res.headers);

  if (res.ok) {
    const data = (await res.json()) as T;
    return { data, rateLimit };
  }

  if (res.status === 404) {
    throw new GitHubApiError(
      "Repository not found or it is private. Only public GitHub repositories are supported.",
      "private_or_not_found",
      404,
      rateLimit,
    );
  }

  if (res.status === 403 || res.status === 429) {
    const isRateLimited =
      res.status === 429 ||
      rateLimit.remaining === 0 ||
      res.headers.get("retry-after") !== null;

    if (isRateLimited) {
      const resetNote = rateLimit.resetAt
        ? ` Resets at ${new Date(rateLimit.resetAt).toLocaleTimeString()}.`
        : "";
      throw new GitHubApiError(
        `GitHub API rate limit exceeded.${resetNote} Add a GITHUB_TOKEN in .env to increase the limit to 5,000 requests/hour.`,
        "rate_limited",
        429,
        rateLimit,
      );
    }

    throw new GitHubApiError(
      "Access to this repository was forbidden by GitHub. It may be private or restricted.",
      "private_or_not_found",
      403,
      rateLimit,
    );
  }

  if (res.status === 401) {
    throw new GitHubApiError(
      "GitHub rejected the configured GITHUB_TOKEN. Check that it is valid and has not expired.",
      "unauthorized",
      401,
      rateLimit,
    );
  }

  throw new GitHubApiError(
    `GitHub API returned an unexpected error (HTTP ${res.status}).`,
    "api_error",
    res.status,
    rateLimit,
  );
}

interface RawRepoResponse {
  name: string;
  full_name: string;
  description: string | null;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  private: boolean;
  html_url: string;
  updated_at: string;
  pushed_at: string;
  size: number;
  owner: { login: string };
}

export async function fetchRepoSummary(
  owner: string,
  repo: string,
): Promise<GitHubResponse<RepoSummary>> {
  const { hasToken } = getHeaders();
  const res = await githubFetchJson<RawRepoResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
  );

  if (res.data.private) {
    throw new GitHubApiError(
      "Private repositories are not supported. Please provide a public GitHub repository URL.",
      "private_or_not_found",
      403,
      res.rateLimit,
    );
  }

  return {
    data: {
      owner: res.data.owner.login,
      repo: res.data.name,
      fullName: res.data.full_name,
      description: res.data.description,
      defaultBranch: res.data.default_branch,
      language: res.data.language,
      stars: res.data.stargazers_count,
      forks: res.data.forks_count,
      openIssues: res.data.open_issues_count,
      isPrivate: res.data.private,
      htmlUrl: res.data.html_url,
      updatedAt: res.data.updated_at,
      pushedAt: res.data.pushed_at,
      sizeKb: res.data.size,
      hasToken,
    },
    rateLimit: res.rateLimit,
  };
}

interface RawTreeResponse {
  sha: string;
  truncated: boolean;
  tree: Array<{
    path: string;
    mode: string;
    type: "blob" | "tree" | "commit";
    sha: string;
    size?: number;
  }>;
}

export async function fetchRepoTree(
  owner: string,
  repo: string,
  branch: string,
): Promise<GitHubResponse<{ entries: TreeEntry[]; truncated: boolean }>> {
  const res = await githubFetchJson<RawTreeResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );

  return {
    data: {
      entries: res.data.tree.map((item) => ({
        path: item.path,
        type: item.type,
        sha: item.sha,
        size: item.size,
      })),
      truncated: Boolean(res.data.truncated),
    },
    rateLimit: res.rateLimit,
  };
}

interface RawCommitItem {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name?: string;
      date?: string;
    } | null;
  };
  author: {
    login?: string;
  } | null;
}

export async function fetchRepoCommits(
  owner: string,
  repo: string,
  maxCommits = 300,
): Promise<GitHubResponse<CommitSummary[]>> {
  const perPage = 100;
  const pages = Math.ceil(Math.min(maxCommits, 300) / perPage);
  const commits: CommitSummary[] = [];
  let lastRateLimit: RateLimitInfo = { limit: null, remaining: null, resetAt: null };

  for (let page = 1; page <= pages; page += 1) {
    const remaining = maxCommits - commits.length;
    if (remaining <= 0) break;

    const batchSize = Math.min(perPage, remaining);
    const res = await githubFetchJson<RawCommitItem[]>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=${batchSize}&page=${page}`,
    );
    lastRateLimit = res.rateLimit;

    for (const item of res.data) {
      commits.push({
        sha: item.sha,
        message: item.commit.message.split("\n")[0] ?? "",
        authorName: item.commit.author?.name ?? "unknown",
        authorLogin: item.author?.login ?? null,
        date: item.commit.author?.date ?? "",
        htmlUrl: item.html_url,
      });
    }

    if (res.data.length < batchSize) break;
  }

  return {
    data: commits,
    rateLimit: lastRateLimit,
  };
}

interface RawContentResponse {
  type: string;
  encoding?: string;
  content?: string;
  size: number;
  path: string;
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  filePath: string,
  ref?: string,
): Promise<GitHubResponse<{ path: string; content: string; size: number }>> {
  const encodedPath = filePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
  const res = await githubFetchJson<RawContentResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`,
  );

  if (res.data.type !== "file" || typeof res.data.content !== "string") {
    throw new GitHubApiError(
      `Path "${filePath}" is not a readable text file.`,
      "api_error",
      422,
      res.rateLimit,
    );
  }

  const decoded =
    res.data.encoding === "base64"
      ? Buffer.from(res.data.content, "base64").toString("utf-8")
      : res.data.content;

  return {
    data: {
      path: res.data.path,
      content: decoded,
      size: res.data.size,
    },
    rateLimit: res.rateLimit,
  };
}
