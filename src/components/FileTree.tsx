"use client";

import { useMemo, useState } from "react";
import type { FileTreeNode, FileTreeStats } from "@/lib/file-tree";

interface FileTreeProps {
  nodes: FileTreeNode[];
  stats: FileTreeStats;
  repoHtmlUrl: string;
  branch: string;
  truncated: boolean;
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function collectAllDirPaths(nodes: FileTreeNode[], out = new Set<string>()): Set<string> {
  for (const node of nodes) {
    if (node.type === "dir") {
      out.add(node.path);
      collectAllDirPaths(node.children, out);
    }
  }
  return out;
}

function filterTree(nodes: FileTreeNode[], query: string): FileTreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const result: FileTreeNode[] = [];
  for (const node of nodes) {
    if (node.type === "file") {
      if (node.path.toLowerCase().includes(q)) {
        result.push(node);
      }
      continue;
    }
    const filteredChildren = filterTree(node.children, q);
    if (filteredChildren.length > 0 || node.name.toLowerCase().includes(q)) {
      result.push({
        ...node,
        children: filteredChildren.length > 0 ? filteredChildren : node.children,
      });
    }
  }
  return result;
}

function TreeRow({
  node,
  depth,
  expanded,
  onToggleDir,
  selectedPath,
  onSelectFile,
  forceExpand,
}: {
  node: FileTreeNode;
  depth: number;
  expanded: Set<string>;
  onToggleDir: (path: string) => void;
  selectedPath: string | null;
  onSelectFile: (node: FileTreeNode) => void;
  forceExpand: boolean;
}) {
  const isDir = node.type === "dir";
  const isOpen = isDir && (forceExpand || expanded.has(node.path));
  const isSelected = !isDir && selectedPath === node.path;
  const paddingLeft = 10 + depth * 16;

  return (
    <li>
      <button
        type="button"
        onClick={() => (isDir ? onToggleDir(node.path) : onSelectFile(node))}
        style={{ paddingLeft }}
        className={`flex w-full items-center justify-between gap-2 border-b border-ink/10 py-1.5 pr-3 text-left text-xs transition ${
          isSelected
            ? "bg-vellum font-medium text-ink"
            : "hover:bg-vellum/50 text-ink"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {isDir ? (
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
              className={`shrink-0 text-graphite transition-transform ${
                isOpen ? "rotate-90" : ""
              }`}
            >
              <path d="M6 3l5 5-5 5" />
            </svg>
          ) : (
            <span
              aria-hidden="true"
              className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                node.graphLanguage ? "bg-vermilion" : "bg-ink/30"
              }`}
            />
          )}
          <span
            className={`truncate font-mono ${
              isDir ? "font-medium text-ink" : "text-ink/90"
            }`}
          >
            {node.name}
            {isDir ? "/" : ""}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-graphite tabular-nums">
          {isDir ? (
            <span>{node.fileCount}</span>
          ) : (
            <>
              {node.graphLanguage && (
                <span className="text-vermilion">
                  {node.graphLanguage === "js-ts" ? "js/ts" : "py"}
                </span>
              )}
              <span className="hidden w-14 text-right sm:inline">
                {formatBytes(node.size)}
              </span>
            </>
          )}
        </span>
      </button>

      {isDir && isOpen && node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <TreeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggleDir={onToggleDir}
              selectedPath={selectedPath}
              onSelectFile={onSelectFile}
              forceExpand={forceExpand}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function FileTree({
  nodes,
  stats,
  repoHtmlUrl,
  branch,
  truncated,
}: FileTreeProps) {
  const [query, setQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<FileTreeNode | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const node of nodes) {
      if (node.type === "dir" && (node.name === "src" || node.name === "app" || node.name === "lib")) {
        initial.add(node.path);
      }
    }
    return initial;
  });

  const filteredNodes = useMemo(() => filterTree(nodes, query), [nodes, query]);
  const isFiltering = query.trim().length > 0;

  function toggleDir(path: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }

  function expandAll() {
    setExpanded(collectAllDirPaths(nodes));
  }

  function collapseAll() {
    setExpanded(new Set());
  }

  const onlyOtherLanguages =
    stats.totalFiles > 0 && stats.supportedGraphCount === 0;

  return (
    <section className="mt-10 border-t border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            File tree
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink">
            {stats.totalFiles.toLocaleString()} files across{" "}
            {stats.totalDirs.toLocaleString()} folders
          </h3>
          <p className="mt-1 text-xs text-graphite">
            Every file on the table — click any row to inspect its size,
            language, and jump straight to GitHub.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] text-graphite tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
            {stats.supportedGraphCount} import-parseable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-ink/30" />
            {stats.otherFileCount} tree-only
          </span>
        </div>
      </div>

      {/* Explicit language scope note */}
      {onlyOtherLanguages ? (
        <p className="mt-3 border-l-2 border-ink/40 bg-vellum/50 px-3.5 py-2 text-xs text-ink">
          No JS/TS or Python files were found in this repository. Import graph
          parsing supports JS/TS and Python only, so this repo is displayed as a
          file tree.
        </p>
      ) : (
        stats.otherFileCount > 0 && (
          <p className="mt-3 text-xs text-graphite">
            Dots in vermilion mark JS/TS ({stats.jsTsCount}) and Python (
            {stats.pythonCount}) files eligible for import-graph parsing. Other
            languages ({stats.otherFileCount} files) appear in the tree only.
          </p>
        )
      )}

      {truncated && (
        <p className="mt-3 border-l-2 border-vermilion bg-vellum/60 px-3.5 py-2 text-xs text-ink">
          GitHub truncated this tree because the repository is very large. Only
          the returned subset is shown.
        </p>
      )}

      {/* Top extensions bar */}
      {stats.topExtensions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-graphite tabular-nums">
          {stats.topExtensions.map((item) => (
            <span key={item.ext}>
              <span className="text-ink">{item.ext}</span> {item.count}
            </span>
          ))}
        </div>
      )}

      {/* Filter & fold controls */}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label htmlFor="tree-filter" className="sr-only">
          Filter file tree
        </label>
        <input
          id="tree-filter"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter paths (e.g. routes, utils, .py)"
          className="min-w-0 flex-1 border border-ink/40 bg-paper px-3 py-1.5 font-mono text-xs text-ink placeholder:text-graphite/60 focus:border-vermilion focus:bg-vellum/30 focus:outline-none sm:max-w-sm"
        />
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <button
            type="button"
            onClick={expandAll}
            className="text-graphite underline decoration-ink/25 underline-offset-4 transition hover:text-ink"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="text-graphite underline decoration-ink/25 underline-offset-4 transition hover:text-ink"
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Tree container + selected file strip */}
      <div className="mt-3 grid grid-cols-1 border border-ink/30 bg-paper/70 lg:grid-cols-12">
        <div className="max-h-[460px] overflow-y-auto lg:col-span-8 lg:border-r lg:border-ink/20">
          {filteredNodes.length === 0 ? (
            <p className="px-4 py-8 text-center font-mono text-xs text-graphite">
              No paths match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul>
              {filteredNodes.map((node) => (
                <TreeRow
                  key={node.path}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  onToggleDir={toggleDir}
                  selectedPath={selectedFile?.path ?? null}
                  onSelectFile={setSelectedFile}
                  forceExpand={isFiltering}
                />
              ))}
            </ul>
          )}
        </div>

        <aside className="border-t border-ink/20 bg-vellum/30 p-4 lg:col-span-4 lg:border-t-0">
          {selectedFile ? (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion">
                Selected file
              </p>
              <p className="mt-1.5 break-all font-mono text-xs font-medium text-ink">
                {selectedFile.path}
              </p>
              <dl className="mt-4 space-y-2 border-t border-ink/15 pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-graphite">Size</dt>
                  <dd className="font-mono text-ink tabular-nums">
                    {formatBytes(selectedFile.size)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-graphite">Extension</dt>
                  <dd className="font-mono text-ink">
                    {selectedFile.extension ? `.${selectedFile.extension}` : "none"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-graphite">Import graph</dt>
                  <dd
                    className={
                      selectedFile.graphLanguage
                        ? "font-medium text-vermilion"
                        : "text-graphite"
                    }
                  >
                    {selectedFile.graphLanguage === "js-ts"
                      ? "JS/TS supported"
                      : selectedFile.graphLanguage === "python"
                        ? "Python supported"
                        : "Tree only"}
                  </dd>
                </div>
              </dl>
              <a
                href={`${repoHtmlUrl}/blob/${encodeURIComponent(branch)}/${selectedFile.path
                  .split("/")
                  .map(encodeURIComponent)
                  .join("/")}`}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 border border-ink px-3 py-1.5 font-mono text-[11px] text-ink transition hover:border-vermilion hover:bg-vermilion hover:text-paper"
              >
                Open on GitHub
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M5 11L11 5M6 5h5v5" />
                </svg>
              </a>
            </div>
          ) : (
            <div className="py-4">
              <p className="font-display text-base italic text-graphite">
                Pick a file from the tree.
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-graphite">
                File size, extension, parser eligibility, and a direct link to
                GitHub appear here.
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
