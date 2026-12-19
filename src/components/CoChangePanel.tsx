"use client";

import type { CoChangeAnalysis } from "@/lib/co-change";

interface CoChangePanelProps {
  analysis: CoChangeAnalysis;
  partialDueToRateLimit?: boolean;
}

export default function CoChangePanel({
  analysis,
  partialDueToRateLimit = false,
}: CoChangePanelProps) {
  return (
    <section className="mt-12 border-t border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Co-change analysis
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink">
            Files that move together most often
          </h3>
        </div>
        <p className="font-mono text-[11px] text-graphite tabular-nums">
          {analysis.commitsAnalyzed} commits inspected
          {analysis.sampled ? ` (sampled from ${analysis.totalCommitsFetched})` : ""}
        </p>
      </div>

      <p className="mt-2.5 border-l-2 border-ink/40 bg-vellum/45 px-3.5 py-2 text-xs leading-relaxed text-ink">
        <strong className="font-medium">Heuristic note:</strong>{" "}
        {analysis.note} Formula:{" "}
        <code className="font-mono">co-changes / min(changesA, changesB)</code>.
      </p>

      {analysis.pairs.length > 0 && (
        <p className="mt-3 border-l-2 border-vermilion bg-vellum/60 px-3 py-2 font-display text-sm italic text-ink">
          <span className="mr-2 not-italic font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-vermilion">
            Frequent flyers
          </span>
          Touch{" "}
          <code className="not-italic font-mono text-xs text-ink">
            {analysis.pairs[0].fileA}
          </code>{" "}
          and you&apos;ll probably end up editing{" "}
          <code className="not-italic font-mono text-xs text-ink">
            {analysis.pairs[0].fileB}
          </code>{" "}
          too ({analysis.pairs[0].coChanges} times together).
        </p>
      )}

      {partialDueToRateLimit && (
        <p className="mt-2 border-l-2 border-vermilion bg-vellum/60 px-3.5 py-2 text-xs text-ink">
          GitHub rate limit was reached mid-analysis, so scores are based on the{" "}
          {analysis.commitsAnalyzed} commits fetched before the limit.
        </p>
      )}

      {analysis.pairs.length === 0 ? (
        <p className="mt-5 border border-dashed border-ink/30 px-4 py-6 text-center font-mono text-xs text-graphite">
          No file pairs changed together often enough inside the sampled commits.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto border border-ink/30">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink/30 bg-vellum/50 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                <th className="py-2.5 pl-3 pr-2">#</th>
                <th className="py-2.5 px-2">File A</th>
                <th className="py-2.5 px-2">File B</th>
                <th className="py-2.5 px-2 text-right">Co-changes</th>
                <th className="py-2.5 px-2 text-right">Coupling</th>
                <th className="hidden py-2.5 pl-2 pr-3 sm:table-cell">Commits</th>
              </tr>
            </thead>
            <tbody>
              {analysis.pairs.map((pair, idx) => (
                <tr
                  key={`${pair.fileA}|||${pair.fileB}`}
                  className="border-b border-ink/10 last:border-b-0 hover:bg-vellum/35"
                >
                  <td className="py-2 pl-3 pr-2 font-mono text-graphite tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="max-w-[220px] truncate py-2 px-2 font-mono text-ink" title={pair.fileA}>
                    {pair.fileA}
                  </td>
                  <td className="max-w-[220px] truncate py-2 px-2 font-mono text-ink" title={pair.fileB}>
                    {pair.fileB}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-graphite tabular-nums">
                    {pair.coChanges}
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-medium text-vermilion tabular-nums">
                    {pair.coupling.toFixed(2)}
                  </td>
                  <td className="hidden py-2 pl-2 pr-3 font-mono text-[10px] text-graphite sm:table-cell">
                    {pair.sampleCommitShas.join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
