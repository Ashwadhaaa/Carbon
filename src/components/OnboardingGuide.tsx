"use client";

import type { OnboardingGuideData } from "@/lib/onboarding";

interface OnboardingGuideProps {
  guide: OnboardingGuideData | null;
  loading: boolean;
  onGenerate: () => void;
  hasData: boolean;
}

export default function OnboardingGuide({
  guide,
  loading,
  onGenerate,
  hasData,
}: OnboardingGuideProps) {
  return (
    <section className="mt-12 border-t border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion">
            Contributor guide
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-ink">
            Plain-English notes for a first PR
          </h3>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={!hasData || loading}
          className="inline-flex items-center gap-2 border border-ink bg-ink px-4 py-2 text-xs font-medium text-paper transition hover:border-vermilion hover:bg-vermilion disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Drafting guide..."
            : guide
              ? "Regenerate guide"
              : "Generate onboarding guide"}
        </button>
      </div>

      {!guide && !loading && (
        <p className="mt-4 border-l-2 border-vermilion bg-vellum/50 px-3.5 py-2.5 font-display text-sm italic text-ink">
          <span className="mr-2 not-italic font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-vermilion">
            Skip the guessing
          </span>
          Generates a 5-part field guide strictly from fetched files, imports,
          and history — every claim cites a real path, or says{" "}
          <code className="not-italic font-mono text-xs text-ink">
            &ldquo;not determined&rdquo;
          </code>
          .
        </p>
      )}

      {loading && (
        <p className="mt-4 border-y border-ink/20 py-5 font-mono text-xs text-graphite">
          Drafting contributor guide from fetched repository data&hellip;
        </p>
      )}

      {guide && !loading && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ink/20 bg-vellum/40 px-3.5 py-2 font-mono text-[11px] text-graphite">
            <span>Source: {guide.modelLabel}</span>
            <span>Mode: {guide.mode}</span>
          </div>
          <p className="mt-2.5 text-xs text-graphite">{guide.note}</p>

          <div className="mt-5 divide-y divide-ink/20 border-t border-b border-ink/20">
            {guide.sections.map((section) => (
              <article
                key={section.title}
                className="grid grid-cols-1 gap-3 py-5 md:grid-cols-12 md:gap-6"
              >
                <h4 className="font-display text-lg font-medium text-ink md:col-span-4">
                  {section.title}
                </h4>
                <div className="md:col-span-8">
                  <p className="text-sm leading-relaxed text-ink/90">
                    {section.body}
                  </p>
                  {section.citations.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {section.citations.map((path) => (
                        <code
                          key={path}
                          className="border border-ink/25 bg-vellum/50 px-1.5 py-0.5 font-mono text-[10px] text-vermilion"
                        >
                          {path}
                        </code>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 font-mono text-[10px] text-graphite">
                      Citations: not determined
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
