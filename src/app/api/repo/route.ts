import { NextRequest, NextResponse } from "next/server";
import { parseGitHubUrl } from "@/lib/github-url";
import { fetchRepoSummary, GitHubApiError } from "@/lib/github";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const parsed = parseGitHubUrl(rawUrl);

  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: parsed.error,
        code: "invalid_url",
      },
      { status: 400 },
    );
  }

  try {
    const { data, rateLimit, tokenRejected } = await fetchRepoSummary(
      parsed.value.owner,
      parsed.value.repo,
    );

    return NextResponse.json({
      repo: data,
      rateLimit,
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
        error: "An unexpected error occurred while fetching the repository.",
        code: "api_error",
      },
      { status: 500 },
    );
  }
}
