import test from "node:test";
import assert from "node:assert/strict";
import { parseGitHubUrl } from "../src/lib/github-url.ts";
import { buildFileTree } from "../src/lib/file-tree.ts";
import {
  buildImportGraphFromSources,
  traceFlowChain,
} from "../src/lib/import-parser.ts";
import { computeCoChanges } from "../src/lib/co-change.ts";
import { buildHistoryTimeline, sampleEvenly } from "../src/lib/history.ts";
import { buildLocalGroundedGuide } from "../src/lib/onboarding.ts";

test("parseGitHubUrl accepts valid GitHub formats and rejects invalid hosts", () => {
  const ok1 = parseGitHubUrl("https://github.com/Ashwadhaaa/Carbon");
  assert.equal(ok1.ok, true);
  if (ok1.ok) {
    assert.equal(ok1.value.owner, "Ashwadhaaa");
    assert.equal(ok1.value.repo, "Carbon");
  }

  const ok2 = parseGitHubUrl("github.com/owner/repo.git/");
  assert.equal(ok2.ok, true);
  if (ok2.ok) {
    assert.equal(ok2.value.repo, "repo");
  }

  assert.equal(parseGitHubUrl("https://gitlab.com/a/b").ok, false);
  assert.equal(parseGitHubUrl("").ok, false);
  assert.equal(parseGitHubUrl("https://github.com/only-owner").ok, false);
});

test("buildFileTree classifies JS/TS and Python files and sorts dirs first", () => {
  const { nodes, stats } = buildFileTree([
    { path: "README.md", type: "blob", sha: "1", size: 100 },
    { path: "src/index.ts", type: "blob", sha: "2", size: 200 },
    { path: "src/util.py", type: "blob", sha: "3", size: 150 },
  ]);

  assert.equal(nodes[0].type, "dir");
  assert.equal(nodes[0].name, "src");
  assert.equal(stats.totalFiles, 3);
  assert.equal(stats.jsTsCount, 1);
  assert.equal(stats.pythonCount, 1);
  assert.equal(stats.otherFileCount, 1);
});

test("buildImportGraphFromSources resolves TS and Python chains and traces flow", () => {
  const paths = [
    "src/app/page.tsx",
    "src/components/Map.tsx",
    "src/lib/utils.ts",
    "pkg/cli.py",
    "pkg/core.py",
  ];
  const sources = {
    "src/app/page.tsx": `import Map from "@/components/Map";`,
    "src/components/Map.tsx": `import { fmt } from "../lib/utils";`,
    "src/lib/utils.ts": `export const fmt = (s: string) => s;`,
    "pkg/cli.py": `from .core import run`,
    "pkg/core.py": `def run(): pass`,
  };

  const graph = buildImportGraphFromSources(paths, sources);
  assert.equal(graph.edges.length, 3);

  const chain = traceFlowChain("src/components/Map.tsx", graph.edges);
  assert.ok(chain.upstream.has("src/app/page.tsx"));
  assert.ok(chain.downstream.has("src/lib/utils.ts"));
});

test("computeCoChanges calculates coupling = coChanges / min(changesA, changesB)", () => {
  const commits = [
    {
      sha: "aaa1111",
      message: "c1",
      authorName: "dev",
      authorLogin: null,
      date: "2026-01-01T00:00:00Z",
      htmlUrl: "",
      files: [
        { path: "a.ts", status: "modified" },
        { path: "b.ts", status: "modified" },
      ],
    },
    {
      sha: "bbb2222",
      message: "c2",
      authorName: "dev",
      authorLogin: null,
      date: "2026-01-02T00:00:00Z",
      htmlUrl: "",
      files: [
        { path: "a.ts", status: "modified" },
        { path: "b.ts", status: "modified" },
      ],
    },
    {
      sha: "ccc3333",
      message: "c3",
      authorName: "dev",
      authorLogin: null,
      date: "2026-01-03T00:00:00Z",
      htmlUrl: "",
      files: [{ path: "b.ts", status: "modified" }],
    },
  ];

  const analysis = computeCoChanges(commits, { minCoChanges: 2 });
  assert.equal(analysis.pairs.length, 1);
  assert.equal(analysis.pairs[0].coChanges, 2);
  assert.equal(analysis.pairs[0].coupling, 1);
});

test("sampleEvenly and buildHistoryTimeline preserve chronological bounds", () => {
  const sampled = sampleEvenly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 4);
  assert.equal(sampled.wasSampled, true);
  assert.equal(sampled.sampledItems[0], 0);
  assert.equal(sampled.sampledItems[3], 9);

  const timeline = buildHistoryTimeline(
    [
      {
        sha: "2222222",
        message: "second",
        authorName: "a",
        authorLogin: null,
        date: "2026-02-02T00:00:00Z",
        htmlUrl: "",
        files: [{ path: "b.ts", status: "added" }],
      },
      {
        sha: "1111111",
        message: "first",
        authorName: "a",
        authorLogin: null,
        date: "2026-02-01T00:00:00Z",
        htmlUrl: "",
        files: [{ path: "a.ts", status: "added" }],
      },
    ],
    2,
    false,
  );

  assert.equal(timeline.snapshots[0].fileCount, 1);
  assert.equal(timeline.snapshots[1].fileCount, 2);
});

test("buildLocalGroundedGuide cites only provided paths", () => {
  const guide = buildLocalGroundedGuide({
    repoFullName: "owner/repo",
    description: "Sample",
    defaultBranch: "main",
    language: "TypeScript",
    filePaths: ["README.md", "src/index.ts", "src/helper.ts"],
    importEdges: [{ source: "src/index.ts", target: "src/helper.ts" }],
    coChangePairs: [],
  });
  assert.equal(guide.sections.length, 5);
  for (const section of guide.sections) {
    for (const c of section.citations) {
      assert.ok(["README.md", "src/index.ts", "src/helper.ts"].includes(c));
    }
  }
});
