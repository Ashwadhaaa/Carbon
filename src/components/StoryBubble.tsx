"use client";

import type { ReactNode } from "react";

interface StoryBubbleProps {
  tag: string;
  children: ReactNode;
  className?: string;
}

/**
 * Crisp editorial speech/callout bubble matching the blueprint palette.
 * Pass a `key` when the message changes to replay the entrance animation.
 */
export default function StoryBubble({
  tag,
  children,
  className = "",
}: StoryBubbleProps) {
  return (
    <div className={`story-bubble relative flex items-start gap-2.5 ${className}`}>
      {/* Animated marker dot */}
      <span
        aria-hidden="true"
        className="mt-2.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-paper bg-vermilion ring-2 ring-vermilion/30"
      />

      {/* Speech bubble body with crisp tail */}
      <div className="relative inline-block max-w-2xl rounded-2xl rounded-tl-sm border border-ink/25 bg-vellum/80 px-4 py-2.5 font-display text-sm italic leading-relaxed text-ink">
        <span
          aria-hidden="true"
          className="absolute -left-[6px] top-3 h-2.5 w-2.5 rotate-45 border-b border-l border-ink/25 bg-vellum/80"
        />
        <span className="mr-2 inline-block rounded-full bg-vermilion px-2 py-0.5 not-italic font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-paper align-middle">
          {tag}
        </span>
        <span className="align-middle">{children}</span>
      </div>
    </div>
  );
}
