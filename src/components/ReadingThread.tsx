import { useEffect, useState, type RefObject } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * How far through the entry itself (not the whole page) the reader is.
 * Kept in its own component so scrolling never re-renders the article.
 */
export function ReadingThread({ target }: { target: RefObject<HTMLElement | null> }) {
  const [progress, setProgress] = useState(0);
  const [fits, setFits] = useState(true);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = target.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const distance = rect.height - window.innerHeight * 0.75;
      const travelled = window.innerHeight * 0.25 - rect.top;
      setFits(distance <= 0);
      setProgress(distance <= 0 ? 1 : Math.max(0, Math.min(1, travelled / distance)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [target]);

  const pct = Math.round(progress * 100);

  // An entry that fits on one screen has nothing to keep track of.
  if (fits) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="folio-reading-thread"
        style={{ transform: `scaleX(${progress})` }}
      />
      <div className="mt-5 flex items-center justify-between text-[11px] font-mono tabular-nums text-ink-3">
        <span>{pct}% read</span>
        {pct > 25 && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1 font-sans text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
          >
            <ArrowUp size={11} />
            Top
          </button>
        )}
      </div>
    </>
  );
}
