export interface CommitWithFiles {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string | null;
  date: string;
  htmlUrl: string;
  files: Array<{
    path: string;
    status: "added" | "modified" | "removed" | "renamed" | string;
    additions?: number;
    deletions?: number;
  }>;
}

export interface CoChangePair {
  fileA: string;
  fileB: string;
  coChanges: number;
  changesA: number;
  changesB: number;
  /** Heuristic coupling score = coChanges / min(changesA, changesB). */
  coupling: number;
  sampleCommitShas: string[];
}

export interface CoChangeAnalysis {
  pairs: CoChangePair[];
  commitsAnalyzed: number;
  commitsSkippedLarge: number;
  uniqueFilesTouched: number;
  sampled: boolean;
  totalCommitsFetched: number;
  note: string;
}

/**
 * Computes co-change coupling across commits.
 * Formula: coupling = coChanges / min(changesA, changesB)
 * Commits touching more than `maxFilesPerCommit` files (e.g. giant formatter
 * sweeps or initial imports) are skipped so they don't drown real signals.
 */
export function computeCoChanges(
  commits: CommitWithFiles[],
  options?: {
    topN?: number;
    minCoChanges?: number;
    maxFilesPerCommit?: number;
    totalCommitsFetched?: number;
    sampled?: boolean;
  },
): CoChangeAnalysis {
  const topN = options?.topN ?? 15;
  const minCoChanges = options?.minCoChanges ?? 2;
  const maxFilesPerCommit = options?.maxFilesPerCommit ?? 40;
  const totalCommitsFetched = options?.totalCommitsFetched ?? commits.length;
  const sampled = options?.sampled ?? commits.length < totalCommitsFetched;

  const fileChanges = new Map<string, number>();
  const pairCounts = new Map<string, { count: number; shas: string[] }>();
  let commitsSkippedLarge = 0;

  for (const commit of commits) {
    const uniquePaths = Array.from(
      new Set(
        commit.files
          .filter((f) => f.status !== "removed")
          .map((f) => f.path)
          .filter(Boolean),
      ),
    );

    if (uniquePaths.length === 0) continue;

    for (const p of uniquePaths) {
      fileChanges.set(p, (fileChanges.get(p) ?? 0) + 1);
    }

    if (uniquePaths.length > maxFilesPerCommit) {
      commitsSkippedLarge += 1;
      continue;
    }

    const sorted = [...uniquePaths].sort();
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        const key = `${sorted[i]}|||${sorted[j]}`;
        let entry = pairCounts.get(key);
        if (!entry) {
          entry = { count: 0, shas: [] };
          pairCounts.set(key, entry);
        }
        entry.count += 1;
        if (entry.shas.length < 3) {
          entry.shas.push(commit.sha.slice(0, 7));
        }
      }
    }
  }

  const pairs: CoChangePair[] = [];
  for (const [key, entry] of pairCounts.entries()) {
    if (entry.count < minCoChanges) continue;
    const [fileA, fileB] = key.split("|||");
    const changesA = fileChanges.get(fileA) ?? entry.count;
    const changesB = fileChanges.get(fileB) ?? entry.count;
    const denom = Math.min(changesA, changesB);
    const coupling = denom > 0 ? Math.min(1, entry.count / denom) : 0;

    pairs.push({
      fileA,
      fileB,
      coChanges: entry.count,
      changesA,
      changesB,
      coupling: Math.round(coupling * 100) / 100,
      sampleCommitShas: entry.shas,
    });
  }

  pairs.sort((a, b) => {
    if (b.coupling !== a.coupling) return b.coupling - a.coupling;
    if (b.coChanges !== a.coChanges) return b.coChanges - a.coChanges;
    return `${a.fileA}:${a.fileB}`.localeCompare(`${b.fileA}:${b.fileB}`);
  });

  // Fallback for tiny/new repos (e.g. only 1-2 commits) so the user sees honest pairs
  if (pairs.length === 0 && minCoChanges > 1 && commits.length > 0 && commits.length <= 5) {
    return computeCoChanges(commits, {
      ...options,
      minCoChanges: 1,
      topN,
      totalCommitsFetched,
      sampled,
    });
  }

  return {
    pairs: pairs.slice(0, topN),
    commitsAnalyzed: commits.length,
    commitsSkippedLarge,
    uniqueFilesTouched: fileChanges.size,
    sampled,
    totalCommitsFetched,
    note:
      "Co-change is statistical correlation across commits, not proof of a code dependency. " +
      `Bulk commits touching more than ${maxFilesPerCommit} files were excluded from pair scoring.`,
  };
}
