import { Link } from '../lib/router';

export function NotFoundView() {
  return (
    <div className="relative max-w-[640px] mx-auto px-6 sm:px-8 py-20 sm:py-28 folio-page-in">
      <div
        aria-hidden="true"
        className="folio-sun-disc absolute -right-6 top-10 w-32 h-32 pointer-events-none"
      />
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3">Loose leaf</p>
      <h1 className="mt-4 font-serif text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight text-ink text-balance">
        This page isn’t in the folio
      </h1>
      <p className="mt-4 font-serif text-lg text-ink-2 leading-relaxed max-w-md">
        It may have been moved, returned to the drafts, or never written at all.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          to={{ view: 'journal' }}
          className="accent-btn px-5 py-2.5 text-sm font-medium rounded-sm focus-ring"
        >
          Back to the journal
        </Link>
        <Link
          to={{ view: 'archive' }}
          className="text-sm text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 rounded-sm focus-ring"
        >
          Search the archive
        </Link>
      </div>
    </div>
  );
}
