import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  LogOut,
  PenLine,
  Pin,
  Search,
  Trash2,
} from 'lucide-react';
import type { AppRoute, PostRecord, PostStatus } from '../types/blog';
import { formatEntryNumber, formatLedgerDate } from '../lib/sanitize';

interface AdminViewProps {
  authReady: boolean;
  posts: PostRecord[];
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail: string | null;
  authError: string | null;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onNavigate: (route: AppRoute) => void;
  onToggleStatus: (post: PostRecord, next: PostStatus) => Promise<void>;
  onTogglePin: (post: PostRecord) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onSeedStarters: () => Promise<void>;
}

export function AdminView({
  authReady,
  posts,
  isSignedIn,
  isAdmin,
  userEmail,
  authError,
  signingIn,
  onSignIn,
  onSignOut,
  onNavigate,
  onToggleStatus,
  onTogglePin,
  onDelete,
  onSeedStarters,
}: AdminViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const draftCount = posts.filter((p) => p.status === 'draft').length;
  const totalWords = posts.reduce((sum, p) => sum + p.wordCount, 0);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [posts, statusFilter, searchText]);

  const handleExportJson = () => {
    const exportData = posts.map((p) => ({
      entryNumber: p.entryNumber,
      title: p.title,
      slug: p.slug,
      topic: p.topic,
      status: p.status,
      excerpt: p.excerpt,
      contentHtml: p.contentHtml,
      pinned: p.pinned,
      wordCount: p.wordCount,
      readingMinutes: p.readingMinutes,
      authorName: p.authorName,
      updatedAt: p.updatedAt?.toDate().toISOString() ?? null,
      createdAt: p.createdAt?.toDate().toISOString() ?? null,
      publishedAt: p.publishedAt?.toDate().toISOString() ?? null,
    }));
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `folio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded JSON backup of your entries.');
  };

  const handleToggleStatus = async (post: PostRecord) => {
    setBusyId(post.id);
    setFeedback(null);
    const next: PostStatus = post.status === 'published' ? 'draft' : 'published';
    try {
      await onToggleStatus(post, next);
      setFeedback(next === 'published' ? `Published "${post.title}".` : `Moved "${post.title}" to drafts.`);
    } catch {
      setFeedback(`Couldn’t update "${post.title}". Check your connection and try again.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePin = async (post: PostRecord) => {
    setBusyId(post.id);
    setFeedback(null);
    try {
      await onTogglePin(post);
    } catch {
      setFeedback(`Couldn’t pin "${post.title}". Check your connection and try again.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (post: PostRecord) => {
    setBusyId(post.id);
    setFeedback(null);
    try {
      await onDelete(post.id);
      setConfirmDeleteId(null);
      setFeedback(`Deleted "${post.title}".`);
    } catch {
      setFeedback(`Couldn’t delete "${post.title}". It is still on the shelf.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      await onSeedStarters();
      setFeedback('Added three starter entries so you can test reading and editing.');
    } catch {
      setFeedback('Couldn’t add the starter entries. Please try again.');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <p role="status" className="py-28 text-center font-serif italic text-ink-3">
        Unlocking the desk…
      </p>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="max-w-[540px] mx-auto px-6 py-20 sm:py-28">
        <div className="border border-rule bg-sheet p-8 sm:p-10">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Admin desk
          </h1>
          <p className="mt-3 text-sm text-ink-2 leading-relaxed">
            Sign in with the owner Google account to write new entries, manage drafts, and adjust your journal settings.
          </p>
          {authError && (
            <p role="alert" className="mt-4 text-xs text-[#8f1811]">
              {authError}
            </p>
          )}
          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="accent-btn px-5 py-2.5 text-sm font-medium rounded-sm cursor-pointer focus-ring disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'journal' })}
              className="px-4 py-2.5 text-sm text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
            >
              Back to journal
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-[540px] mx-auto px-6 py-20 sm:py-28">
        <div className="border border-rule bg-sheet p-8 sm:p-10">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Read-only account
          </h1>
          <p className="mt-3 text-sm text-ink-2 leading-relaxed">
            You are signed in as <span className="font-mono text-xs text-ink">{userEmail}</span>. Only the owner of this journal can create, edit, or delete entries.
          </p>
          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-sm font-medium border border-rule-2 hover:border-ink rounded-sm cursor-pointer focus-ring"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'journal' })}
              className="px-4 py-2 text-sm text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
            >
              Return to journal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto px-6 sm:px-8 py-12 sm:py-16">
      <header className="pb-8 border-b border-rule flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight text-ink">
            Mini Admin
          </h1>
          <p className="mt-2 text-sm text-ink-2">
            Manage drafts, published entries, and backups directly from the browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {posts.length > 0 && (
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink border border-rule-2 hover:border-ink bg-sheet rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
            >
              <Download size={13} />
              Export backup
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink-2 hover:text-ink border border-rule bg-sheet rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
          >
            <LogOut size={13} />
            Sign out
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'editor' })}
            className="accent-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
          >
            <PenLine size={13} />
            New Entry
          </button>
        </div>
      </header>

      {/* Quiet typographic summary row */}
      <div className="grid grid-cols-3 border-b border-rule divide-x divide-rule">
        <div className="py-5 pr-4">
          <p className="text-xs text-ink-3">Published</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {publishedCount}
          </p>
        </div>
        <div className="py-5 px-4 sm:px-6">
          <p className="text-xs text-ink-3">Drafts</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {draftCount}
          </p>
        </div>
        <div className="py-5 pl-4 sm:pl-6">
          <p className="text-xs text-ink-3">Total words</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
            {totalWords.toLocaleString()}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="mt-6 px-4 py-2.5 text-xs text-ink accent-bg-soft border border-rule rounded-sm"
        >
          {feedback}
        </div>
      )}

      {/* Filter & search controls */}
      <div className="mt-7 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div role="tablist" aria-label="Filter entries by status" className="flex items-center gap-1">
          {(['all', 'published', 'draft'] as const).map((status) => {
            const active = statusFilter === status;
            const label =
              status === 'all'
                ? 'All'
                : status === 'published'
                  ? 'Published'
                  : 'Drafts';
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-colors focus-ring whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-ink text-sheet'
                    : 'text-ink-2 hover:text-ink hover:bg-paper-2'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <label className="relative block sm:w-64 shrink-0">
          <span className="sr-only">Search entries</span>
          <Search
            size={14}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none"
          />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter entries..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-[var(--folio-accent)]"
          />
        </label>
      </div>

      {/* Entry Ledger */}
      {posts.length === 0 ? (
        <div className="border-t border-b border-rule py-16 text-center">
          <h2 className="font-serif text-xl font-medium text-ink">
            Your ledger is ready
          </h2>
          <p className="mt-2 text-sm text-ink-2 max-w-md mx-auto leading-relaxed">
            Write your first entry from scratch, or add three sample entries to preview how published posts, drafts, and formatting look.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'editor' })}
              className="accent-btn px-4 py-2 text-sm font-medium rounded-sm cursor-pointer focus-ring"
            >
              Write first entry
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="px-4 py-2 text-sm font-medium text-ink border border-rule-2 hover:border-ink bg-sheet rounded-sm cursor-pointer focus-ring disabled:opacity-60"
            >
              {seeding ? 'Adding...' : 'Add 3 starter entries'}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border-t border-b border-rule py-12 text-center text-sm text-ink-2">
          No entries match this filter.
        </div>
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {filtered.map((post) => {
            const busy = busyId === post.id;
            const date = post.publishedAt?.toDate() ?? post.createdAt?.toDate() ?? null;
            const confirmingDelete = confirmDeleteId === post.id;

            return (
              <li
                key={post.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex items-start gap-4">
                  <span className="font-mono text-xs tabular-nums text-ink-3 pt-1 shrink-0 w-9">
                    {formatEntryNumber(post.entryNumber)}
                  </span>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'editor', postId: post.id })}
                      className="text-left font-serif text-lg font-semibold text-ink hover:text-[var(--folio-accent)] transition-colors cursor-pointer focus-ring rounded-sm truncate block max-w-full"
                    >
                      {post.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-3">
                      <span
                        className={
                          post.status === 'published'
                            ? 'text-ink font-medium'
                            : 'accent-text font-medium'
                        }
                      >
                        {post.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatLedgerDate(date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{post.wordCount} words</span>
                      {post.topic && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{post.topic}</span>
                        </>
                      )}
                      {post.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Pinned</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline row actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-13 md:pl-0">
                  {confirmingDelete ? (
                    <>
                      <span className="text-xs text-[#8f1811] mr-1">Delete permanently?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirmDelete(post)}
                        className="px-2.5 py-1 text-xs font-medium text-white bg-[#9e1b14] hover:bg-[#8f1811] rounded-sm cursor-pointer focus-ring disabled:opacity-60"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 text-xs text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onNavigate({ view: 'editor', postId: post.id })}
                        className="px-2.5 py-1 text-xs font-medium text-ink border border-rule hover:border-ink bg-sheet rounded-sm cursor-pointer focus-ring"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleStatus(post)}
                        className="px-2.5 py-1 text-xs text-ink-2 hover:text-ink border border-rule bg-sheet rounded-sm cursor-pointer focus-ring disabled:opacity-60"
                      >
                        {post.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTogglePin(post)}
                        title={post.pinned ? 'Unpin entry' : 'Pin entry to top'}
                        aria-label={post.pinned ? 'Unpin entry' : 'Pin entry'}
                        className={`p-1.5 border rounded-sm cursor-pointer focus-ring disabled:opacity-60 ${
                          post.pinned
                            ? 'accent-border accent-text accent-bg-soft'
                            : 'border-rule text-ink-3 hover:text-ink bg-sheet'
                        }`}
                      >
                        <Pin size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ view: 'post', slug: post.slug })}
                        title="Open entry"
                        aria-label="Open entry"
                        className="p-1.5 border border-rule text-ink-3 hover:text-ink bg-sheet rounded-sm cursor-pointer focus-ring"
                      >
                        <ExternalLink size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(post.id)}
                        title="Delete entry"
                        aria-label="Delete entry"
                        className="p-1.5 border border-rule text-ink-3 hover:text-[#9e1b14] hover:border-[rgba(143,24,17,0.35)] bg-sheet rounded-sm cursor-pointer focus-ring"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
