import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUp, PenLine, Shuffle } from 'lucide-react';
import type { AppRoute, LampMode, PostRecord, SiteSettings } from '../types/blog';
import {
  formatEntryNumber,
  formatLedgerDate,
  formatReadableDate,
  sanitizePostHtml,
} from '../lib/sanitize';
import { playPaperFlip, playStampPress } from '../lib/deskAudio';

interface JournalViewProps {
  posts: PostRecord[];
  activePost: PostRecord | null;
  settings: SiteSettings;
  isAdmin: boolean;
  loading: boolean;
  lampMode: LampMode;
  soundEnabled: boolean;
  onNavigate: (route: AppRoute) => void;
  onSignIn: () => void;
}

const STAMP_STORAGE_KEY = 'folio_sun_stamps_v1';

function loadStampedIds(): string[] {
  try {
    const raw = localStorage.getItem(STAMP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Morning pages';
  if (hour >= 12 && hour < 17) return 'Afternoon light';
  if (hour >= 17 && hour < 20) return 'Golden hour notes';
  return 'After-dark desk';
}

export function JournalView({
  posts,
  activePost,
  settings,
  isAdmin,
  loading,
  soundEnabled,
  onNavigate,
}: JournalViewProps) {
  const displayPosts = useMemo(
    () => (isAdmin ? posts : posts.filter((p) => p.status === 'published')),
    [posts, isAdmin],
  );
  const currentPost = activePost ?? displayPosts[0] ?? null;

  const [stampedIds, setStampedIds] = useState<string[]>(() => loadStampedIds());
  const [justStampedId, setJustStampedId] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);

  // Track quiet vertical reading progress across the current entry
  useEffect(() => {
    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 40) {
        setReadProgress(1);
        return;
      }
      setReadProgress(Math.max(0, Math.min(1, window.scrollY / docHeight)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [currentPost?.id]);

  const widthClass =
    settings.readingWidth === 'narrow'
      ? 'max-w-[580px]'
      : settings.readingWidth === 'wide'
        ? 'max-w-[780px]'
        : 'max-w-[680px]';

  const proseClass = `folio-prose folio-drop-cap ${
    settings.proseFont === 'sans' ? 'prose-sans' : 'prose-serif'
  } scale-${settings.fontScale}`;

  const handleToggleStamp = (postId: string) => {
    const exists = stampedIds.includes(postId);
    const next = exists
      ? stampedIds.filter((id) => id !== postId)
      : [...stampedIds, postId];
    setStampedIds(next);
    try {
      localStorage.setItem(STAMP_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    if (!exists) {
      setJustStampedId(postId);
      if (soundEnabled) playStampPress();
      window.setTimeout(() => setJustStampedId(null), 420);
    }
  };

  const handleShuffle = () => {
    if (displayPosts.length <= 1 || !currentPost) return;
    const candidates = displayPosts.filter((p) => p.id !== currentPost.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick) {
      if (soundEnabled) playPaperFlip();
      onNavigate({ view: 'post', slug: pick.slug });
    }
  };

  const handleSelectPost = (slug: string) => {
    if (soundEnabled) playPaperFlip();
    onNavigate({ view: 'post', slug });
  };

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-12 lg:gap-16">
          <div className="space-y-5">
            <div className="h-4 w-40 bg-paper-2 animate-pulse" />
            <div className="h-12 w-3/4 bg-paper-2 animate-pulse" />
            <div className="h-px w-full bg-rule my-8" />
            <div className="space-y-3">
              <div className="h-4 w-full bg-paper-2 animate-pulse" />
              <div className="h-4 w-11/12 bg-paper-2 animate-pulse" />
              <div className="h-4 w-4/5 bg-paper-2 animate-pulse" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-4 w-28 bg-paper-2 animate-pulse" />
            <div className="h-14 w-full border-t border-rule pt-3" />
            <div className="h-14 w-full border-t border-rule pt-3" />
            <div className="h-14 w-full border-t border-rule pt-3" />
          </div>
        </div>
      </div>
    );
  }

  if (!currentPost) {
    return (
      <div className="relative max-w-[1200px] mx-auto px-6 sm:px-8 py-16 sm:py-24 overflow-hidden folio-page-in">
        {/* Soft oversized vermilion sun disc resting calmly in the margin */}
        <div
          aria-hidden="true"
          className="folio-sun-disc hidden sm:block absolute right-8 top-12 w-56 h-56 pointer-events-none"
        />

        <div className="relative max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3 mb-4">
            {getTimeOfDayGreeting()}
          </p>
          <h1 className="font-serif text-[clamp(2.25rem,4.5vw,3.4rem)] font-semibold leading-[1.12] tracking-tight text-ink text-balance">
            {settings.blogTitle}
          </h1>
          <p className="mt-5 font-serif text-lg sm:text-xl text-ink-2 leading-relaxed max-w-xl">
            {settings.tagline}
          </p>

          <div className="mt-12 border-t border-rule pt-8">
            <h2 className="font-serif text-2xl font-medium text-ink">
              The first page is still blank
            </h2>
            <p className="mt-3 text-[0.95rem] text-ink-2 leading-relaxed max-w-lg">
              {isAdmin
                ? 'Start writing your first entry directly here, or open Admin to load three optional starter entries so you can explore the layout first.'
                : 'No published entries yet. Quiet pages waiting to be written.'}
            </p>
            {isAdmin && (
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'editor' })}
                  className="accent-btn px-5 py-2.5 text-sm font-medium rounded-sm inline-flex items-center gap-2 cursor-pointer focus-ring"
                >
                  <PenLine size={15} />
                  Write first entry
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'admin' })}
                  className="px-4 py-2.5 text-sm font-medium text-ink border border-rule-2 hover:border-ink rounded-sm transition-colors cursor-pointer focus-ring"
                >
                  Open Admin
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const sanitizedHtml = sanitizePostHtml(currentPost.contentHtml);
  const currentDate =
    currentPost.publishedAt?.toDate() ?? currentPost.createdAt?.toDate() ?? null;
  const recentRail = displayPosts.slice(0, 7);
  const isStamped = stampedIds.includes(currentPost.id);
  const pct = Math.round(readProgress * 100);

  return (
    <>
      {/* Razor-thin orange sun reading thread along the top edge of the viewport */}
      <div
        aria-hidden="true"
        className="folio-reading-thread"
        style={{ transform: `scaleX(${readProgress})` }}
      />

      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 py-10 sm:py-14">
        {/* Quiet masthead when viewing Journal root */}
        {!activePost && (
          <div className="mb-10 pb-8 border-b border-rule flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3 mb-2">
                {getTimeOfDayGreeting()}
              </p>
              <p className="font-serif text-[1.08rem] text-ink-2 leading-relaxed max-w-xl">
                {settings.tagline}
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-ink-3 whitespace-nowrap shrink-0">
              {displayPosts.filter((p) => p.status === 'published').length}{' '}
              {displayPosts.filter((p) => p.status === 'published').length === 1
                ? 'published entry'
                : 'published entries'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-12 lg:gap-16 items-start">
          {/* Primary Reading Column */}
          <article key={currentPost.id} className={`${widthClass} w-full folio-page-in`}>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-ink-3">
              <span>No. {formatEntryNumber(currentPost.entryNumber)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatReadableDate(currentDate)}</span>
              <span aria-hidden="true">·</span>
              <span>{currentPost.readingMinutes} min read</span>
              {currentPost.topic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-ink-2">{currentPost.topic}</span>
                </>
              )}
              {currentPost.status === 'draft' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans font-medium accent-text">Draft</span>
                </>
              )}
            </div>

            <h1 className="mt-4 font-serif text-[clamp(2rem,3.8vw,3rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-ink text-balance">
              {currentPost.title}
            </h1>

            {isAdmin && (
              <div className="mt-5 flex items-center gap-5 text-xs font-sans text-ink-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'editor', postId: currentPost.id })}
                  className="accent-text hover:underline underline-offset-4 cursor-pointer focus-ring rounded-sm"
                >
                  Edit this entry
                </button>
                <span aria-hidden="true" className="text-rule-2">
                  /
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'admin' })}
                  className="hover:text-ink hover:underline underline-offset-4 cursor-pointer focus-ring rounded-sm"
                >
                  Manage entries
                </button>
              </div>
            )}

            <div className="my-8 h-px bg-rule" />

            <div
              className={proseClass}
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />

            {/* Playful quiet keepsake: press a vermilion sun seal onto the bottom of a page */}
            <div className="mt-14 pt-6 border-t border-rule flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => handleToggleStamp(currentPost.id)}
                  aria-pressed={isStamped}
                  className={`inline-flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium rounded-sm border transition-all cursor-pointer focus-ring ${
                    isStamped
                      ? 'accent-border accent-bg-soft accent-text'
                      : 'border-rule-2 text-ink-2 hover:text-ink hover:border-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 rounded-full inline-block transition-transform ${
                      isStamped ? 'folio-stamp-pressed' : 'opacity-45'
                    }`}
                    style={{ backgroundColor: 'var(--folio-sun)' }}
                  />
                  <span>{isStamped ? 'Page marked' : 'Mark this page'}</span>
                </button>

                <span className="font-mono text-xs tabular-nums text-ink-3 hidden sm:inline">
                  {currentPost.authorName} · {currentPost.wordCount} words
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) playPaperFlip();
                  onNavigate({ view: 'archive' });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-sans text-ink-2 hover:text-ink transition-colors cursor-pointer focus-ring rounded-sm"
              >
                Browse full archive
                <ArrowRight size={13} />
              </button>
            </div>
            {justStampedId === currentPost.id && (
              <p
                role="status"
                className="mt-2.5 font-serif italic text-xs accent-text folio-page-in"
              >
                Folded the corner with a quiet sun mark.
              </p>
            )}
          </article>

          {/* Quiet Functionalist Index Rail */}
          <aside
            aria-label="Recent entries"
            className="lg:sticky lg:top-24 lg:border-l lg:border-rule lg:pl-8 pt-8 lg:pt-0 border-t border-rule lg:border-t-0"
          >
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-sans text-xs font-medium tracking-[0.04em] text-ink-3">
                Recent entries
              </h2>
              <div className="flex items-center gap-3">
                {displayPosts.length > 1 && (
                  <button
                    type="button"
                    onClick={handleShuffle}
                    title="Open a random entry"
                    className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
                  >
                    <Shuffle size={11} />
                    Shuffle
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'archive' })}
                  className="text-xs text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 cursor-pointer focus-ring rounded-sm"
                >
                  All
                </button>
              </div>
            </div>

            <ul className="divide-y divide-rule border-t border-b border-rule">
              {recentRail.map((post) => {
                const selected = post.id === currentPost.id;
                const marked = stampedIds.includes(post.id);
                const date = post.publishedAt?.toDate() ?? post.createdAt?.toDate() ?? null;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectPost(post.slug)}
                      className={`w-full text-left py-3.5 transition-colors cursor-pointer focus-ring rounded-sm group ${
                        selected ? 'accent-text' : 'text-ink'
                      }`}
                    >
                      <p
                        className={`font-serif text-[0.98rem] leading-snug line-clamp-2 ${
                          selected
                            ? 'font-semibold'
                            : 'font-medium group-hover:text-[var(--folio-accent)]'
                        }`}
                      >
                        {post.title}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-ink-3">
                        <span>{formatEntryNumber(post.entryNumber)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatLedgerDate(date)}</span>
                        {marked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              aria-label="Marked"
                              className="w-2 h-2 rounded-full inline-block"
                              style={{ backgroundColor: 'var(--folio-sun)' }}
                            />
                          </>
                        )}
                        {post.status === 'draft' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans accent-text">Draft</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Quiet Reading Compass */}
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

            {isAdmin && (
              <div className="mt-6 pt-5 border-t border-rule flex flex-col items-start gap-2.5 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'settings' })}
                  className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 cursor-pointer focus-ring rounded-sm"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'admin' })}
                  className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 cursor-pointer focus-ring rounded-sm"
                >
                  Mini Admin
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
