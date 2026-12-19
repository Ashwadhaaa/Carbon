export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  normalizedUrl: string;
}

export type ParseGitHubUrlResult =
  | { ok: true; value: ParsedGitHubUrl }
  | { ok: false; error: string };

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_RE = /^[A-Za-z0-9._-]+$/;

/**
 * Validates and normalizes a public GitHub repository URL.
 * Accepts forms such as:
 * - https://github.com/owner/repo
 * - http://github.com/owner/repo.git
 * - github.com/owner/repo/
 * - https://www.github.com/owner/repo/tree/main
 */
export function parseGitHubUrl(raw: string): ParseGitHubUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Please enter a GitHub repository URL." };
  }

  let withProtocol = trimmed;
  if (!/^https?:\/\//i.test(withProtocol)) {
    if (/^(?:www\.)?github\.com\//i.test(withProtocol)) {
      withProtocol = `https://${withProtocol}`;
    } else {
      return {
        ok: false,
        error: "URL must point to a GitHub repository (e.g. https://github.com/owner/repo).",
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return {
      ok: false,
      error: "Invalid URL format. Expected https://github.com/owner/repo.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return {
      ok: false,
      error: "Only github.com repository URLs are supported.",
    };
  }

  const segments = parsed.pathname
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length < 2) {
    return {
      ok: false,
      error: "URL must include both owner and repository name (e.g. https://github.com/owner/repo).",
    };
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");

  if (!OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === "." || repo === "..") {
    return {
      ok: false,
      error: "Invalid GitHub owner or repository name.",
    };
  }

  return {
    ok: true,
    value: {
      owner,
      repo,
      normalizedUrl: `https://github.com/${owner}/${repo}`,
    },
  };
}
