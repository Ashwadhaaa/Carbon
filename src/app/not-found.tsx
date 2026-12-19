import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16 md:px-10">
      <div className="border-t border-b border-ink py-12 md:grid md:grid-cols-12 md:gap-8">
        <div className="md:col-span-3">
          <p className="font-mono text-xs uppercase tracking-widest text-vermilion">
            Sheet 404
          </p>
        </div>
        <div className="mt-4 md:col-span-9 md:mt-0">
          <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-ink sm:text-5xl">
            That plate isn&apos;t in this atlas.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-graphite">
            The route you asked for does not exist or has not been drafted yet.
            Head back to the index to inspect a public GitHub repository.
          </p>
          <div className="mt-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 border border-ink bg-ink px-4 py-2 text-sm font-medium text-paper transition hover:bg-vermilion hover:border-vermilion"
            >
              Return to index
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
