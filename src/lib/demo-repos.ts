import type { RepoSummary } from "@/lib/github";
import { buildFileTree, type FileTreeNode, type FileTreeStats } from "@/lib/file-tree";
import type { ImportGraphResult } from "@/lib/import-parser";
import type { CoChangeAnalysis } from "@/lib/co-change";
import type { HistoryTimeline } from "@/lib/history";
import type { OnboardingGuideData } from "@/lib/onboarding";

export interface DemoSnapshot {
  id: string;
  label: string;
  subtitle: string;
  repo: RepoSummary;
  branch: string;
  tree: FileTreeNode[];
  stats: FileTreeStats;
  graph: ImportGraphResult;
  coChange: CoChangeAnalysis;
  timeline: HistoryTimeline;
  guide: OnboardingGuideData;
}

function makeDemoTree(paths: Array<{ path: string; size: number }>) {
  return buildFileTree(
    paths.map((item, i) => ({
      path: item.path,
      type: "blob" as const,
      sha: `demo${i.toString(16).padStart(4, "0")}`,
      size: item.size,
    })),
  );
}

const fieldNotesTree = makeDemoTree([
  { path: "README.md", size: 1840 },
  { path: "package.json", size: 742 },
  { path: "src/app/layout.tsx", size: 912 },
  { path: "src/app/page.tsx", size: 2814 },
  { path: "src/app/api/notes/route.ts", size: 1490 },
  { path: "src/components/NoteList.tsx", size: 1965 },
  { path: "src/components/TagFilter.tsx", size: 1120 },
  { path: "src/lib/notes-store.ts", size: 1640 },
  { path: "src/lib/slugify.ts", size: 420 },
  { path: "tests/slugify.test.ts", size: 688 },
]);

const pocketLedgerTree = makeDemoTree([
  { path: "README.md", size: 1520 },
  { path: "pyproject.toml", size: 590 },
  { path: "ledger/__init__.py", size: 120 },
  { path: "ledger/cli.py", size: 2140 },
  { path: "ledger/parser.py", size: 2680 },
  { path: "ledger/categories.py", size: 1090 },
  { path: "ledger/report.py", size: 1940 },
  { path: "tests/test_parser.py", size: 1380 },
]);

export const DEMO_REPOS: DemoSnapshot[] = [
  {
    id: "field-notes-ts",
    label: "Demo: Field Notes (TS)",
    subtitle: "Offline cached Next.js example — 10 files, 7 commits",
    branch: "main",
    repo: {
      owner: "demo-atlas",
      repo: "field-notes",
      fullName: "demo-atlas/field-notes",
      description: "Offline sample repo: lightweight Markdown field-notes app built with Next.js and TypeScript.",
      defaultBranch: "main",
      language: "TypeScript",
      stars: 47,
      forks: 9,
      openIssues: 3,
      isPrivate: false,
      htmlUrl: "https://github.com/Ashwadhaaa/Carbon",
      updatedAt: "2026-11-12T10:15:00Z",
      pushedAt: "2026-11-12T10:15:00Z",
      sizeKb: 14,
      hasToken: false,
      tokenRejected: false,
    },
    tree: fieldNotesTree.nodes,
    stats: fieldNotesTree.stats,
    graph: {
      nodes: [
        "src/app/page.tsx",
        "src/app/api/notes/route.ts",
        "src/components/NoteList.tsx",
        "src/components/TagFilter.tsx",
        "src/lib/notes-store.ts",
        "src/lib/slugify.ts",
        "tests/slugify.test.ts",
      ],
      edges: [
        { source: "src/app/page.tsx", target: "src/components/NoteList.tsx", rawSpecifier: "@/components/NoteList", language: "js-ts" },
        { source: "src/app/page.tsx", target: "src/components/TagFilter.tsx", rawSpecifier: "@/components/TagFilter", language: "js-ts" },
        { source: "src/components/NoteList.tsx", target: "src/lib/slugify.ts", rawSpecifier: "@/lib/slugify", language: "js-ts" },
        { source: "src/app/api/notes/route.ts", target: "src/lib/notes-store.ts", rawSpecifier: "@/lib/notes-store", language: "js-ts" },
        { source: "src/lib/notes-store.ts", target: "src/lib/slugify.ts", rawSpecifier: "./slugify", language: "js-ts" },
        { source: "tests/slugify.test.ts", target: "src/lib/slugify.ts", rawSpecifier: "../src/lib/slugify", language: "js-ts" },
      ],
      unresolved: [],
      scannedFiles: 8,
      skippedFiles: 2,
      capped: false,
      supportedLanguageFound: true,
    },
    coChange: {
      pairs: [
        { fileA: "src/app/api/notes/route.ts", fileB: "src/lib/notes-store.ts", coChanges: 4, changesA: 4, changesB: 5, coupling: 1, sampleCommitShas: ["a14c2f9", "b82e10a", "d09f31c"] },
        { fileA: "src/components/NoteList.tsx", fileB: "src/app/page.tsx", coChanges: 3, changesA: 4, changesB: 4, coupling: 0.75, sampleCommitShas: ["b82e10a", "c41d08e", "e77a12b"] },
        { fileA: "src/lib/slugify.ts", fileB: "tests/slugify.test.ts", coChanges: 2, changesA: 3, changesB: 2, coupling: 1, sampleCommitShas: ["91f0c3a", "e77a12b"] },
      ],
      commitsAnalyzed: 7,
      commitsSkippedLarge: 0,
      uniqueFilesTouched: 10,
      sampled: false,
      totalCommitsFetched: 7,
      note: "Cached offline demo dataset. Co-change is correlation across commits, not proof of a dependency.",
    },
    timeline: {
      sampled: false,
      totalCommitsAvailable: 5,
      detailedCommitCount: 5,
      snapshots: [
        { index: 0, sha: "91f0c3a00001", shortSha: "91f0c3a", message: "init: repo config and slug helper", authorName: "Mira Patel", date: "2026-10-04T09:12:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["README.md", "package.json", "src/lib/slugify.ts"], addedInCommit: ["README.md", "package.json", "src/lib/slugify.ts"], modifiedInCommit: [], removedInCommit: [], cumulativeFiles: ["README.md", "package.json", "src/lib/slugify.ts"], fileCount: 3 },
        { index: 1, sha: "a14c2f900002", shortSha: "a14c2f9", message: "feat: add notes store and GET/POST route", authorName: "Mira Patel", date: "2026-10-11T14:40:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["src/lib/notes-store.ts", "src/app/api/notes/route.ts"], addedInCommit: ["src/lib/notes-store.ts", "src/app/api/notes/route.ts"], modifiedInCommit: [], removedInCommit: [], cumulativeFiles: ["README.md", "package.json", "src/app/api/notes/route.ts", "src/lib/notes-store.ts", "src/lib/slugify.ts"], fileCount: 5 },
        { index: 2, sha: "b82e10a00003", shortSha: "b82e10a", message: "feat: render NoteList on home page", authorName: "Owen Brooks", date: "2026-10-19T18:05:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["src/app/layout.tsx", "src/app/page.tsx", "src/components/NoteList.tsx"], addedInCommit: ["src/app/layout.tsx", "src/app/page.tsx", "src/components/NoteList.tsx"], modifiedInCommit: [], removedInCommit: [], cumulativeFiles: ["README.md", "package.json", "src/app/api/notes/route.ts", "src/app/layout.tsx", "src/app/page.tsx", "src/components/NoteList.tsx", "src/lib/notes-store.ts", "src/lib/slugify.ts"], fileCount: 8 },
        { index: 3, sha: "c41d08e00004", shortSha: "c41d08e", message: "feat: add TagFilter control", authorName: "Owen Brooks", date: "2026-10-29T11:22:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["src/components/TagFilter.tsx", "src/app/page.tsx"], addedInCommit: ["src/components/TagFilter.tsx"], modifiedInCommit: ["src/app/page.tsx"], removedInCommit: [], cumulativeFiles: ["README.md", "package.json", "src/app/api/notes/route.ts", "src/app/layout.tsx", "src/app/page.tsx", "src/components/NoteList.tsx", "src/components/TagFilter.tsx", "src/lib/notes-store.ts", "src/lib/slugify.ts"], fileCount: 9 },
        { index: 4, sha: "e77a12b00005", shortSha: "e77a12b", message: "test: add slugify unit tests", authorName: "Mira Patel", date: "2026-11-12T10:15:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["tests/slugify.test.ts", "src/lib/slugify.ts"], addedInCommit: ["tests/slugify.test.ts"], modifiedInCommit: ["src/lib/slugify.ts"], removedInCommit: [], cumulativeFiles: ["README.md", "package.json", "src/app/api/notes/route.ts", "src/app/layout.tsx", "src/app/page.tsx", "src/components/NoteList.tsx", "src/components/TagFilter.tsx", "src/lib/notes-store.ts", "src/lib/slugify.ts", "tests/slugify.test.ts"], fileCount: 10 },
      ],
    },
    guide: {
      mode: "demo",
      modelLabel: "Cached offline demo guide",
      generatedAt: "2026-11-12T10:15:00Z",
      note: "Static cached sample for offline demo mode. All citations reference paths in the demo snapshot.",
      sections: [
        { title: "What the project does", body: "demo-atlas/field-notes is a small Markdown field-notes app using Next.js App Router and TypeScript.", citations: ["README.md", "package.json"] },
        { title: "Folder-by-folder tour", body: "src/app/ holds routes and the notes API handler; src/components/ contains the list and tag filter UI; src/lib/ stores note persistence and slug formatting; tests/ covers slugify.", citations: ["src/app/page.tsx", "src/components/NoteList.tsx", "src/lib/notes-store.ts", "tests/slugify.test.ts"] },
        { title: "How data flows for the main use case", body: "UI flow runs from src/app/page.tsx -> src/components/NoteList.tsx -> src/lib/slugify.ts. API requests flow from src/app/api/notes/route.ts -> src/lib/notes-store.ts -> src/lib/slugify.ts.", citations: ["src/app/page.tsx", "src/app/api/notes/route.ts", "src/lib/notes-store.ts", "src/lib/slugify.ts"] },
        { title: "Where to change X", body: "API payload changes usually touch both src/app/api/notes/route.ts and src/lib/notes-store.ts (coupling 1.00 across 4 co-changes).", citations: ["src/app/api/notes/route.ts", "src/lib/notes-store.ts"] },
        { title: "First good issues to try", body: "Extend tests/slugify.test.ts for accented characters or check TagFilter edge cases. Open GitHub issues are not determined in offline demo mode.", citations: ["tests/slugify.test.ts", "src/components/TagFilter.tsx"] },
      ],
    },
  },
  {
    id: "pocket-ledger-py",
    label: "Demo: Pocket Ledger (Python)",
    subtitle: "Offline cached Python CLI example — 8 files, 4 commits",
    branch: "main",
    repo: {
      owner: "demo-atlas",
      repo: "pocket-ledger",
      fullName: "demo-atlas/pocket-ledger",
      description: "Offline sample repo: personal CSV expense categorizer and monthly summary CLI in Python.",
      defaultBranch: "main",
      language: "Python",
      stars: 23,
      forks: 4,
      openIssues: 2,
      isPrivate: false,
      htmlUrl: "https://github.com/Ashwadhaaa/Carbon",
      updatedAt: "2026-10-28T16:40:00Z",
      pushedAt: "2026-10-28T16:40:00Z",
      sizeKb: 11,
      hasToken: false,
      tokenRejected: false,
    },
    tree: pocketLedgerTree.nodes,
    stats: pocketLedgerTree.stats,
    graph: {
      nodes: [
        "ledger/cli.py",
        "ledger/parser.py",
        "ledger/categories.py",
        "ledger/report.py",
        "tests/test_parser.py",
      ],
      edges: [
        { source: "ledger/cli.py", target: "ledger/parser.py", rawSpecifier: "from .parser import parse_csv", language: "python" },
        { source: "ledger/cli.py", target: "ledger/report.py", rawSpecifier: "from .report import format_summary", language: "python" },
        { source: "ledger/parser.py", target: "ledger/categories.py", rawSpecifier: "from .categories import classify", language: "python" },
        { source: "ledger/report.py", target: "ledger/categories.py", rawSpecifier: "from .categories import LABELS", language: "python" },
        { source: "tests/test_parser.py", target: "ledger/parser.py", rawSpecifier: "from ledger.parser import parse_csv", language: "python" },
      ],
      unresolved: [],
      scannedFiles: 6,
      skippedFiles: 2,
      capped: false,
      supportedLanguageFound: true,
    },
    coChange: {
      pairs: [
        { fileA: "ledger/categories.py", fileB: "ledger/parser.py", coChanges: 3, changesA: 3, changesB: 4, coupling: 1, sampleCommitShas: ["2c9b41e", "6a0d17f", "8f3e92a"] },
        { fileA: "ledger/cli.py", fileB: "ledger/report.py", coChanges: 2, changesA: 3, changesB: 2, coupling: 1, sampleCommitShas: ["6a0d17f", "8f3e92a"] },
      ],
      commitsAnalyzed: 4,
      commitsSkippedLarge: 0,
      uniqueFilesTouched: 8,
      sampled: false,
      totalCommitsFetched: 4,
      note: "Cached offline demo dataset. Co-change is correlation across commits, not proof of a dependency.",
    },
    timeline: {
      sampled: false,
      totalCommitsAvailable: 4,
      detailedCommitCount: 4,
      snapshots: [
        { index: 0, sha: "1a7d20b00001", shortSha: "1a7d20b", message: "init: pyproject and package root", authorName: "Kieran Nair", date: "2026-09-14T08:15:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["README.md", "pyproject.toml", "ledger/__init__.py"], addedInCommit: ["README.md", "pyproject.toml", "ledger/__init__.py"], modifiedInCommit: [], removedInCommit: [], cumulativeFiles: ["README.md", "ledger/__init__.py", "pyproject.toml"], fileCount: 3 },
        { index: 1, sha: "2c9b41e00002", shortSha: "2c9b41e", message: "feat: CSV parser and category rules", authorName: "Kieran Nair", date: "2026-09-22T19:02:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["ledger/parser.py", "ledger/categories.py"], addedInCommit: ["ledger/parser.py", "ledger/categories.py"], modifiedInCommit: [], removedInCommit: [], cumulativeFiles: ["README.md", "ledger/__init__.py", "ledger/categories.py", "ledger/parser.py", "pyproject.toml"], fileCount: 5 },
        { index: 2, sha: "6a0d17f00003", shortSha: "6a0d17f", message: "feat: add CLI entry and summary report", authorName: "Priya Rao", date: "2026-10-08T13:30:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["ledger/cli.py", "ledger/report.py", "ledger/parser.py", "ledger/categories.py"], addedInCommit: ["ledger/cli.py", "ledger/report.py"], modifiedInCommit: ["ledger/parser.py", "ledger/categories.py"], removedInCommit: [], cumulativeFiles: ["README.md", "ledger/__init__.py", "ledger/categories.py", "ledger/cli.py", "ledger/parser.py", "ledger/report.py", "pyproject.toml"], fileCount: 7 },
        { index: 3, sha: "8f3e92a00004", shortSha: "8f3e92a", message: "test: cover parser category matching", authorName: "Priya Rao", date: "2026-10-28T16:40:00Z", htmlUrl: "https://github.com/Ashwadhaaa/Carbon", filesInCommit: ["tests/test_parser.py", "ledger/categories.py", "ledger/cli.py", "ledger/report.py"], addedInCommit: ["tests/test_parser.py"], modifiedInCommit: ["ledger/categories.py", "ledger/cli.py", "ledger/report.py"], removedInCommit: [], cumulativeFiles: ["README.md", "ledger/__init__.py", "ledger/categories.py", "ledger/cli.py", "ledger/parser.py", "ledger/report.py", "pyproject.toml", "tests/test_parser.py"], fileCount: 8 },
      ],
    },
    guide: {
      mode: "demo",
      modelLabel: "Cached offline demo guide",
      generatedAt: "2026-10-28T16:40:00Z",
      note: "Static cached sample for offline demo mode. All citations reference paths in the demo snapshot.",
      sections: [
        { title: "What the project does", body: "demo-atlas/pocket-ledger is a Python CLI that parses bank CSV exports, assigns categories, and prints monthly summaries.", citations: ["README.md", "pyproject.toml"] },
        { title: "Folder-by-folder tour", body: "ledger/ contains CLI entry, CSV parser, category rules, and reporting; tests/ contains parser checks.", citations: ["ledger/cli.py", "ledger/parser.py", "ledger/categories.py", "ledger/report.py", "tests/test_parser.py"] },
        { title: "How data flows for the main use case", body: "ledger/cli.py -> ledger/parser.py -> ledger/categories.py, and ledger/cli.py -> ledger/report.py -> ledger/categories.py.", citations: ["ledger/cli.py", "ledger/parser.py", "ledger/categories.py", "ledger/report.py"] },
        { title: "Where to change X", body: "Category keyword changes frequently touch both ledger/categories.py and ledger/parser.py (coupling 1.00).", citations: ["ledger/categories.py", "ledger/parser.py"] },
        { title: "First good issues to try", body: "Add edge-case rows to tests/test_parser.py. Live GitHub issue recommendations are not determined in offline demo mode.", citations: ["tests/test_parser.py"] },
      ],
    },
  },
];
