import React, { useMemo, useState } from 'react';
import { Search, Shuffle } from 'lucide-react';
import type { AppRoute, PostRecord } from '../types/blog';
import { formatEntryNumber, formatLedgerDate } from '../lib/sanitize';
import { playPaperFlip } from '../lib/deskAudio';

interface ArchiveViewProps {
  posts: PostRecord[];
  isAdmin: boolean;
  soundEnabled: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function ArchiveView({ posts, isAdmin, soundEnabled, onNavigate }: ArchiveViewProps) {
  const [queryText, setQueryText] = useState('');
  const [topicFilter, setTopicFilter] = useState<string>('all');

  const visiblePosts = useMemo(
    () => (isAdmin ? posts : posts.filter((p) => p.status === 'published')),
    [posts, isAdmin],
  );

  const topics = useMemo(() => {
    const set = new Set<string>();
    visiblePosts.forEach((p) => {
      if (p.topic.trim()) set.add(p.topic.trim());
    });
    return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [visiblePosts]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return visiblePosts.filter((post) => {
      const matchesTopic = topicFilter === 'all' || post.topic.trim() === topicFilter;
      if (!matchesTopic) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.topic.toLowerCase().includes(q)
      );
    });
  }, [visiblePosts, queryText, topicFilter]);

  const handleSurprise = () => {
    if (visiblePosts.length === 0) return;
    const pick = visiblePosts[Math.floor(Math.random() * visiblePosts.length)];
    if (soundEnabled) playPaperFlip();
    onNavigate({ view: 'post', slug: pick.slug });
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
              A complete index of entries arranged in reading order.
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
            role="tablist"
            aria-label="Filter entries by topic"
            className="flex flex-wrap items-center gap-1"
          >
            {topics.map((topic) => {
              const active = topicFilter === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTopicFilter(topic)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring ${
                    active
                      ? 'bg-ink text-sheet'
                      : 'text-ink-2 hover:text-ink hover:bg-paper-2'
                  }`}
                >
                  {topic === 'all' ? 'All entries' : topic}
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
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search titles or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-[var(--folio-accent)]"
            />
          </label>
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="py-16 text-center border-b border-rule">
          <p className="font-serif text-lg text-ink">No entries match that filter</p>
          <p className="mt-2 text-sm text-ink-2">
            Try clearing your search term or selecting all topics.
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
        <ul className="divide-y divide-rule border-b border-rule">
          {filtered.map((post) => {
            const date = post.publishedAt?.toDate() ?? post.createdAt?.toDate() ?? null;
            return (
              <li key={post.id}>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'post', slug: post.slug })}
                  className="w-full text-left py-6 grid grid-cols-1 sm:grid-cols-[64px_minmax(0,1fr)_140px] gap-2 sm:gap-6 items-baseline group cursor-pointer focus-ring rounded-sm"
                >
                  <span className="font-mono text-xs tabular-nums text-ink-3">
                    {formatEntryNumber(post.entryNumber)}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h2 className="font-serif text-xl font-semibold text-ink group-hover:text-[var(--folio-accent)] transition-colors">
                        {post.title}
                      </h2>
                      {post.status === 'draft' && (
                        <span className="text-xs font-sans font-medium accent-text">Draft</span>
                      )}
                      {post.pinned && (
                        <span className="text-xs font-sans text-ink-3">Pinned</span>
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
                    {formatLedgerDate(date)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
