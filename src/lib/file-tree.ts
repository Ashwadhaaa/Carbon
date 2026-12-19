import type { TreeEntry } from "@/lib/github";

export type SupportedGraphLanguage = "js-ts" | "python" | null;

export interface FileTreeNode {
  name: string;
  path: string;
  type: "dir" | "file";
  size?: number;
  extension: string | null;
  graphLanguage: SupportedGraphLanguage;
  children: FileTreeNode[];
  fileCount: number;
}

export interface FileTreeStats {
  totalFiles: number;
  totalDirs: number;
  jsTsCount: number;
  pythonCount: number;
  otherFileCount: number;
  supportedGraphCount: number;
  topExtensions: Array<{ ext: string; count: number }>;
}

const JS_TS_EXTENSIONS = new Set([
  "js",
  "jsx",
  "ts",
  "tsx",
  "mjs",
  "cjs",
  "mts",
  "cts",
]);

const PYTHON_EXTENSIONS = new Set(["py", "pyi"]);

export function getExtension(fileName: string): string | null {
  const base = fileName.toLowerCase();
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return null;
  return base.slice(dot + 1);
}

export function classifyGraphLanguage(fileName: string): SupportedGraphLanguage {
  const ext = getExtension(fileName);
  if (!ext) return null;
  if (JS_TS_EXTENSIONS.has(ext)) return "js-ts";
  if (PYTHON_EXTENSIONS.has(ext)) return "python";
  return null;
}

function sortTreeNodes(nodes: FileTreeNode[]): void {
  nodes.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "dir" ? -1 : 1;
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
  for (const node of nodes) {
    if (node.children.length > 0) {
      sortTreeNodes(node.children);
    }
  }
}

function countFiles(node: FileTreeNode): number {
  if (node.type === "file") {
    node.fileCount = 1;
    return 1;
  }
  let sum = 0;
  for (const child of node.children) {
    sum += countFiles(child);
  }
  node.fileCount = sum;
  return sum;
}

export function buildFileTree(entries: TreeEntry[]): {
  nodes: FileTreeNode[];
  stats: FileTreeStats;
} {
  const root: FileTreeNode[] = [];
  const dirMap = new Map<string, FileTreeNode>();
  const extCounts = new Map<string, number>();

  let totalFiles = 0;
  let totalDirs = 0;
  let jsTsCount = 0;
  let pythonCount = 0;

  function ensureDir(dirPath: string): FileTreeNode {
    const existing = dirMap.get(dirPath);
    if (existing) return existing;

    const parts = dirPath.split("/");
    const name = parts[parts.length - 1] ?? dirPath;
    const node: FileTreeNode = {
      name,
      path: dirPath,
      type: "dir",
      extension: null,
      graphLanguage: null,
      children: [],
      fileCount: 0,
    };
    dirMap.set(dirPath, node);
    totalDirs += 1;

    if (parts.length === 1) {
      root.push(node);
    } else {
      const parentPath = parts.slice(0, -1).join("/");
      const parent = ensureDir(parentPath);
      parent.children.push(node);
    }

    return node;
  }

  for (const entry of entries) {
    if (entry.type === "tree") {
      ensureDir(entry.path);
      continue;
    }
    if (entry.type !== "blob") {
      continue;
    }

    const parts = entry.path.split("/");
    const name = parts[parts.length - 1] ?? entry.path;
    const extension = getExtension(name);
    const graphLanguage = classifyGraphLanguage(name);

    const fileNode: FileTreeNode = {
      name,
      path: entry.path,
      type: "file",
      size: entry.size,
      extension,
      graphLanguage,
      children: [],
      fileCount: 1,
    };

    if (parts.length === 1) {
      root.push(fileNode);
    } else {
      const parentPath = parts.slice(0, -1).join("/");
      const parent = ensureDir(parentPath);
      parent.children.push(fileNode);
    }

    totalFiles += 1;
    if (graphLanguage === "js-ts") jsTsCount += 1;
    if (graphLanguage === "python") pythonCount += 1;

    const extKey = extension ? `.${extension}` : "(no ext)";
    extCounts.set(extKey, (extCounts.get(extKey) ?? 0) + 1);
  }

  sortTreeNodes(root);
  for (const node of root) {
    countFiles(node);
  }

  const supportedGraphCount = jsTsCount + pythonCount;
  const topExtensions = Array.from(extCounts.entries())
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    nodes: root,
    stats: {
      totalFiles,
      totalDirs,
      jsTsCount,
      pythonCount,
      otherFileCount: totalFiles - supportedGraphCount,
      supportedGraphCount,
      topExtensions,
    },
  };
}
