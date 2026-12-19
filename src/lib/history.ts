import type { CommitWithFiles } from "./co-change.ts";

export interface HistorySnapshot {
  index: number;
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  date: string;
  htmlUrl: string;
  filesInCommit: string[];
  addedInCommit: string[];
  modifiedInCommit: string[];
  removedInCommit: string[];
  cumulativeFiles: string[];
  fileCount: number;
}

export interface HistoryTimeline {
  snapshots: HistorySnapshot[];
  sampled: boolean;
  totalCommitsAvailable: number;
  detailedCommitCount: number;
}

/**
 * Evenly samples up to `maxCount` items while preserving the first and last
 * elements so the timeline always spans the full fetched window.
 */
export function sampleEvenly<T>(items: T[], maxCount: number): {
  sampledItems: T[];
  wasSampled: boolean;
} {
  if (items.length <= maxCount) {
    return { sampledItems: items, wasSampled: false };
  }
  const result: T[] = [];
  const step = (items.length - 1) / (maxCount - 1);
  for (let i = 0; i < maxCount; i += 1) {
    const idx = Math.round(i * step);
    result.push(items[idx]);
  }
  return { sampledItems: result, wasSampled: true };
}

/**
 * Converts commits (newest-first or oldest-first) into chronological snapshots
 * showing how the file set grew from earliest commit to latest.
 */
export function buildHistoryTimeline(
  commitsWithFiles: CommitWithFiles[],
  totalCommitsAvailable: number,
  sampled: boolean,
): HistoryTimeline {
  const chronological = [...commitsWithFiles].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const presentFiles = new Set<string>();
  const snapshots: HistorySnapshot[] = chronological.map((commit, idx) => {
    const addedInCommit: string[] = [];
    const modifiedInCommit: string[] = [];
    const removedInCommit: string[] = [];

    for (const file of commit.files) {
      if (file.status === "removed") {
        removedInCommit.push(file.path);
        presentFiles.delete(file.path);
      } else if (file.status === "added") {
        addedInCommit.push(file.path);
        presentFiles.add(file.path);
      } else {
        modifiedInCommit.push(file.path);
        presentFiles.add(file.path);
      }
    }

    const cumulativeFiles = Array.from(presentFiles).sort();
    return {
      index: idx,
      sha: commit.sha,
      shortSha: commit.sha.slice(0, 7),
      message: commit.message,
      authorName: commit.authorName,
      date: commit.date,
      htmlUrl: commit.htmlUrl,
      filesInCommit: commit.files.map((f) => f.path),
      addedInCommit,
      modifiedInCommit,
      removedInCommit,
      cumulativeFiles,
      fileCount: cumulativeFiles.length,
    };
  });

  return {
    snapshots,
    sampled,
    totalCommitsAvailable,
    detailedCommitCount: chronological.length,
  };
}
