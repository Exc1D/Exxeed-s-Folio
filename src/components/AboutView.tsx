import React from 'react';
import type { AppRoute, PostRecord, SiteSettings } from '../types/blog';

interface AboutViewProps {
  settings: SiteSettings;
  posts: PostRecord[];
  isAdmin: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function AboutView({ settings, posts, isAdmin, onNavigate }: AboutViewProps) {
  const published = posts.filter((p) => p.status === 'published');
  const totalWords = published.reduce((sum, p) => sum + p.wordCount, 0);
  const paragraphs = settings.aboutText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="max-w-[920px] mx-auto px-6 sm:px-8 py-12 sm:py-16 folio-page-in">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px] gap-12 items-start">
        <section>
          <h1 className="font-serif text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight text-ink">
            About
          </h1>
          <p className="mt-3 font-serif text-lg text-ink-2 leading-relaxed">
            {settings.tagline}
          </p>

          <div className="my-8 h-px bg-rule" />

          <div className="space-y-5 font-serif text-[1.08rem] leading-[1.78] text-ink max-w-[65ch]">
            {paragraphs.length > 0 ? (
              paragraphs.map((para, idx) => <p key={idx}>{para}</p>)
            ) : (
              <p className="text-ink-2">No bio written yet. Update it anytime in Settings.</p>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate({ view: 'settings' })}
              className="mt-10 px-4 py-2 text-xs font-medium text-ink border border-rule-2 hover:border-ink rounded-sm cursor-pointer focus-ring"
            >
              Edit About text in Settings
            </button>
          )}
        </section>

        <aside className="md:border-l md:border-rule md:pl-7 pt-7 md:pt-0 border-t border-rule md:border-t-0">
          <h2 className="text-xs font-medium tracking-[0.04em] text-ink-3 mb-4">
            Colophon
          </h2>
          <dl className="divide-y divide-rule border-t border-b border-rule text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-ink-2">Author</dt>
              <dd className="text-ink font-medium truncate">
                {settings.authorDisplayName}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-ink-2">Published</dt>
              <dd className="font-mono text-xs tabular-nums text-ink self-center">
                {published.length}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-ink-2">Words kept</dt>
              <dd className="font-mono text-xs tabular-nums text-ink self-center">
                {totalWords.toLocaleString()}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-ink-2">Typeface</dt>
              <dd className="text-ink text-xs self-center">
                {settings.proseFont === 'serif' ? 'Fraunces' : 'Archivo'}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
