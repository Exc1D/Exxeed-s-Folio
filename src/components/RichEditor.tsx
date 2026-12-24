import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Code,
  Eye,
  Feather,
  FileCode2,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  PROMPT_DECK,
  SCHEMA_LIMITS,
  type PostInput,
  type PostRecord,
  type PostStatus,
  type SiteSettings,
} from '../types/blog';
import {
  buildExcerpt,
  computeWordCountAndReadingTime,
  generateSlug,
  isValidSafeUrl,
  sanitizePostHtml,
} from '../lib/sanitize';
import { playPaperFlip, playSoftKeyTick } from '../lib/deskAudio';
import { applyBlockShortcut } from '../lib/editorShortcuts';
import { readStoredJson, writeStored } from '../lib/storage';

interface RichEditorProps {
  existingPost: PostRecord | null;
  defaultEntryNumber: number;
  settings: SiteSettings;
  soundEnabled: boolean;
  onSave: (input: PostInput) => Promise<void>;
  onCancel: () => void;
}

const COZY_PAGE_GOAL = 250;

interface Draft {
  title: string;
  slug: string;
  topic: string;
  excerpt: string;
  html: string;
  entryNumber: number;
  pinned: boolean;
}

interface StoredDraft {
  draft: Draft;
  savedAt: number;
  baseUpdatedAt: number;
}

const draftKey = (postId?: string) => `folio_draft_${postId ?? 'new'}`;

export function RichEditor({
  existingPost,
  defaultEntryNumber,
  settings,
  soundEnabled,
  onSave,
  onCancel,
}: RichEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  // What is on the shelf right now, to compare against and to fall back to.
  const [saved, setSaved] = useState<Draft>(() => {
    const auto =
      existingPost && existingPost.excerpt === buildExcerpt(existingPost.contentHtml);
    return {
      title: existingPost?.title ?? '',
      slug: existingPost?.slug ?? '',
      topic: existingPost?.topic ?? '',
      // An automatic summary stays blank here so it keeps following the text.
      excerpt: auto ? '' : (existingPost?.excerpt ?? ''),
      html: existingPost?.contentHtml ?? '',
      entryNumber: existingPost?.entryNumber ?? defaultEntryNumber,
      pinned: existingPost?.pinned ?? false,
    };
  });
  const [recovered, setRecovered] = useState(() => {
    const stored = readStoredJson<StoredDraft>(draftKey(existingPost?.id));
    return stored?.draft && typeof stored.draft.html === 'string' ? stored : null;
  });
  const initial = recovered?.draft ?? saved;

  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(existingPost));
  const [topic, setTopic] = useState(initial.topic);
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [entryNumber, setEntryNumber] = useState(initial.entryNumber);
  const [pinned, setPinned] = useState(initial.pinned);
  const [html, setHtml] = useState(initial.html);
  const [previewMode, setPreviewMode] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showMeta, setShowMeta] = useState(false);
  const [savingStatus, setSavingStatus] = useState<PostStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [promptIndex, setPromptIndex] = useState(() =>
    Math.floor(Math.random() * PROMPT_DECK.length),
  );
  const [promptTick, setPromptTick] = useState(0);

  // Inline link popover state (avoids browser prompt/alert inside iframes)
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    if (editorRef.current && !previewMode) {
      if (editorRef.current.innerHTML !== html) {
        editorRef.current.innerHTML = html;
      }
      document.execCommand('defaultParagraphSeparator', false, 'p');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode]);

  useEffect(() => {
    if (!slugTouched && title.trim()) {
      setSlug(generateSlug(title));
    }
  }, [title, slugTouched]);

  const { wordCount, readingMinutes } = useMemo(
    () => computeWordCountAndReadingTime(html),
    [html],
  );

  const draft: Draft = { title, slug, topic, excerpt, html, entryNumber, pinned };
  // A new page has no content until something is actually written on it.
  const dirty = existingPost
    ? (Object.keys(draft) as (keyof Draft)[]).some((k) => draft[k] !== saved[k])
    : Boolean(title.trim() || wordCount || topic.trim() || excerpt.trim());

  const postId = existingPost?.id;
  const baseUpdatedAt = existingPost?.updatedAt?.toMillis() ?? 0;

  // Keep unsaved words in this browser, so a closed tab never costs a page.
  const pendingRef = useRef<() => void>(() => {});
  pendingRef.current = () => {
    writeStored(
      draftKey(postId),
      dirty ? JSON.stringify({ draft, savedAt: Date.now(), baseUpdatedAt }) : null,
    );
  };
  useEffect(() => {
    const timer = window.setTimeout(() => pendingRef.current(), 500);
    return () => window.clearTimeout(timer);
  }, [title, slug, topic, excerpt, html, entryNumber, pinned, dirty]);
  useEffect(() => {
    const flush = () => pendingRef.current();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const discardRecovered = () => {
    setTitle(saved.title);
    setSlug(saved.slug);
    setTopic(saved.topic);
    setExcerpt(saved.excerpt);
    setEntryNumber(saved.entryNumber);
    setPinned(saved.pinned);
    setHtml(saved.html);
    if (editorRef.current) editorRef.current.innerHTML = saved.html;
    setRecovered(null);
    writeStored(draftKey(postId), null);
  };

  const syncHtml = useCallback(() => {
    if (editorRef.current) {
      setHtml(editorRef.current.innerHTML);
    }
  }, []);

  const captureSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const execFormat = (command: string, value?: string) => {
    if (previewMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    syncHtml();
  };

  const toggleBlock = (tag: 'H2' | 'H3' | 'BLOCKQUOTE' | 'PRE' | 'P') => {
    if (previewMode) return;
    editorRef.current?.focus();
    const current = String(document.queryCommandValue('formatBlock') || '').toUpperCase();
    const target = current === tag ? 'P' : tag;
    document.execCommand('formatBlock', false, `<${target}>`);
    syncHtml();
  };

  const insertInlineCode = () => {
    if (previewMode) return;
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const selectedText = range.toString();
    const code = document.createElement('code');
    code.textContent = selectedText || 'code';
    range.deleteContents();
    range.insertNode(code);
    range.setStartAfter(code);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    syncHtml();
  };

  const handleOpenLink = () => {
    captureSelection();
    setLinkError(null);
    setLinkUrl('https://');
    setLinkOpen((prev) => !prev);
  };

  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSafeUrl(linkUrl)) {
      setLinkError('Enter a link starting with https://, http://, or mailto:');
      return;
    }
    editorRef.current?.focus();
    restoreSelection();
    const href = linkUrl.trim();
    if (window.getSelection()?.isCollapsed) {
      // Nothing selected: set the address itself down as the link text.
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.textContent = href.replace(/^(https?:\/\/|mailto:)/i, '');
      document.execCommand('insertHTML', false, anchor.outerHTML);
    } else {
      document.execCommand('createLink', false, href);
    }
    syncHtml();
    setLinkOpen(false);
    setLinkError(null);
  };

  const handleSave = useCallback(
    async (status: PostStatus) => {
      setErrorMsg(null);
      setSavedNotice(null);

      const cleanTitle = title.trim();
      if (!cleanTitle) {
        setErrorMsg('Give your entry a title before saving.');
        return;
      }

      const rawHtml = previewMode ? html : editorRef.current?.innerHTML ?? html;
      const cleanHtml = sanitizePostHtml(rawHtml);

      if (savingStatus) return;
      if (cleanHtml.length > SCHEMA_LIMITS.contentHtmlMax) {
        setErrorMsg('This entry is longer than the maximum supported length.');
        return;
      }

      const safeSlug = generateSlug(slug.trim() || cleanTitle);
      const snapshot: Draft = { title, slug, topic, excerpt, html: rawHtml, entryNumber, pinned };

      setSavingStatus(status);
      try {
        await onSave({
          title: cleanTitle.slice(0, SCHEMA_LIMITS.titleMax),
          slug: safeSlug,
          excerpt: excerpt.trim().slice(0, SCHEMA_LIMITS.excerptMax),
          contentHtml: cleanHtml,
          status,
          topic: topic.trim().slice(0, SCHEMA_LIMITS.topicMax),
          entryNumber: Math.max(1, Math.floor(Number(entryNumber) || defaultEntryNumber)),
          pinned,
          authorName: existingPost?.authorName || settings.authorDisplayName,
        });
        setSaved(snapshot);
        setHtml((current) => (current === html ? rawHtml : current));
        setRecovered(null);
        writeStored(draftKey(postId), null);
        // Publishing closes the desk; its parting autosave must not bring the words back.
        pendingRef.current = () => writeStored(draftKey(postId), null);
        setSavedNotice(status === 'published' ? 'Published to your journal.' : 'Draft saved.');
      } catch {
        setErrorMsg('Could not save this entry. Please check your connection and try again.');
      } finally {
        setSavingStatus(null);
      }
    },
    [
      title,
      previewMode,
      html,
      slug,
      excerpt,
      topic,
      entryNumber,
      defaultEntryNumber,
      pinned,
      savingStatus,
      postId,
      existingPost?.authorName,
      settings.authorDisplayName,
      onSave,
    ],
  );

  // Keyboard shortcut Cmd/Ctrl + S to save, Esc to leave Focus mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave(existingPost?.status ?? 'draft');
      } else if (e.key === 'Escape' && focusMode) {
        setFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, existingPost?.status, focusMode]);

  const handleKeyDownEditor = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleOpenLink();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (soundEnabled && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) {
      playSoftKeyTick();
    }
    if (e.key === ' ' && editorRef.current && applyBlockShortcut(editorRef.current)) {
      e.preventDefault();
      syncHtml();
    }
  };

  // Pasted text arrives without the fonts and colours of wherever it came from.
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const rich = e.clipboardData.getData('text/html');
    if (!rich) return;
    e.preventDefault();
    document.execCommand('insertHTML', false, sanitizePostHtml(rich));
    syncHtml();
  };

  const handleFlipPrompt = () => {
    if (soundEnabled) playPaperFlip();
    setPromptIndex((prev) => (prev + 1) % PROMPT_DECK.length);
    setPromptTick((prev) => prev + 1);
  };

  const goalProgress = Math.min(1, wordCount / COZY_PAGE_GOAL);
  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - goalProgress);
  const currentPrompt = PROMPT_DECK[promptIndex];

  const proseClass = `folio-prose ${
    settings.proseFont === 'sans' ? 'prose-sans' : 'prose-serif'
  } scale-${settings.fontScale}`;

  const toolbarButtons: {
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    shortcut?: string;
  }[] = [
    { label: 'Bold', icon: <Bold size={15} />, onClick: () => execFormat('bold'), shortcut: 'B' },
    { label: 'Italic', icon: <Italic size={15} />, onClick: () => execFormat('italic'), shortcut: 'I' },
    {
      label: 'Underline',
      icon: <Underline size={15} />,
      onClick: () => execFormat('underline'),
      shortcut: 'U',
    },
    {
      label: 'Strikethrough',
      icon: <Strikethrough size={15} />,
      onClick: () => execFormat('strikeThrough'),
    },
    { label: 'Heading 2', icon: <Heading2 size={15} />, onClick: () => toggleBlock('H2') },
    { label: 'Heading 3', icon: <Heading3 size={15} />, onClick: () => toggleBlock('H3') },
    {
      label: 'Bullet list',
      icon: <List size={15} />,
      onClick: () => execFormat('insertUnorderedList'),
    },
    {
      label: 'Numbered list',
      icon: <ListOrdered size={15} />,
      onClick: () => execFormat('insertOrderedList'),
    },
    { label: 'Quote', icon: <Quote size={15} />, onClick: () => toggleBlock('BLOCKQUOTE') },
    { label: 'Inline code', icon: <Code size={15} />, onClick: insertInlineCode },
    { label: 'Code block', icon: <FileCode2 size={15} />, onClick: () => toggleBlock('PRE') },
    { label: 'Insert link', icon: <Link2 size={15} />, onClick: handleOpenLink, shortcut: 'K' },
    {
      label: 'Divider line',
      icon: <Minus size={15} />,
      onClick: () => execFormat('insertHorizontalRule'),
    },
    {
      label: 'Clear formatting',
      icon: <RemoveFormatting size={15} />,
      onClick: () => execFormat('removeFormat'),
    },
  ];

  return (
    <div className="max-w-[1040px] mx-auto px-6 sm:px-8 py-8 sm:py-12">
      {/* Calm action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-rule">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} />
          Back to Admin
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFocusMode((prev) => !prev)}
            title={focusMode ? 'Show sidebar (Esc)' : 'Clear the desk'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink border border-rule bg-sheet rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
          >
            {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {focusMode ? 'Show desk' : 'Focus'}
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink border border-rule bg-sheet rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
          >
            {previewMode ? <PenLine size={13} /> : <Eye size={13} />}
            {previewMode ? 'Edit' : 'Preview'}
          </button>

          <button
            type="button"
            disabled={savingStatus !== null}
            onClick={() => void handleSave('draft')}
            className="px-3.5 py-2 text-xs font-medium text-ink border border-rule-2 hover:border-ink bg-sheet rounded-sm cursor-pointer focus-ring disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {savingStatus === 'draft' ? 'Saving...' : 'Save Draft'}
          </button>

          <button
            type="button"
            disabled={savingStatus !== null}
            onClick={() => void handleSave('published')}
            className="accent-btn px-4 py-2 text-xs font-medium rounded-sm cursor-pointer focus-ring disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {savingStatus === 'published'
              ? 'Publishing...'
              : existingPost?.status === 'published'
                ? 'Update Entry'
                : 'Publish'}
          </button>
        </div>
      </div>

      {recovered && (
        <div
          role="status"
          className="mt-5 px-4 py-3 text-sm text-ink accent-bg-soft border border-rule rounded-sm flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            Picked up your unsaved words from{' '}
            {new Date(recovered.savedAt).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
            .
            {recovered.baseUpdatedAt !== baseUpdatedAt &&
              ' The saved entry has changed since then, so read it over before saving.'}
          </span>
          <button
            type="button"
            onClick={discardRecovered}
            className="text-xs font-medium underline underline-offset-4 cursor-pointer focus-ring rounded-sm"
          >
            Discard them
          </button>
        </div>
      )}

      {/* Feedback messages */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-5 px-4 py-3 text-sm text-[#8f1811] bg-[rgba(158,27,20,0.08)] border border-[rgba(143,24,17,0.28)] rounded-sm"
        >
          {errorMsg}
        </div>
      )}
      {savedNotice && !errorMsg && !dirty && (
        <div
          role="status"
          className="mt-5 px-4 py-3 text-sm text-ink accent-bg-soft border border-rule rounded-sm"
        >
          {savedNotice}
        </div>
      )}

      <div
        className={`mt-8 grid grid-cols-1 gap-10 lg:gap-12 items-start ${
          focusMode
            ? 'max-w-[720px] mx-auto'
            : 'lg:grid-cols-[minmax(0,1fr)_240px]'
        }`}
      >
        {/* Centered Writing Canvas */}
        <div className="min-w-0">
          {/* Sleek horizontal formatting toolbar */}
          {!previewMode && (
            <div className="sticky top-16 z-20 mb-6 bg-sheet border border-rule rounded-sm px-2 py-1.5 flex flex-wrap items-center gap-0.5">
              {toolbarButtons.map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  title={btn.shortcut ? `${btn.label} (Ctrl+${btn.shortcut})` : btn.label}
                  aria-label={btn.label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={btn.onClick}
                  className="p-2 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-sm transition-colors cursor-pointer focus-ring"
                >
                  {btn.icon}
                </button>
              ))}

              <span aria-hidden="true" className="mx-1 h-4 w-px bg-rule" />

              <button
                type="button"
                title="Undo"
                aria-label="Undo"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('undo')}
                className="p-2 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-sm cursor-pointer focus-ring"
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                title="Redo"
                aria-label="Redo"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('redo')}
                className="p-2 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-sm cursor-pointer focus-ring"
              >
                <Redo2 size={15} />
              </button>
            </div>
          )}

          {/* Inline link inserter */}
          {linkOpen && !previewMode && (
            <form
              onSubmit={handleApplyLink}
              className="mb-6 p-3.5 bg-sheet border border-rule-2 rounded-sm flex flex-col sm:flex-row sm:items-center gap-2.5"
            >
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                autoFocus
                className="flex-1 px-3 py-1.5 text-sm bg-paper border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="accent-btn px-3 py-1.5 text-xs font-medium rounded-sm cursor-pointer focus-ring"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() => setLinkOpen(false)}
                  className="px-3 py-1.5 text-xs text-ink-2 hover:text-ink cursor-pointer focus-ring rounded-sm"
                >
                  Cancel
                </button>
              </div>
              {linkError && <p className="text-xs text-[#8f1811] sm:ml-2">{linkError}</p>}
            </form>
          )}

          {/* Title input */}
          <label className="sr-only" htmlFor="entry-title">
            Entry title
          </label>
          <input
            id="entry-title"
            type="text"
            value={title}
            maxLength={SCHEMA_LIMITS.titleMax}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title of this entry"
            disabled={previewMode}
            className="w-full bg-transparent font-serif text-[clamp(1.9rem,3.4vw,2.6rem)] font-semibold leading-tight tracking-tight text-ink placeholder:text-ink-3 focus:outline-none disabled:opacity-100"
          />

          <div className="my-5 h-px bg-rule" />

          {/* Writing canvas or live sanitized preview */}
          {previewMode ? (
            <div
              className={`${proseClass} folio-drop-cap min-h-[360px]`}
              dangerouslySetInnerHTML={{
                __html: sanitizePostHtml(
                  html || '<p><em>Nothing written yet. Switch back to Edit to start typing.</em></p>',
                ),
              }}
            />
          ) : (
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Entry body"
              data-placeholder="Start writing here. Try ## for a heading, > for a quote, - for a list..."
              onInput={syncHtml}
              onBlur={syncHtml}
              onKeyDown={handleKeyDownEditor}
              onPaste={handlePaste}
              className={`${proseClass} folio-editor-surface min-h-[420px] pb-16`}
            />
          )}
        </div>

        {/* Quiet Metadata & Prompt Side Rail */}
        {!focusMode && (
        <aside className="lg:border-l lg:border-rule lg:pl-7 pt-7 lg:pt-0 border-t border-rule lg:border-t-0 space-y-6">
          {/* Rising-sun word goal ring + entry stats */}
          <div className="pb-5 border-b border-rule flex items-center gap-3.5">
            <svg
              width="30"
              height="30"
              viewBox="0 0 30 30"
              aria-hidden="true"
              className="shrink-0 -rotate-90"
            >
              <circle
                cx="15"
                cy="15"
                r={ringRadius}
                fill="none"
                stroke="var(--bd-rule)"
                strokeWidth="2.5"
              />
              <circle
                cx="15"
                cy="15"
                r={ringRadius}
                fill="none"
                stroke="var(--folio-sun)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.22,1,0.36,1)' }}
              />
            </svg>
            <div className="font-mono text-xs tabular-nums text-ink leading-snug">
              <p>
                {wordCount} <span className="text-ink-3">/ {COZY_PAGE_GOAL}</span>
              </p>
              <p className="text-ink-2 font-sans text-[11px]">
                {wordCount >= COZY_PAGE_GOAL
                  ? 'A full page kept.'
                  : `${readingMinutes} min read`}
              </p>
              <p className="text-ink-3 font-sans text-[11px]" aria-live="polite">
                {dirty ? 'Unsaved, held in this browser' : existingPost ? 'All saved' : 'Blank page'}
              </p>
            </div>
          </div>

          {/* Entry fields */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="entry-topic"
                className="block text-xs font-medium text-ink-2 mb-1.5"
              >
                Topic
              </label>
              <input
                id="entry-topic"
                type="text"
                maxLength={SCHEMA_LIMITS.topicMax}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Reflections, Worlds"
                className="w-full px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-[var(--folio-accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="entry-excerpt"
                className="block text-xs font-medium text-ink-2 mb-1.5"
              >
                Short summary (optional)
              </label>
              <textarea
                id="entry-excerpt"
                rows={3}
                maxLength={SCHEMA_LIMITS.excerptMax}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Auto-filled from your opening line if left blank."
                className="w-full px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-[var(--folio-accent)] resize-none leading-relaxed"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMeta((prev) => !prev)}
              className="text-xs text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 cursor-pointer focus-ring rounded-sm"
            >
              {showMeta ? 'Hide index options' : 'More index options'}
            </button>

            {showMeta && (
              <div className="space-y-4 pt-2">
                <div>
                  <label
                    htmlFor="entry-slug"
                    className="block text-xs font-medium text-ink-2 mb-1.5"
                  >
                    URL slug
                  </label>
                  <input
                    id="entry-slug"
                    type="text"
                    maxLength={SCHEMA_LIMITS.slugMax}
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    className="w-full px-3 py-2 font-mono text-xs bg-sheet border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="entry-number"
                    className="block text-xs font-medium text-ink-2 mb-1.5"
                  >
                    Ledger number
                  </label>
                  <input
                    id="entry-number"
                    type="number"
                    min={1}
                    max={999999}
                    value={entryNumber}
                    onChange={(e) => setEntryNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono text-xs tabular-nums bg-sheet border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[var(--folio-accent)] w-4 h-4 rounded-sm"
                  />
                  Pin to top of journal
                </label>
              </div>
            )}
          </div>

          {/* Categorized Prompt Deck */}
          {settings.showWritingPrompts && (
            <div className="pt-5 border-t border-rule">
              <div className="flex items-center justify-between mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3">
                  <Feather size={12} aria-hidden="true" />
                  {currentPrompt.category}
                </span>
                <button
                  type="button"
                  onClick={handleFlipPrompt}
                  className="text-xs text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 cursor-pointer focus-ring rounded-sm"
                >
                  Flip a card
                </button>
              </div>
              <p
                key={promptTick}
                className="font-serif italic text-sm leading-relaxed text-ink-2 folio-page-in"
              >
                {currentPrompt.text}
              </p>
            </div>
          )}
        </aside>
        )}
      </div>
    </div>
  );
}
