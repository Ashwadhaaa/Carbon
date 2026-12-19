import type { TreeEntry } from "./github.ts";
import { classifyGraphLanguage } from "./file-tree.ts";

export interface ImportEdge {
  source: string;
  target: string;
  rawSpecifier: string;
  language: "js-ts" | "python";
}

export interface UnresolvedImport {
  source: string;
  rawSpecifier: string;
  reason: "external" | "not_found";
}

export interface ImportGraphResult {
  nodes: string[];
  edges: ImportEdge[];
  unresolved: UnresolvedImport[];
  scannedFiles: number;
  skippedFiles: number;
  capped: boolean;
  supportedLanguageFound: boolean;
}

const JS_TS_RESOLVE_EXTS = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
];

const SKIP_PATH_PATTERNS = [
  /(^|\/)node_modules(\/|$)/,
  /(^|\/)\.next(\/|$)/,
  /(^|\/)dist(\/|$)/,
  /(^|\/)build(\/|$)/,
  /(^|\/)__pycache__(\/|$)/,
  /(^|\/)\.venv(\/|$)/,
  /(^|\/)vendor(\/|$)/,
  /\.min\.js$/i,
  /\.d\.ts$/i,
];

export function shouldSkipForParsing(filePath: string): boolean {
  return SKIP_PATH_PATTERNS.some((re) => re.test(filePath));
}

/**
 * Strips JS/TS comments naively so commented-out imports aren't counted.
 * Preserves line structure and avoids stripping URLs inside quotes in basic cases.
 */
function stripJsComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function stripPythonComments(source: string): string {
  return source.replace(/#.*$/gm, "");
}

export function extractJsTsSpecifiers(source: string): string[] {
  const cleaned = stripJsComments(source);
  const specs = new Set<string>();

  const patterns = [
    /\bimport\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g,
    /\bexport\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)["']([^"']+)["']/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];

  for (const re of patterns) {
    let match: RegExpExecArray | null;
    while ((match = re.exec(cleaned)) !== null) {
      const spec = match[1]?.trim();
      if (spec) specs.add(spec);
    }
  }

  return Array.from(specs);
}

export function extractPythonImports(
  source: string,
): Array<{ raw: string; dots: number; module: string; names: string[] }> {
  const cleaned = stripPythonComments(source);
  const results: Array<{
    raw: string;
    dots: number;
    module: string;
    names: string[];
  }> = [];

  // from ..pkg.mod import a, b
  const fromRe = /^\s*from\s+(\.*)([A-Za-z0-9_.]*)\s+import\s+([^\n]+)/gm;
  let match: RegExpExecArray | null;
  while ((match = fromRe.exec(cleaned)) !== null) {
    const dots = match[1]?.length ?? 0;
    const mod = match[2] ?? "";
    const namesRaw = (match[3] ?? "").replace(/[()]/g, "");
    const names = namesRaw
      .split(",")
      .map((part) => part.trim().split(/\s+as\s+/)[0]?.trim() ?? "")
      .filter((name) => Boolean(name) && name !== "*");
    results.push({
      raw: `from ${match[1]}${mod} import ${namesRaw.trim()}`,
      dots,
      module: mod,
      names,
    });
  }

  // import a.b, c
  const importRe = /^\s*import\s+([A-Za-z0-9_.,\s]+)/gm;
  while ((match = importRe.exec(cleaned)) !== null) {
    const parts = (match[1] ?? "").split(",");
    for (const part of parts) {
      const mod = part.trim().split(/\s+as\s+/)[0]?.trim() ?? "";
      if (mod) {
        results.push({
          raw: `import ${mod}`,
          dots: 0,
          module: mod,
          names: [],
        });
      }
    }
  }

  return results;
}

function normalizePosix(filePath: string): string {
  const parts = filePath.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

function dirName(filePath: string): string {
  const idx = filePath.lastIndexOf("/");
  return idx === -1 ? "" : filePath.slice(0, idx);
}

function resolveCandidate(
  candidateBase: string,
  allFiles: Set<string>,
  exts: string[],
): string | null {
  const base = normalizePosix(candidateBase);
  if (allFiles.has(base)) return base;

  // Handle TypeScript ESM specifier pointing to .js when source is .ts/.tsx
  if (base.endsWith(".js") || base.endsWith(".jsx")) {
    const stem = base.replace(/\.(jsx?)$/, "");
    for (const ext of [".ts", ".tsx", ".mts", ".cts"]) {
      if (allFiles.has(stem + ext)) return stem + ext;
    }
  }

  for (const ext of exts) {
    if (allFiles.has(base + ext)) return base + ext;
  }

  for (const ext of exts) {
    const indexPath = base ? `${base}/index${ext}` : `index${ext}`;
    if (allFiles.has(indexPath)) return indexPath;
  }

  return null;
}

export function resolveJsTsImport(
  sourceFile: string,
  specifier: string,
  allFiles: Set<string>,
): { target: string | null; reason: "resolved" | "external" | "not_found" } {
  // Handle common Next.js/TS `@/` alias pointing to `src/` or repo root.
  if (specifier.startsWith("@/")) {
    const stripped = specifier.slice(2);
    const viaSrc = resolveCandidate(`src/${stripped}`, allFiles, JS_TS_RESOLVE_EXTS);
    if (viaSrc) return { target: viaSrc, reason: "resolved" };
    const viaRoot = resolveCandidate(stripped, allFiles, JS_TS_RESOLVE_EXTS);
    if (viaRoot) return { target: viaRoot, reason: "resolved" };
    return { target: null, reason: "not_found" };
  }

  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const baseDir = dirName(sourceFile);
    const joined = baseDir ? `${baseDir}/${specifier}` : specifier;
    const resolved = resolveCandidate(joined, allFiles, JS_TS_RESOLVE_EXTS);
    return resolved
      ? { target: resolved, reason: "resolved" }
      : { target: null, reason: "not_found" };
  }

  return { target: null, reason: "external" };
}

export function resolvePythonImport(
  sourceFile: string,
  entry: { dots: number; module: string; names: string[] },
  allFiles: Set<string>,
): { target: string | null; reason: "resolved" | "external" | "not_found" } {
  const baseDir = dirName(sourceFile);
  let anchorDir = baseDir;

  if (entry.dots > 0) {
    const parts = baseDir ? baseDir.split("/") : [];
    const up = entry.dots - 1;
    anchorDir = parts.slice(0, Math.max(0, parts.length - up)).join("/");
  }

  const modPath = entry.module ? entry.module.replace(/\./g, "/") : "";

  const tryBase = (base: string): string | null => {
    const clean = normalizePosix(base);
    if (!clean) return null;
    if (allFiles.has(`${clean}.py`)) return `${clean}.py`;
    if (allFiles.has(`${clean}.pyi`)) return `${clean}.pyi`;
    if (allFiles.has(`${clean}/__init__.py`)) return `${clean}/__init__.py`;
    return null;
  };

  if (entry.dots > 0) {
    const base = anchorDir
      ? modPath
        ? `${anchorDir}/${modPath}`
        : anchorDir
      : modPath;
    const direct = tryBase(base);
    if (direct) return { target: direct, reason: "resolved" };
    for (const name of entry.names) {
      const sub = tryBase(base ? `${base}/${name}` : name);
      if (sub) return { target: sub, reason: "resolved" };
    }
    return { target: null, reason: "not_found" };
  }

  // Absolute import — check repo root and src/
  const candidates = modPath ? [modPath, `src/${modPath}`] : [];
  for (const cand of candidates) {
    const direct = tryBase(cand);
    if (direct) return { target: direct, reason: "resolved" };
    for (const name of entry.names) {
      const sub = tryBase(`${cand}/${name}`);
      if (sub) return { target: sub, reason: "resolved" };
    }
  }

  return { target: null, reason: "external" };
}

/**
 * Pure import graph builder over a map of `{ filePath -> sourceCode }`.
 */
export function buildImportGraphFromSources(
  allRepoPaths: string[],
  sources: Record<string, string>,
  skippedFiles = 0,
  capped = false,
): ImportGraphResult {
  const fileSet = new Set(allRepoPaths);
  const edgeMap = new Map<string, ImportEdge>();
  const unresolved: UnresolvedImport[] = [];
  const nodeSet = new Set<string>();

  for (const [filePath, source] of Object.entries(sources)) {
    const lang = classifyGraphLanguage(filePath);
    if (!lang) continue;

    nodeSet.add(filePath);

    if (lang === "js-ts") {
      const specifiers = extractJsTsSpecifiers(source);
      for (const spec of specifiers) {
        const res = resolveJsTsImport(filePath, spec, fileSet);
        if (res.target && res.target !== filePath) {
          nodeSet.add(res.target);
          const key = `${filePath}=>${res.target}`;
          if (!edgeMap.has(key)) {
            edgeMap.set(key, {
              source: filePath,
              target: res.target,
              rawSpecifier: spec,
              language: "js-ts",
            });
          }
        } else if (res.reason === "not_found") {
          unresolved.push({ source: filePath, rawSpecifier: spec, reason: "not_found" });
        }
      }
    } else if (lang === "python") {
      const imports = extractPythonImports(source);
      for (const imp of imports) {
        const res = resolvePythonImport(filePath, imp, fileSet);
        if (res.target && res.target !== filePath) {
          nodeSet.add(res.target);
          const key = `${filePath}=>${res.target}`;
          if (!edgeMap.has(key)) {
            edgeMap.set(key, {
              source: filePath,
              target: res.target,
              rawSpecifier: imp.raw,
              language: "python",
            });
          }
        } else if (res.reason === "not_found") {
          unresolved.push({
            source: filePath,
            rawSpecifier: imp.raw,
            reason: "not_found",
          });
        }
      }
    }
  }

  return {
    nodes: Array.from(nodeSet).sort(),
    edges: Array.from(edgeMap.values()),
    unresolved: unresolved.slice(0, 40),
    scannedFiles: Object.keys(sources).length,
    skippedFiles,
    capped,
    supportedLanguageFound: nodeSet.size > 0 || Object.keys(sources).length > 0,
  };
}

/**
 * Selects which blob entries should be fetched for import parsing, prioritizing
 * source directories (`src/`, `app/`, `lib/`, `packages/`) and capping at `maxFiles`
 * to protect GitHub API rate limits.
 */
export function selectParseableFiles(
  entries: TreeEntry[],
  maxFiles = 40,
): { selected: TreeEntry[]; skippedCount: number; capped: boolean } {
  const candidates = entries.filter(
    (entry) =>
      entry.type === "blob" &&
      classifyGraphLanguage(entry.path) !== null &&
      !shouldSkipForParsing(entry.path) &&
      (entry.size === undefined || entry.size <= 150_000),
  );

  const prioritized = [...candidates].sort((a, b) => {
    const score = (p: string) => {
      if (p.startsWith("src/")) return 0;
      if (p.startsWith("app/")) return 1;
      if (p.startsWith("lib/")) return 2;
      if (!p.includes("/")) return 3;
      return 4;
    };
    const diff = score(a.path) - score(b.path);
    if (diff !== 0) return diff;
    return a.path.localeCompare(b.path);
  });

  const selected = prioritized.slice(0, maxFiles);
  const capped = prioritized.length > maxFiles;
  const skippedCount =
    entries.filter((e) => e.type === "blob").length - selected.length;

  return { selected, skippedCount, capped };
}

/**
 * Computes the transitive upstream and downstream chain around a selected node
 * ("this -> this -> this -> that") so the UI can highlight the full flow.
 */
export function traceFlowChain(
  startNode: string,
  edges: Array<{ source: string; target: string }>,
): { upstream: Set<string>; downstream: Set<string>; chainEdgeKeys: Set<string> } {
  const forward = new Map<string, string[]>();
  const backward = new Map<string, string[]>();

  for (const edge of edges) {
    if (!forward.has(edge.source)) forward.set(edge.source, []);
    forward.get(edge.source)!.push(edge.target);

    if (!backward.has(edge.target)) backward.set(edge.target, []);
    backward.get(edge.target)!.push(edge.source);
  }

  const downstream = new Set<string>();
  const upstream = new Set<string>();
  const chainEdgeKeys = new Set<string>();

  const walk = (
    adjacency: Map<string, string[]>,
    visited: Set<string>,
    isForward: boolean,
  ) => {
    const queue = [startNode];
    visited.add(startNode);
    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = adjacency.get(current) ?? [];
      for (const next of neighbors) {
        chainEdgeKeys.add(isForward ? `${current}=>${next}` : `${next}=>${current}`);
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  };

  walk(forward, downstream, true);
  walk(backward, upstream, false);

  return { upstream, downstream, chainEdgeKeys };
}
