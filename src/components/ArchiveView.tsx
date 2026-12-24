import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Shuffle } from 'lucide-react';
import type { PostRecord } from '../types/blog';
import { formatEntryNumber, formatLedgerDate, stripHtmlToText } from '../lib/sanitize';
import { playPaperFlip } from '../lib/deskAudio';
import { chronological, loadStampedIds, postDate } from '../lib/posts';
import { Link, useNavigate } from '../lib/router';

interface ArchiveViewProps {
  posts: PostRecord[];
  isAdmin: boolean;
  loading: boolean;
  soundEnabled: boolean;
}

const MARKED_FILTER = '\u0000marked';

export function ArchiveView({ posts, isAdmin, loading, soundEnabled }: ArchiveViewProps) {
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [queryText, setQueryText] = useState(
    () => new URLSearchParams(window.location.search).get('q') ?? '',
  );
  const [topicFilter, setTopicFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has('marked') ? MARKED_FILTER : (params.get('topic') ?? 'all');
  });
  const [stampedIds] = useState(loadStampedIds);

  // Keep the search in the address bar so Back, reload and sharing all keep it.
  useEffect(() => {
    const params = new URLSearchParams();
    if (queryText) params.set('q', queryText);
    if (topicFilter === MARKED_FILTER) params.set('marked', '1');
    else if (topicFilter !== 'all') params.set('topic', topicFilter);
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `/archive${search ? `?${search}` : ''}`,
    );
  }, [queryText, topicFilter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visiblePosts = useMemo(
    () => (isAdmin ? posts : posts.filter((p) => p.status === 'published')),
    [posts, isAdmin],
  );

  const topics = useMemo(() => {
    const set = new Set<string>();
    visiblePosts.forEach((p) => {
      if (p.topic.trim()) set.add(p.topic.trim());
    });
    const list = ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
    if (visiblePosts.some((p) => stampedIds.includes(p.id))) list.push(MARKED_FILTER);
    return list;
  }, [visiblePosts, stampedIds]);

  // Search reads the whole page, not only its title.
  const searchable = useMemo(
    () =>
      new Map(
        visiblePosts.map((p) => [
          p.id,
          `${p.title} ${p.topic} ${p.excerpt} ${stripHtmlToText(p.contentHtml)}`.toLowerCase(),
        ]),
      ),
    [visiblePosts],
  );

  const filtered = useMemo(() => {
    const words = queryText.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return visiblePosts.filter((post) => {
      if (topicFilter === MARKED_FILTER) {
        if (!stampedIds.includes(post.id)) return false;
      } else if (topicFilter !== 'all' && post.topic.trim() !== topicFilter) {
        return false;
      }
      const text = searchable.get(post.id) ?? '';
      return words.every((word) => text.includes(word));
    });
  }, [visiblePosts, searchable, queryText, topicFilter, stampedIds]);

  // Pinned pages first, then one shelf per year.
  const shelves = useMemo(() => {
    const groups = new Map<string, PostRecord[]>();
    const pinned = filtered.filter((p) => p.pinned);
    if (pinned.length) groups.set('Pinned', chronological(pinned));
    chronological(filtered.filter((p) => !p.pinned)).forEach((post) => {
      const year = String(postDate(post)?.getFullYear() ?? 'Undated');
      groups.set(year, [...(groups.get(year) ?? []), post]);
    });
    return Array.from(groups);
  }, [filtered]);

  const handleSurprise = () => {
    if (visiblePosts.length === 0) return;
    const pick = visiblePosts[Math.floor(Math.random() * visiblePosts.length)];
    if (soundEnabled) playPaperFlip();
    navigate({ view: 'post', slug: pick.slug });
  };

  return (
    <div className="max-w-[1000px] mx-auto px-6 sm:px-8 py-12 sm:py-16 folio-page-in">
      <header className="pb-8 border-b border-rule">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight text-ink">
              Archive
            </h1>
            <p className="mt-2.5 text-[0.96rem] text-ink-2 max-w-xl leading-relaxed">
              A complete index of entries, shelved by year.
            </p>
          </div>
          {visiblePosts.length > 1 && (
            <button
              type="button"
              onClick={handleSurprise}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink border border-rule-2 hover:border-ink bg-sheet rounded-sm cursor-pointer focus-ring transition-colors whitespace-nowrap shrink-0"
            >
              <Shuffle size={13} />
              Draw a random page
            </button>
          )}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Interactive topic filter buttons */}
          <div
            role="group"
            aria-label="Filter entries by topic"
            className="flex flex-wrap items-center gap-1"
          >
            {topics.map((topic) => {
              const active = topicFilter === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTopicFilter(topic)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring ${
                    active
                      ? 'bg-ink text-sheet'
                      : 'text-ink-2 hover:text-ink hover:bg-paper-2'
                  }`}
                >
                  {topic === 'all' ? 'All entries' : topic === MARKED_FILTER ? 'Marked' : topic}
                </button>
              );
            })}
          </div>

          <label className="relative block sm:w-64 shrink-0">
            <span className="sr-only">Search archive</span>
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none"
            />
            <input
              ref={searchRef}
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search every page  ( / )"
              className="w-full pl-9 pr-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-[var(--folio-accent)]"
            />
          </label>
        </div>
      </header>

      {loading ? (
        <div className="py-8 space-y-6" aria-label="Loading entries">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 bg-paper-2 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center border-b border-rule">
          <p className="font-serif text-lg text-ink">
            {visiblePosts.length === 0 ? 'Nothing is shelved yet' : 'No entries match that filter'}
          </p>
          <p className="mt-2 text-sm text-ink-2">
            {visiblePosts.length === 0
              ? 'Quiet pages waiting to be written.'
              : 'Try clearing your search term or selecting all entries.'}
          </p>
          {(queryText || topicFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setTopicFilter('all');
              }}
              className="mt-5 px-4 py-2 text-xs font-medium border border-rule-2 hover:border-ink rounded-sm cursor-pointer focus-ring"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        shelves.map(([shelf, shelfPosts]) => (
          <section key={shelf} aria-label={shelf} className="border-b border-rule">
            <h2 className="pt-7 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3 flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-sun inline-block"
              />
              {shelf}
            </h2>
            <ul className="divide-y divide-rule">
              {shelfPosts.map((post) => (
                <li key={post.id}>
                  <Link
                    to={{ view: 'post', slug: post.slug }}
                    className="py-6 grid grid-cols-1 sm:grid-cols-[64px_minmax(0,1fr)_140px] gap-2 sm:gap-6 items-baseline group focus-ring rounded-sm"
                  >
                    <span className="font-mono text-xs tabular-nums text-ink-3">
                      {formatEntryNumber(post.entryNumber)}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <h3 className="font-serif text-xl font-semibold text-ink group-hover:text-[var(--folio-accent)] transition-colors">
                          {post.title}
                        </h3>
                        {post.status === 'draft' && (
                          <span className="text-xs font-sans font-medium accent-text">Draft</span>
                        )}
                        {stampedIds.includes(post.id) && (
                          <span
                            role="img"
                            aria-label="Marked"
                            className="w-2 h-2 rounded-full inline-block bg-sun"
                          />
                        )}
                      </div>
                      {post.excerpt && (
                        <p className="mt-1.5 text-sm text-ink-2 leading-relaxed line-clamp-2 max-w-2xl">
                          {post.excerpt}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-2 text-xs text-ink-3">
                        {post.topic && (
                          <>
                            <span>{post.topic}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="font-mono tabular-nums">{post.readingMinutes} min read</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{post.wordCount} words</span>
                      </div>
                    </div>

                    <span className="font-mono text-xs tabular-nums text-ink-3 sm:text-right whitespace-nowrap">
                      {formatLedgerDate(postDate(post))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
