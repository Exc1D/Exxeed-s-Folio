import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SunIntroProps {
  blogTitle: string;
  tagline: string;
  dataReady: boolean;
  onComplete: () => void;
}

/**
 * Hand-crafted calligraphic single-line strokes for the "Folio" wordmark.
 * Drawn left-to-right by the vermilion orange sun, ending at the dot of the "i"
 * (278, 38), right before the sun glides up into the header mark.
 */
const FOLIO_STROKES: { d: string; weight: number }[] = [
  // F stem (graceful subtle italic slant)
  { d: 'M 66 26 C 63 56 61 86 59 114', weight: 0.17 },
  // F top serif stroke
  { d: 'M 48 27 Q 84 22 120 26', weight: 0.12 },
  // F crossbar
  { d: 'M 54 68 Q 78 65 103 68', weight: 0.08 },
  // o (first)
  {
    d: 'M 164 59 C 141 59 127 74 127 90 C 127 107 140 116 157 116 C 176 116 190 101 190 84 C 190 68 178 59 164 59',
    weight: 0.21,
  },
  // l (tall editorial ascender with gentle exit curve)
  { d: 'M 230 22 C 225 54 220 85 221 105 C 221 114 229 117 240 110', weight: 0.15 },
  // i (stem only — the vermilion sun becomes its dot!)
  { d: 'M 275 60 C 272 78 270 93 271 106 C 271 114 278 117 287 110', weight: 0.09 },
  // o (second)
  {
    d: 'M 342 59 C 319 59 305 74 305 90 C 305 107 318 116 335 116 C 354 116 368 101 368 84 C 368 68 356 59 342 59',
    weight: 0.18,
  },
];

// Coordinates inside viewBox (0 0 420 140) where the sun dots the "i"
const I_DOT_X = 278.5;
const I_DOT_Y = 39;

const DRAW_DURATION_MS = 1850;
const DOT_SETTLE_MS = 260;
const FLY_DURATION_MS = 860;

export function SunIntro({ blogTitle, tagline, dataReady, onComplete }: SunIntroProps) {
  const [phase, setPhase] = useState<'drawing' | 'settled' | 'flying' | 'done'>('drawing');
  const [progress, setProgress] = useState(0);
  const [sunPos, setSunPos] = useState<{ x: number; y: number; size: number }>({
    x: 66,
    y: 26,
    size: 16,
  });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const lengthsRef = useRef<number[]>([]);
  const flyingSunRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const dataReadyRef = useRef(dataReady);

  useEffect(() => {
    dataReadyRef.current = dataReady;
  }, [dataReady]);

  const finishImmediately = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPhase('done');
    onComplete();
  }, [onComplete]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finishImmediately();
    }
  }, [finishImmediately]);

  // Launch the FLIP flight of the orange sun from the dot of the "i" into the header mark
  const launchSunToHeader = useCallback(() => {
    if (completedRef.current) return;
    const svg = svgRef.current;
    const headerSun = document.getElementById('folio-header-sun');
    const flyingSun = flyingSunRef.current;

    if (!svg || !headerSun || !flyingSun) {
      finishImmediately();
      return;
    }

    // Compute exact screen-space center of the "i" dot in the SVG
    const svgRect = svg.getBoundingClientRect();
    const scaleX = svgRect.width / 420;
    const scaleY = svgRect.height / 140;
    const uniformScale = Math.min(scaleX, scaleY);
    const offsetX = svgRect.left + (svgRect.width - 420 * uniformScale) / 2;
    const offsetY = svgRect.top + (svgRect.height - 140 * uniformScale) / 2;

    const startSize = Math.max(14, Math.min(30, 17 * uniformScale));
    const startCx = offsetX + I_DOT_X * uniformScale;
    const startCy = offsetY + I_DOT_Y * uniformScale;

    // Target rect of the sun circle in the Header
    const targetRect = headerSun.getBoundingClientRect();
    const targetSize = targetRect.width || 20;
    const targetCx = targetRect.left + targetRect.width / 2;
    const targetCy = targetRect.top + targetRect.height / 2;

    // Position the flying sun cleanly at start BEFORE transitioning
    flyingSun.style.transition = 'none';
    flyingSun.style.width = `${startSize}px`;
    flyingSun.style.height = `${startSize}px`;
    flyingSun.style.left = `${startCx - startSize / 2}px`;
    flyingSun.style.top = `${startCy - startSize / 2}px`;
    flyingSun.style.transform = 'translate3d(0, 0, 0) scale(1)';
    flyingSun.style.opacity = '1';

    // Force layout flush so the transition starts accurately from the "i" dot
    void flyingSun.offsetWidth;

    const dx = targetCx - startCx;
    const dy = targetCy - startCy;
    const endScale = targetSize / startSize;

    setPhase('flying');

    requestAnimationFrame(() => {
      flyingSun.style.transition = `transform ${FLY_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      flyingSun.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${endScale})`;
    });

    window.setTimeout(() => {
      finishImmediately();
    }, FLY_DURATION_MS + 40);
  }, [finishImmediately]);

  // Allow Esc key to skip immediately into the header
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'flying' && phase !== 'done') {
        launchSunToHeader();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, launchSunToHeader]);

  // Run the stroke-by-stroke sun drawing animation
  useEffect(() => {
    if (phase !== 'drawing') return;

    const paths = pathRefs.current;
    lengthsRef.current = paths.map((el) => (el ? el.getTotalLength() : 0));

    paths.forEach((el, idx) => {
      if (!el) return;
      const len = lengthsRef.current[idx];
      el.style.strokeDasharray = `${len}`;
      el.style.strokeDashoffset = `${len}`;
    });

    const totalWeight = FOLIO_STROKES.reduce((sum, s) => sum + s.weight, 0);
    const cumulative: number[] = [];
    let running = 0;
    for (const stroke of FOLIO_STROKES) {
      running += stroke.weight / totalWeight;
      cumulative.push(running);
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / DRAW_DURATION_MS);
      // Gentle ease so the start and final dot feel handwritten
      const easedT = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      setProgress(Math.round(rawT * 100));

      let activeX = 66;
      let activeY = 26;

      for (let i = 0; i < FOLIO_STROKES.length; i += 1) {
        const el = paths[i];
        const len = lengthsRef.current[i];
        if (!el || len === 0) continue;

        const segStart = i === 0 ? 0 : cumulative[i - 1];
        const segEnd = cumulative[i];
        const segProgress = Math.max(
          0,
          Math.min(1, (easedT - segStart) / Math.max(0.0001, segEnd - segStart)),
        );

        el.style.strokeDashoffset = `${len * (1 - segProgress)}`;

        if (segProgress > 0 && segProgress <= 1) {
          const pt = el.getPointAtLength(len * segProgress);
          activeX = pt.x;
          activeY = pt.y;
        }
      }

      if (rawT < 1) {
        setSunPos({ x: activeX, y: activeY, size: 13 });
        rafRef.current = requestAnimationFrame(tick);
      } else {
        // Glide right up to dot the "i"
        setSunPos({ x: I_DOT_X, y: I_DOT_Y, size: 17 });
        setPhase('settled');
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  // Once the dot of the "i" settles (and data is ready, with a short grace cap), fly the sun home
  useEffect(() => {
    if (phase !== 'settled') return;
    let waited = 0;
    const poll = window.setInterval(() => {
      waited += 100;
      if (dataReadyRef.current || waited >= 1600) {
        window.clearInterval(poll);
        launchSunToHeader();
      }
    }, 100);

    const initial = window.setTimeout(() => {
      if (dataReadyRef.current) {
        window.clearInterval(poll);
        launchSunToHeader();
      }
    }, DOT_SETTLE_MS);

    return () => {
      window.clearInterval(poll);
      window.clearTimeout(initial);
    };
  }, [phase, launchSunToHeader]);

  if (phase === 'done') return null;

  const isFlying = phase === 'flying';

  return (
    <>
      {/* Full-viewport warm archival intro curtain */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden transition-colors duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)] ${
          isFlying ? 'bg-transparent pointer-events-none' : 'bg-paper'
        }`}
      >
        {/* Top bar: quiet dictionary gloss + Skip Esc */}
        <div
          className={`flex items-center justify-between px-6 sm:px-[5.5vw] pt-6 sm:pt-[6vh] transition-all duration-500 ${
            isFlying ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'
          }`}
        >
          <p className="font-serif text-sm text-ink-2">
            <span>fo·lio</span>{' '}
            <i className="text-ink-3">(n.)</i>{' '}
            <span className="hidden sm:inline text-ink-3">
              a single sheet folded into pages; a quiet place to keep thoughts.
            </span>
          </p>

          <button
            type="button"
            onClick={launchSunToHeader}
            className="inline-flex items-center gap-2 min-h-[36px] px-3 border border-rule-2 hover:border-ink bg-sheet/80 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 hover:text-ink transition-colors cursor-pointer"
          >
            Skip
            <kbd className="font-mono text-[10px] opacity-70">Esc</kbd>
          </button>
        </div>

        {/* Center stage: large orange sun halo backdrop + live calligraphic Folio trace */}
        <div
          className={`relative flex-1 flex items-center justify-center px-6 transition-opacity duration-300 ${
            isFlying ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Quiet flat vermilion backdrop circle inspired by tagtuyot.vercel.app */}
          <div
            aria-hidden="true"
            className="absolute rounded-full pointer-events-none"
            style={{
              width: 'min(42vmin, 340px)',
              height: 'min(42vmin, 340px)',
              backgroundColor: 'var(--folio-accent-soft)',
              transform: phase === 'settled' ? 'scale(1.04)' : 'scale(1)',
              transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />

          {/* SVG calligraphic wordmark drawn live by the vermilion sun */}
          <svg
            ref={svgRef}
            viewBox="0 0 420 140"
            className="relative z-10 w-full max-w-[540px] h-auto overflow-visible"
            aria-label={blogTitle}
          >
            {FOLIO_STROKES.map((stroke, idx) => (
              <path
                key={idx}
                ref={(el) => {
                  pathRefs.current[idx] = el;
                }}
                d={stroke.d}
                fill="none"
                stroke="var(--tx-ink)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* The orange sun tracing pen-head that becomes the dot of the "i" */}
            {!isFlying && (
              <circle
                cx={sunPos.x}
                cy={sunPos.y}
                r={sunPos.size / 2}
                fill="var(--folio-sun)"
                style={{
                  transition:
                    phase === 'settled'
                      ? 'cx 220ms cubic-bezier(0.22, 1, 0.36, 1), cy 220ms cubic-bezier(0.22, 1, 0.36, 1), r 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : undefined,
                }}
              />
            )}
          </svg>
        </div>

        {/* Bottom row: Tagtuyot-style kicker + condensed tabular counter */}
        <div
          className={`flex items-end justify-between gap-6 px-6 sm:px-[5.5vw] pb-8 sm:pb-[8vh] transition-all duration-500 ${
            isFlying ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'
          }`}
        >
          <div className="max-w-md">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-2">
              Personal journal
            </p>
            <p className="mt-1.5 font-serif text-base sm:text-lg text-ink-2 leading-snug">
              {blogTitle !== 'Folio' ? (
                <span>{blogTitle}</span>
              ) : (
                <span>{tagline}</span>
              )}
            </p>
          </div>

          <div className="flex items-baseline gap-4 shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-[0.14em] text-ink-3">
              {phase === 'drawing' ? 'Drawing the mark' : 'Opening the desk'}
            </span>
            <span className="font-sans text-[clamp(2.25rem,5vw,4rem)] font-bold leading-[0.85] tracking-[-0.03em] tabular-nums text-ink">
              {progress}
              <span className="text-[0.55em] font-medium text-ink-3 ml-0.5">%</span>
            </span>
          </div>
        </div>
      </div>

      {/* The single flying vermilion sun orb that leaves the "i" dot and lands in the header */}
      <div
        ref={flyingSunRef}
        aria-hidden="true"
        className="fixed z-[70] rounded-full pointer-events-none"
        style={{
          backgroundColor: 'var(--folio-sun)',
          opacity: isFlying ? 1 : 0,
          willChange: 'transform',
        }}
      />
    </>
  );
}
