import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Link2, PenLine, Shuffle } from 'lucide-react';
import type { PostRecord, SiteSettings } from '../types/blog';
import { chronological, loadStampedIds, postDate, saveStampedIds } from '../lib/posts';
import { Link, useNavigate } from '../lib/router';
import { ReadingThread } from './ReadingThread';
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
  soundEnabled: boolean;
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
}: JournalViewProps) {
  const navigate = useNavigate();
  const displayPosts = useMemo(
    () => (isAdmin ? posts : posts.filter((p) => p.status === 'published')),
    [posts, isAdmin],
  );
  const currentPost = activePost ?? displayPosts[0] ?? null;

  const [stampedIds, setStampedIds] = useState<string[]>(loadStampedIds);
  const [justStampedId, setJustStampedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const articleRef = useRef<HTMLElement | null>(null);

  const sanitizedHtml = useMemo(
    () => sanitizePostHtml(currentPost?.contentHtml ?? ''),
    [currentPost?.contentHtml],
  );

  const { older, newer } = useMemo(() => {
    const ordered = chronological(displayPosts);
    const i = ordered.findIndex((p) => p.id === currentPost?.id);
    return {
      older: i >= 0 ? (ordered[i + 1] ?? null) : null,
      newer: i > 0 ? ordered[i - 1] : null,
    };
  }, [displayPosts, currentPost?.id]);

  // Left and right arrows turn the page, like a book.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, pre, [contenteditable="true"]')) return;
      const next = e.key === 'ArrowLeft' ? older : e.key === 'ArrowRight' ? newer : null;
      if (!next) return;
      if (soundEnabled) playPaperFlip();
      navigate({ view: 'post', slug: next.slug });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [older, newer, soundEnabled, navigate]);

  useEffect(() => setCopied(false), [currentPost?.id]);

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
    saveStampedIds(next);
    if (!exists) {
      setJustStampedId(postId);
      if (soundEnabled) playStampPress();
      window.setTimeout(() => setJustStampedId(null), 1800);
    }
  };

  const handleCopyLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/post/${encodeURIComponent(slug)}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleShuffle = () => {
    if (displayPosts.length <= 1 || !currentPost) return;
    const candidates = displayPosts.filter((p) => p.id !== currentPost.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (soundEnabled) playPaperFlip();
    navigate({ view: 'post', slug: pick.slug });
  };

  const flip = () => {
    if (soundEnabled) playPaperFlip();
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
                  onClick={() => navigate({ view: 'editor' })}
                  className="accent-btn px-5 py-2.5 text-sm font-medium rounded-sm inline-flex items-center gap-2 cursor-pointer focus-ring"
                >
                  <PenLine size={15} />
                  Write first entry
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'admin' })}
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

  const currentDate = postDate(currentPost);
  const recentRail = displayPosts.slice(0, 7);
  const isStamped = stampedIds.includes(currentPost.id);
  const publishedTotal = displayPosts.filter((p) => p.status === 'published').length;

  return (
    <>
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
              {publishedTotal}{' '}
              {publishedTotal === 1
                ? 'published entry'
                : 'published entries'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-12 lg:gap-16 items-start">
          {/* Primary Reading Column */}
          <article
            ref={articleRef}
            key={currentPost.id}
            className={`${widthClass} w-full min-w-0 folio-page-in`}
          >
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
                <Link
                  to={{ view: 'editor', postId: currentPost.id }}
                  className="accent-text hover:underline underline-offset-4 focus-ring rounded-sm"
                >
                  Edit this entry
                </Link>
                <span aria-hidden="true" className="text-rule-2">
                  /
                </span>
                <Link
                  to={{ view: 'admin' }}
                  className="hover:text-ink hover:underline underline-offset-4 focus-ring rounded-sm"
                >
                  Manage entries
                </Link>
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

              <div className="flex items-center gap-4 text-xs text-ink-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(currentPost.slug)}
                  className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer focus-ring rounded-sm"
                >
                  <Link2 size={13} />
                  <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
                </button>
                <Link
                  to={{ view: 'archive' }}
                  onClick={flip}
                  className="inline-flex items-center gap-1.5 hover:text-ink transition-colors focus-ring rounded-sm"
                >
                  Browse full archive
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
            {justStampedId === currentPost.id && (
              <p
                role="status"
                className="mt-2.5 font-serif italic text-xs accent-text folio-page-in"
              >
                Folded the corner with a quiet sun mark.
              </p>
            )}

            {(older || newer) && (
              <nav
                aria-label="Turn the page"
                className="folio-no-print mt-10 grid grid-cols-2 gap-px bg-rule border-t border-b border-rule"
              >
                {[
                  { post: older, label: 'Earlier page', align: 'text-left items-start', icon: true },
                  { post: newer, label: 'Later page', align: 'text-right items-end', icon: false },
                ].map(({ post, label, align, icon }) =>
                  post ? (
                    <Link
                      key={label}
                      to={{ view: 'post', slug: post.slug }}
                      onClick={flip}
                      className={`group flex flex-col gap-1.5 bg-paper py-5 ${icon ? 'pr-4' : 'pl-4'} ${align} focus-ring`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
                        {icon && <ArrowLeft size={11} />}
                        {label}
                        {!icon && <ArrowRight size={11} />}
                      </span>
                      <span className="font-serif text-base font-medium leading-snug text-ink line-clamp-2 group-hover:text-[var(--folio-accent)] transition-colors">
                        {post.title}
                      </span>
                    </Link>
                  ) : (
                    <span key={label} className="bg-paper" />
                  ),
                )}
              </nav>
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
                <Link
                  to={{ view: 'archive' }}
                  className="text-xs text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 focus-ring rounded-sm"
                >
                  All
                </Link>
              </div>
            </div>

            <ul className="divide-y divide-rule border-t border-b border-rule">
              {recentRail.map((post) => {
                const selected = post.id === currentPost.id;
                const marked = stampedIds.includes(post.id);
                const date = postDate(post);
                return (
                  <li key={post.id}>
                    <Link
                      to={{ view: 'post', slug: post.slug }}
                      onClick={flip}
                      aria-current={selected ? 'page' : undefined}
                      className={`block py-3.5 transition-colors focus-ring rounded-sm group ${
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
                    </Link>
                  </li>
                );
              })}
            </ul>

            <ReadingThread key={currentPost.id} target={articleRef} />

            {isAdmin && (
              <div className="mt-6 pt-5 border-t border-rule flex flex-col items-start gap-2.5 text-sm">
                <Link
                  to={{ view: 'settings' }}
                  className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 focus-ring rounded-sm"
                >
                  Settings
                </Link>
                <Link
                  to={{ view: 'admin' }}
                  className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 focus-ring rounded-sm"
                >
                  Mini Admin
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
