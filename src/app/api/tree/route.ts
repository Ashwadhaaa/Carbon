import { NextRequest, NextResponse } from "next/server";
import { parseGitHubUrl } from "@/lib/github-url";
import {
  fetchRepoSummary,
  fetchRepoTree,
  GitHubApiError,
} from "@/lib/github";
import { buildFileTree } from "@/lib/file-tree";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const branchParam = request.nextUrl.searchParams.get("branch")?.trim() || null;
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
    const { nodes, stats } = buildFileTree(treeRes.data.entries);

    return NextResponse.json({
      repo: summaryRes.data,
      branch,
      tree: nodes,
      stats,
      truncated: treeRes.data.truncated,
      rateLimit: treeRes.rateLimit,
      tokenRejected: summaryRes.tokenRejected || treeRes.tokenRejected,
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
        error: "An unexpected error occurred while reading the repository tree.",
        code: "api_error",
      },
      { status: 500 },
    );
  }
}
