"use client";

import { useEffect, useState } from "react";
import type { HistoryTimeline } from "@/lib/history";

interface TimeSliderProps {
  timeline: HistoryTimeline;
  value: number;
  onChange: (index: number) => void;
}

function formatCommitDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getChapterCaption(
  index: number,
  total: number,
  addedCount: number,
  modifiedCount: number,
  removedCount: number,
  fileCount: number,
): { tag: string; line: string } {
  if (total <= 1) {
    return {
      tag: "Day one",
      line: "This is where the billion-dollar idea started. Every great repo begins with commit one.",
    };
  }
  const progress = index / (total - 1);
  if (index === 0) {
    return {
      tag: "Day one",
      line: "This is where the billion-dollar idea started.",
    };
  }
  if (index === total - 1) {
    return {
      tag: "Present day",
      line: `Where it stands now — ${fileCount.toLocaleString()} files standing on the shoulders of everything before it.`,
    };
  }
  if (removedCount > 0 && removedCount >= addedCount) {
    return {
      tag: "Plot twist",
      line: `Trimming the dead weight (${removedCount} removed). Real shipping means deleting code too.`,
    };
  }
  if (addedCount >= 5) {
    return {
      tag: "Big leap",
      line: `${addedCount} new files landed at once — the blueprint just got real.`,
    };
  }
  if (progress < 0.35) {
    return {
      tag: "Early days",
      line: "Still rough around the edges, laying the foundation one file at a time.",
    };
  }
  if (progress < 0.7) {
    return {
      tag: "Momentum",
      line: `${modifiedCount} ${modifiedCount === 1 ? "file" : "files"} sharpened in this step — the pieces are locking together.`,
    };
  }
  return {
    tag: "Dialed in",
    line: "Polishing the shape before the next big push.",
  };
}

export default function TimeSlider({
  timeline,
  value,
  onChange,
}: TimeSliderProps) {
  const [playing, setPlaying] = useState(false);
  const snapshots = timeline.snapshots;
  const maxIndex = Math.max(0, snapshots.length - 1);
  const safeIndex = Math.min(Math.max(0, value), maxIndex);
  const current = snapshots[safeIndex];

  useEffect(() => {
    if (!playing || snapshots.length <= 1) return;
    const timer = window.setInterval(() => {
      if (safeIndex >= maxIndex) {
        setPlaying(false);
        return;
      }
      onChange(safeIndex + 1);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, safeIndex, maxIndex, snapshots.length, onChange]);

  if (!current) {
    return null;
  }

  return (
    <section className="mt-12 border-t border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Time slider
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink">
            Watch the repository take shape
          </h3>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] text-graphite tabular-nums">
          <span>
            Commit {safeIndex + 1} / {snapshots.length}
          </span>
          {timeline.sampled && (
            <span className="border border-vermilion/60 px-2 py-0.5 text-vermilion">
              Sampled ({timeline.detailedCommitCount} of{" "}
              {timeline.totalCommitsAvailable})
            </span>
          )}
        </div>
      </div>

      {/* Controls + slider */}
      <div className="mt-5 border border-ink/30 bg-vellum/30 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (safeIndex >= maxIndex && !playing) {
                onChange(0);
              }
              setPlaying((p) => !p);
            }}
            disabled={snapshots.length <= 1}
            className="inline-flex shrink-0 items-center gap-1.5 border border-ink bg-ink px-3.5 py-1.5 font-mono text-[11px] text-paper transition hover:border-vermilion hover:bg-vermilion disabled:opacity-40"
          >
            {playing ? "Pause" : "Play history"}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              onChange(Math.max(0, safeIndex - 1));
            }}
            disabled={safeIndex === 0}
            className="border border-ink/40 px-2.5 py-1.5 font-mono text-[11px] text-ink transition hover:bg-vellum disabled:opacity-35"
            aria-label="Previous commit"
          >
            &larr; Prev
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              onChange(Math.min(maxIndex, safeIndex + 1));
            }}
            disabled={safeIndex >= maxIndex}
            className="border border-ink/40 px-2.5 py-1.5 font-mono text-[11px] text-ink transition hover:bg-vellum disabled:opacity-35"
            aria-label="Next commit"
          >
            Next &rarr;
          </button>

          <label htmlFor="history-scrubber" className="sr-only">
            Scrub commit history
          </label>
          <input
            id="history-scrubber"
            type="range"
            min={0}
            max={maxIndex}
            value={safeIndex}
            onChange={(e) => {
              setPlaying(false);
              onChange(Number(e.target.value));
            }}
            className="min-w-[160px] flex-1 cursor-pointer accent-[#FF3B1F]"
          />
        </div>

        {/* Commit progression chain strip (this -> this -> this) */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink/15 pt-3 font-mono text-[10px]">
          {snapshots.slice(Math.max(0, safeIndex - 2), safeIndex + 3).map((snap, idx, arr) => {
            const isActive = snap.index === safeIndex;
            return (
              <span key={snap.sha} className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    onChange(snap.index);
                  }}
                  className={`border px-2 py-0.5 transition ${
                    isActive
                      ? "border-vermilion bg-vermilion text-paper"
                      : "border-ink/25 bg-paper text-ink hover:border-ink"
                  }`}
                >
                  {snap.shortSha}
                </button>
                {idx < arr.length - 1 && (
                  <span className="text-graphite" aria-hidden="true">
                    &rarr;
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {/* Active commit detail */}
        <div className="mt-4 border-t border-ink/15 pt-4">
          {(() => {
            const chapter = getChapterCaption(
              safeIndex,
              snapshots.length,
              current.addedInCommit.length,
              current.modifiedInCommit.length,
              current.removedInCommit.length,
              current.fileCount,
            );
            return (
              <p className="mb-3 border-l-2 border-vermilion bg-vellum/60 px-3 py-2 font-display text-sm italic text-ink">
                <span className="mr-2 not-italic font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-vermilion">
                  {chapter.tag}
                </span>
                {chapter.line}
              </p>
            );
          })()}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <a
              href={current.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs font-medium text-vermilion underline decoration-vermilion/40 underline-offset-4 hover:decoration-vermilion"
            >
              {current.shortSha}
              {safeIndex === 0
                ? " · origin"
                : safeIndex === maxIndex && snapshots.length > 1
                  ? " · latest"
                  : ""}
            </a>
            <span className="font-mono text-[11px] text-graphite tabular-nums">
              {formatCommitDate(current.date)} &middot; {current.authorName}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">
            {current.message || "(no commit message)"}
          </p>

          <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                Added ({current.addedInCommit.length})
              </span>
              <p className="mt-1 truncate font-mono text-[11px] text-ink">
                {current.addedInCommit.slice(0, 3).join(", ") || "—"}
                {current.addedInCommit.length > 3
                  ? ` +${current.addedInCommit.length - 3}`
                  : ""}
              </p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                Modified ({current.modifiedInCommit.length})
              </span>
              <p className="mt-1 truncate font-mono text-[11px] text-ink">
                {current.modifiedInCommit.slice(0, 3).join(", ") || "—"}
                {current.modifiedInCommit.length > 3
                  ? ` +${current.modifiedInCommit.length - 3}`
                  : ""}
              </p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
                Visible files
              </span>
              <p className="mt-1 font-mono text-[11px] font-medium text-ink tabular-nums">
                {current.fileCount} files present by this commit
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
