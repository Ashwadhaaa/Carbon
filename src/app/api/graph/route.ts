import { NextRequest, NextResponse } from "next/server";
import { parseGitHubUrl } from "@/lib/github-url";
import {
  fetchFileContent,
  fetchRepoSummary,
  fetchRepoTree,
  GitHubApiError,
} from "@/lib/github";
import {
  buildImportGraphFromSources,
  selectParseableFiles,
} from "@/lib/import-parser";

async function fetchWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function run() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () =>
    run(),
  );
  await Promise.all(workers);
  return results;
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const branchParam = request.nextUrl.searchParams.get("branch")?.trim() || null;
  const maxFilesParam = Number(request.nextUrl.searchParams.get("maxFiles") ?? "36");
  const maxFiles = Number.isFinite(maxFilesParam)
    ? Math.max(5, Math.min(60, Math.round(maxFilesParam)))
    : 36;

  const parsed = parseGitHubUrl(rawUrl);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, code: "invalid_url" },
      { status: 400 },
    );
  }

  try {
    const summaryRes = await fetchRepoSummary(
      parsed.value.owner,
      parsed.value.repo,
    );
    const branch = branchParam ?? summaryRes.data.defaultBranch;
    const treeRes = await fetchRepoTree(
      summaryRes.data.owner,
      summaryRes.data.repo,
      branch,
    );

    const allBlobPaths = treeRes.data.entries
      .filter((e) => e.type === "blob")
      .map((e) => e.path);
    const { selected, skippedCount, capped } = selectParseableFiles(
      treeRes.data.entries,
      maxFiles,
    );

    let lastRateLimit = treeRes.rateLimit;
    let tokenRejected = summaryRes.tokenRejected || treeRes.tokenRejected;
    const sources: Record<string, string> = {};

    await fetchWithConcurrency(selected, 10, async (entry) => {
      try {
        const contentRes = await fetchFileContent(
          summaryRes.data.owner,
          summaryRes.data.repo,
          entry.path,
          branch,
        );
        sources[entry.path] = contentRes.data.content;
        lastRateLimit = contentRes.rateLimit;
        if (contentRes.tokenRejected) tokenRejected = true;
      } catch (err) {
        if (err instanceof GitHubApiError && err.code === "rate_limited") {
          throw err;
        }
        // Skip individual unreadable/binary files without failing the entire map.
      }
    });

    const graph = buildImportGraphFromSources(
      allBlobPaths,
      sources,
      skippedCount,
      capped,
    );

    return NextResponse.json({
      repo: summaryRes.data,
      branch,
      graph,
      rateLimit: lastRateLimit,
      tokenRejected,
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
        error: "An unexpected error occurred while parsing repository imports.",
        code: "api_error",
      },
      { status: 500 },
    );
  }
}
