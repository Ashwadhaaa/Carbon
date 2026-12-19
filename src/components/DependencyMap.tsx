"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  Position,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { ImportEdge } from "@/lib/import-parser";
import { traceFlowChain } from "@/lib/import-parser";
import type { CoChangePair } from "@/lib/co-change";

interface DependencyMapProps {
  nodes: string[];
  importEdges: ImportEdge[];
  coChangePairs: CoChangePair[];
  activeFiles?: Set<string> | null;
  capped?: boolean;
  scannedFiles?: number;
}

type EdgeFilter = "both" | "imports" | "cochange";

function shortLabel(filePath: string): string {
  const parts = filePath.split("/");
  if (parts.length <= 2) return filePath;
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

/**
 * Deterministic left-to-right topological layering so the graph reads like a
 * transit schematic: entry points on the left -> dependencies -> leaves on the right.
 */
function layoutTransitMap(
  nodeIds: string[],
  importEdges: ImportEdge[],
): Map<string, { x: number; y: number; depth: number }> {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }

  for (const e of importEdges) {
    if (!inDegree.has(e.source) || !inDegree.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  // Longest-path-like BFS layering with cycle safety
  const depth = new Map<string, number>();
  const queue: string[] = [];

  for (const id of nodeIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      depth.set(id, 0);
      queue.push(id);
    }
  }

  let safety = 0;
  while (queue.length > 0 && safety < nodeIds.length * 6) {
    safety += 1;
    const current = queue.shift()!;
    const currentDepth = depth.get(current) ?? 0;
    for (const next of adj.get(current) ?? []) {
      const nextDepth = currentDepth + 1;
      if (!depth.has(next) || (depth.get(next)! < nextDepth && nextDepth <= 6)) {
        depth.set(next, nextDepth);
        queue.push(next);
      }
    }
  }

  // Assign any cycle members or isolated nodes
  for (const id of nodeIds) {
    if (!depth.has(id)) depth.set(id, 0);
  }

  const columns = new Map<number, string[]>();
  for (const id of nodeIds) {
    const d = depth.get(id) ?? 0;
    if (!columns.has(d)) columns.set(d, []);
    columns.get(d)!.push(id);
  }

  const positions = new Map<string, { x: number; y: number; depth: number }>();
  const sortedCols = Array.from(columns.keys()).sort((a, b) => a - b);

  const COL_WIDTH = 270;
  const ROW_HEIGHT = 76;

  for (let colIdx = 0; colIdx < sortedCols.length; colIdx += 1) {
    const d = sortedCols[colIdx];
    const items = columns.get(d)!.sort();
    const startY = -(items.length * ROW_HEIGHT) / 2;
    for (let rowIdx = 0; rowIdx < items.length; rowIdx += 1) {
      positions.set(items[rowIdx], {
        x: colIdx * COL_WIDTH + 40,
        y: startY + rowIdx * ROW_HEIGHT + 220,
        depth: d,
      });
    }
  }

  return positions;
}

export default function DependencyMap({
  nodes,
  importEdges,
  coChangePairs,
  activeFiles = null,
  capped = false,
  scannedFiles = 0,
}: DependencyMapProps) {
  const [filter, setFilter] = useState<EdgeFilter>("both");
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const allNodeIds = useMemo(() => {
    const set = new Set<string>(nodes);
    if (filter !== "imports") {
      for (const pair of coChangePairs) {
        if (set.size >= 60) break;
        if (nodes.includes(pair.fileA) && nodes.includes(pair.fileB)) {
          set.add(pair.fileA);
          set.add(pair.fileB);
        }
      }
    }
    return Array.from(set).sort();
  }, [nodes, coChangePairs, filter]);

  const positions = useMemo(
    () => layoutTransitMap(allNodeIds, importEdges),
    [allNodeIds, importEdges],
  );

  const chain = useMemo(() => {
    if (!selectedNode) return null;
    return traceFlowChain(selectedNode, importEdges);
  }, [selectedNode, importEdges]);

  const flowNodes: Node[] = useMemo(() => {
    return allNodeIds.map((id) => {
      const pos = positions.get(id) ?? { x: 0, y: 0, depth: 0 };
      const inHistory = activeFiles === null || activeFiles.has(id);
      const isSelected = selectedNode === id;
      const inUpstream = chain?.upstream.has(id) ?? false;
      const inDownstream = chain?.downstream.has(id) ?? false;
      const inChain = !chain || inUpstream || inDownstream;

      const borderColor = isSelected
        ? "#FF3B1F"
        : chain && inChain
          ? "#0F1F6B"
          : "#0F1F6B66";
      const bg = isSelected
        ? "#E6EDFF"
        : chain && inChain
          ? "#FFFCF5"
          : "#FFFCF5";

      const opacity = !inHistory ? 0.22 : chain && !inChain ? 0.28 : 1;

      return {
        id,
        position: { x: pos.x, y: pos.y },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: shortLabel(id) },
        style: {
          background: bg,
          color: "#0F1F6B",
          border: `${isSelected ? 2 : 1}px solid ${borderColor}`,
          borderRadius: 0,
          padding: "8px 12px",
          fontSize: "11px",
          fontFamily: "var(--font-ibm-plex-mono), ui-monospace, monospace",
          width: 210,
          opacity,
          boxShadow: "none",
          cursor: "pointer",
        },
        title: id,
      };
    });
  }, [allNodeIds, positions, activeFiles, selectedNode, chain]);

  const flowEdges: Edge[] = useMemo(() => {
    const result: Edge[] = [];
    const nodeSet = new Set(allNodeIds);

    if (filter === "both" || filter === "imports") {
      for (const e of importEdges) {
        if (!nodeSet.has(e.source) || !nodeSet.has(e.target)) continue;
        const key = `${e.source}=>${e.target}`;
        const inChain = !chain || chain.chainEdgeKeys.has(key);
        const bothInHistory =
          activeFiles === null ||
          (activeFiles.has(e.source) && activeFiles.has(e.target));
        const highlighted = Boolean(chain && inChain);

        result.push({
          id: `imp:${key}`,
          source: e.source,
          target: e.target,
          type: "smoothstep",
          animated: highlighted,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: highlighted ? "#FF3B1F" : "#0F1F6B",
            width: 14,
            height: 14,
          },
          style: {
            stroke: highlighted ? "#FF3B1F" : "#0F1F6B",
            strokeWidth: highlighted ? 2 : 1.25,
            opacity: !bothInHistory ? 0.14 : chain && !inChain ? 0.15 : 0.85,
          },
        });
      }
    }

    if (filter === "both" || filter === "cochange") {
      for (const pair of coChangePairs) {
        if (!nodeSet.has(pair.fileA) || !nodeSet.has(pair.fileB)) continue;
        const bothInHistory =
          activeFiles === null ||
          (activeFiles.has(pair.fileA) && activeFiles.has(pair.fileB));
        const touchesSelected =
          !selectedNode ||
          pair.fileA === selectedNode ||
          pair.fileB === selectedNode;

        result.push({
          id: `co:${pair.fileA}||${pair.fileB}`,
          source: pair.fileA,
          target: pair.fileB,
          type: "bezier",
          label: `${pair.coupling.toFixed(2)}`,
          labelStyle: {
            fill: "#FF3B1F",
            fontSize: 10,
            fontFamily: "var(--font-ibm-plex-mono), ui-monospace, monospace",
            fontWeight: 500,
          },
          labelBgStyle: {
            fill: "#FFFCF5",
            fillOpacity: 0.94,
          },
          style: {
            stroke: "#FF3B1F",
            strokeWidth: touchesSelected ? 1.75 : 1.2,
            strokeDasharray: "5 4",
            opacity: !bothInHistory ? 0.12 : selectedNode && !touchesSelected ? 0.18 : 0.85,
          },
        });
      }
    }

    return result;
  }, [allNodeIds, importEdges, coChangePairs, filter, chain, activeFiles, selectedNode]);

  const chainSummary = useMemo(() => {
    if (!selectedNode) return null;
    const incoming = importEdges
      .filter((e) => e.target === selectedNode)
      .map((e) => e.source);
    const outgoing = importEdges
      .filter((e) => e.source === selectedNode)
      .map((e) => e.target);
    return { incoming, outgoing };
  }, [selectedNode, importEdges]);

  return (
    <section className="mt-12 border-t border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Schematic map
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink">
            From entry point to leaf module
          </h3>
          <p className="mt-1 text-xs text-graphite">
            Every wire on this sheet is real — click any file box to trace how it
            goes from this &rarr; that.{" "}
            {scannedFiles > 0 && `${scannedFiles} files parsed`}
            {capped ? " (capped to protect GitHub API quota)" : ""}.
          </p>
        </div>

        {/* Filter toggle */}
        <div className="flex items-center border border-ink/40 font-mono text-[11px]">
          {(
            [
              ["both", "Both"],
              ["imports", "Imports"],
              ["cochange", "Co-change"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`px-3 py-1.5 transition ${
                filter === value
                  ? "bg-ink text-paper"
                  : "bg-paper text-ink hover:bg-vellum/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Selected chain readout */}
      {selectedNode && chainSummary && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-vermilion bg-vellum/60 px-4 py-3 text-xs">
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-vermilion">
              Active flow chain
            </p>
            <p className="break-all font-mono text-ink">
              {chainSummary.incoming.length > 0
                ? `${chainSummary.incoming.map(shortLabel).join(", ")} → `
                : ""}
              <strong className="font-semibold underline decoration-vermilion underline-offset-2">
                {shortLabel(selectedNode)}
              </strong>
              {chainSummary.outgoing.length > 0
                ? ` → ${chainSummary.outgoing.map(shortLabel).join(", ")}`
                : " (leaf)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedNode(null)}
            className="shrink-0 border border-ink/50 px-2.5 py-1 font-mono text-[11px] text-ink transition hover:border-vermilion hover:text-vermilion"
          >
            Clear chain
          </button>
        </div>
      )}

      {/* Map canvas */}
      {allNodeIds.length === 0 ? (
        <div className="mt-4 border border-dashed border-ink/30 bg-vellum/20 px-6 py-12 text-center">
          <p className="font-display text-lg italic text-graphite">
            No JS/TS or Python import links found to draw.
          </p>
          <p className="mt-1 text-xs text-graphite">
            If this repo uses another language, use the file tree above.
          </p>
        </div>
      ) : (
        <div className="mt-4 h-[460px] w-full border border-ink/40 bg-paper">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            onNodeClick={(_event, node) =>
              setSelectedNode((prev) => (prev === node.id ? null : node.id))
            }
            onPaneClick={() => setSelectedNode(null)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            proOptions={{ hideAttribution: true }}
            minZoom={0.2}
            maxZoom={1.8}
          >
            <Background color="#0F1F6B28" gap={28} size={1} />
            <Controls
              showInteractive={false}
              style={{
                border: "1px solid #0F1F6B66",
                borderRadius: 0,
                boxShadow: "none",
              }}
            />
          </ReactFlow>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-1 font-mono text-[10px] text-graphite">
        <span>Solid ink arrow: parsed import (A &rarr; B)</span>
        <span>Dashed vermilion line: co-change coupling ratio (correlation, not proof)</span>
      </div>
    </section>
  );
}
