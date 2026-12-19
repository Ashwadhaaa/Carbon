import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface GitCommitEntry {
  hash: string;
  date: string;
  subject: string;
  trailer: string;
}

function readBuildLog(): string {
  try {
    return fs.readFileSync(path.join(process.cwd(), "BUILD_LOG.md"), "utf-8");
  } catch {
    return "BUILD_LOG.md could not be read from disk.";
  }
}

function readGitHistory(): { commits: GitCommitEntry[]; available: boolean } {
  const candidates = [
    "git",
    "C:\\Program Files\\Git\\cmd\\git.exe",
  ];
  for (const bin of candidates) {
    try {
      const raw = execFileSync(
        bin,
        ["log", "-n", "30", "--format=%h|%ad|%s|%(trailers:key=AI-Assisted,valueonly)", "--date=short"],
        { cwd: process.cwd(), encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
      );
      const commits = raw
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [hash = "", date = "", subject = "", trailer = ""] = line.split("|");
          return { hash, date, subject, trailer: trailer.trim() };
        });
      return { commits, available: true };
    } catch {
      continue;
    }
  }
  return { commits: [], available: false };
}

const KEY_PROMPTS = [
  "Build Carbon (Time Machine) in small slices under the Build Transparency Protocol.",
  "Write a 6-line DESIGN_BRIEF.md committing to archival drafting-table cartography before writing UI code.",
  "Fix rejected GITHUB_TOKEN handling so public repos still load, then build the file tree view.",
  "Make the dependency map show directional chains (this -> this -> this -> that) and chronological evolution.",
  "Finish Steps 3-10: import parser, React Flow map, co-change pairs, time slider, grounded guide, offline demos, /how-it-was-built, tests, and README.",
];

const LIMITATIONS = [
  "Import parsing uses regex heuristics for JS/TS and Python only; dynamic requires, computed paths, and other languages appear as tree-only or unresolved.",
  "Co-change coupling is statistical correlation across commits, not proof of a runtime dependency. Large bulk commits (>40 files) are excluded.",
  "To respect GitHub's unauthenticated 60 req/hr limit, import parsing caps scanned files and history analysis samples up to 30 detailed commits by default.",
  "Without LLM_API_KEY in .env, the onboarding guide falls back to a deterministic grounded summary built strictly from fetched paths and edges.",
  "No database is used: client-side session caching and two offline demo snapshots keep repeated inspections fast without persistence across deployments.",
];

export default function HowItWasBuiltPage() {
  const buildLog = readBuildLog();
  const gitHistory = readGitHistory();

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 md:px-12 md:py-12">
      <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ink pb-4">
        <div className="flex items-baseline gap-3">
          <Link
            href="/"
            className="font-mono text-xs uppercase tracking-[0.16em] text-vermilion hover:underline"
          >
            &larr; Carbon
          </Link>
          <span className="text-sm font-medium text-ink">How it was built</span>
        </div>
        <a
          href="https://github.com/Ashwadhaaa/Carbon"
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs text-graphite underline decoration-ink/30 underline-offset-4 hover:text-ink"
        >
          Ashwadhaaa/Carbon
        </a>
      </header>

      <main className="mt-10">
        <h1 className="font-display text-4xl font-medium leading-[1.06] tracking-tight text-ink sm:text-5xl">
          Build transparency ledger.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-graphite">
          This page reads <code className="font-mono text-ink">BUILD_LOG.md</code>{" "}
          and the local <code className="font-mono text-ink">git log</code> directly
          from disk so you can inspect every step, commit, and known shortcut.
        </p>

        {/* Disclosure badge */}
        <div className="mt-6 border border-ink bg-vellum/45 p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Self-reported disclosure (not measured)
          </p>
          <p className="mt-1.5 text-sm font-medium text-ink">
            Vibe-coded with Antigravity (Gemini Helium), human-reviewed
          </p>
          <p className="mt-1 text-xs text-graphite">
            Self-declared split: AI generated ~85% of the scaffold, parsers, and UI
            components; human directed requirements, approved the design brief,
            linked the GitHub remote, caught the token error, and reviewed each
            step (~15%). Estimate only, not measured by tooling.
          </p>
        </div>

        {/* Git commit timeline */}
        <section className="mt-10 border-t border-ink pt-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Timeline
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">
            Git commit history
          </h2>

          {gitHistory.available && gitHistory.commits.length > 0 ? (
            <div className="mt-4 overflow-x-auto border border-ink/30">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-ink/30 bg-vellum/50 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                    <th className="py-2 pl-3 pr-2">Date</th>
                    <th className="py-2 px-2">Commit</th>
                    <th className="py-2 px-2">Summary</th>
                    <th className="hidden py-2 pl-2 pr-3 sm:table-cell">AI-Assisted</th>
                  </tr>
                </thead>
                <tbody>
                  {gitHistory.commits.map((c) => (
                    <tr
                      key={c.hash}
                      className="border-b border-ink/10 last:border-b-0 hover:bg-vellum/30"
                    >
                      <td className="whitespace-nowrap py-2 pl-3 pr-2 font-mono text-graphite tabular-nums">
                        {c.date}
                      </td>
                      <td className="py-2 px-2 font-mono text-vermilion">
                        {c.hash}
                      </td>
                      <td className="py-2 px-2 text-ink">{c.subject}</td>
                      <td className="hidden py-2 pl-2 pr-3 font-mono text-[10px] text-graphite sm:table-cell">
                        {c.trailer || "unknown"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-xs text-graphite">
              Git history could not be read in this runtime environment (for example
              a serverless host without `.git`). See the raw build log below.
            </p>
          )}
        </section>

        {/* Key prompts */}
        <section className="mt-10 border-t border-ink pt-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Key prompts
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">
            Direction given during the build
          </h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink/90">
            {KEY_PROMPTS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </section>

        {/* Known limitations */}
        <section className="mt-10 border-t border-ink pt-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Known limitations and shortcuts
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">
            What this tool does not claim to do
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink/90">
            {LIMITATIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Raw BUILD_LOG.md */}
        <section className="mt-10 border-t border-ink pt-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Raw log
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">
            BUILD_LOG.md
          </h2>
          <pre className="mt-4 max-h-[520px] overflow-auto border border-ink/30 bg-vellum/25 p-4 font-mono text-[11px] leading-relaxed text-ink whitespace-pre-wrap">
            {buildLog}
          </pre>
        </section>
      </main>
    </div>
  );
}
