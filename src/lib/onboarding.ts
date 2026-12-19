export interface OnboardingSection {
  title: string;
  body: string;
  citations: string[];
}

export interface OnboardingGuideData {
  mode: "llm" | "local-grounded" | "demo";
  modelLabel: string;
  generatedAt: string;
  note: string;
  sections: OnboardingSection[];
}

export interface GuideInputPayload {
  repoFullName: string;
  description: string | null;
  defaultBranch: string;
  language: string | null;
  filePaths: string[];
  importEdges: Array<{ source: string; target: string }>;
  coChangePairs: Array<{ fileA: string; fileB: string; coupling: number; coChanges: number }>;
  readmeSnippet?: string | null;
}

/**
 * Extracts grounded citations from fetched paths only so the guide never invents
 * files that do not exist in the repository snapshot.
 */
export function buildLocalGroundedGuide(input: GuideInputPayload): OnboardingGuideData {
  const pathSet = new Set(input.filePaths);
  const topFolders = new Map<string, string[]>();

  for (const p of input.filePaths) {
    const slash = p.indexOf("/");
    const folder = slash === -1 ? "(root)" : p.slice(0, slash);
    if (!topFolders.has(folder)) topFolders.set(folder, []);
    topFolders.get(folder)!.push(p);
  }

  const folderSummary = Array.from(topFolders.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 6)
    .map(([folder, files]) => `${folder} (${files.length} files, e.g. ${files[0]})`)
    .join("; ");

  const firstFewPaths = input.filePaths.slice(0, 5);
  const topEdges = input.importEdges.slice(0, 5);
  const flowText =
    topEdges.length > 0
      ? `Parsed imports show direct chains such as ${topEdges
          .map((e) => `${e.source} -> ${e.target}`)
          .join(", ")}.`
      : "No JS/TS or Python import chains were resolved from the fetched sample; runtime data flow is not determined.";

  const topPairs = input.coChangePairs.slice(0, 3);
  const changeWhere =
    topPairs.length > 0
      ? `Files that frequently changed together in the sampled commits: ${topPairs
          .map(
            (p) =>
              `${p.fileA} and ${p.fileB} (${p.coChanges} co-changes, coupling ${p.coupling.toFixed(2)})`,
          )
          .join(
            "; ",
          )}. This is correlation from git history, not proof of dependency.`
      : "Co-change hotspots are not determined from the sampled commits yet.";

  const readmeRef = input.filePaths.find((p) => /^readme(\.[a-z]+)?$/i.test(p));
  const pkgRef = input.filePaths.find((p) => p === "package.json" || p === "pyproject.toml");
  const whatCitations = [readmeRef, pkgRef, ...firstFewPaths.slice(0, 2)].filter(
    (p): p is string => Boolean(p && pathSet.has(p)),
  );

  const flowCitations = Array.from(
    new Set(topEdges.flatMap((e) => [e.source, e.target])),
  ).slice(0, 6);

  const changeCitations = Array.from(
    new Set(topPairs.flatMap((p) => [p.fileA, p.fileB])),
  ).slice(0, 6);

  const testFiles = input.filePaths.filter((p) =>
    /(test|spec)\.[a-z]+$/i.test(p),
  );

  return {
    mode: "local-grounded",
    modelLabel: "Deterministic local summary (no LLM_API_KEY configured)",
    generatedAt: new Date().toISOString(),
    note:
      "Add LLM_API_KEY in .env to generate a richer prose guide via an LLM. " +
      "Every file path below comes directly from fetched repository data.",
    sections: [
      {
        title: "What the project does",
        body: input.description
          ? `${input.repoFullName} (${input.language ?? "language not determined"}): ${input.description}`
          : `${input.repoFullName}: project purpose is not determined from metadata alone (${input.filePaths.length} files indexed on branch ${input.defaultBranch}).`,
        citations: whatCitations,
      },
      {
        title: "Folder-by-folder tour",
        body: folderSummary || "Folder breakdown is not determined.",
        citations: Array.from(topFolders.values())
          .slice(0, 5)
          .map((files) => files[0]),
      },
      {
        title: "How data flows for the main use case",
        body: flowText,
        citations: flowCitations,
      },
      {
        title: "Where to change X",
        body: changeWhere,
        citations: changeCitations,
      },
      {
        title: "First good issues to try",
        body:
          testFiles.length > 0
            ? `Start by reading or extending tests such as ${testFiles.slice(0, 2).join(", ")}, or inspecting documentation files before touching high-coupling modules. Specific open issue recommendations are not determined without fetching issue bodies.`
            : "No dedicated test files were matched in the tree; adding focused unit tests or improving documentation is a safe first contribution. Specific open issues are not determined.",
        citations: testFiles.slice(0, 3),
      },
    ],
  };
}
