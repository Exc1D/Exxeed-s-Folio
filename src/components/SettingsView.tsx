import React, { useEffect, useState } from 'react';
import {
  SCHEMA_LIMITS,
  type AccentTone,
  type FontScale,
  type ProseFont,
  type ReadingWidth,
  type SiteSettings,
} from '../types/blog';

interface SettingsViewProps {
  settings: SiteSettings;
  isAdmin: boolean;
  onSave: (next: Omit<SiteSettings, 'updatedBy' | 'updatedAt'>) => Promise<void>;
  onSignIn: () => void;
  onPreviewChange: (draft: Omit<SiteSettings, 'updatedBy' | 'updatedAt'>) => void;
}

const ACCENT_OPTIONS: { id: AccentTone; label: string; note: string; swatch: string }[] = [
  { id: 'verdigris', label: 'Sun', note: 'Vermilion default', swatch: '#e0461d' },
  { id: 'brass', label: 'Ochre', note: 'Warm earth amber', swatch: '#b37b3c' },
  { id: 'slate', label: 'Atlas Blue', note: 'Quiet steel blue', swatch: '#285e8a' },
];

export function SettingsView({
  settings,
  isAdmin,
  onSave,
  onSignIn,
  onPreviewChange,
}: SettingsViewProps) {
  const [form, setForm] = useState<Omit<SiteSettings, 'updatedBy' | 'updatedAt'>>({
    blogTitle: settings.blogTitle,
    tagline: settings.tagline,
    aboutText: settings.aboutText,
    authorDisplayName: settings.authorDisplayName,
    readingWidth: settings.readingWidth,
    proseFont: settings.proseFont,
    fontScale: settings.fontScale,
    showGridLines: settings.showGridLines,
    showWritingPrompts: settings.showWritingPrompts,
    accentTone: settings.accentTone,
  });

  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      blogTitle: settings.blogTitle,
      tagline: settings.tagline,
      aboutText: settings.aboutText,
      authorDisplayName: settings.authorDisplayName,
      readingWidth: settings.readingWidth,
      proseFont: settings.proseFont,
      fontScale: settings.fontScale,
      showGridLines: settings.showGridLines,
      showWritingPrompts: settings.showWritingPrompts,
      accentTone: settings.accentTone,
    });
  }, [settings]);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    setSavedNote(null);
    if (isAdmin) {
      onPreviewChange(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setErrorNote(null);
    setSavedNote(null);

    if (!form.blogTitle.trim()) {
      setErrorNote('Please enter a blog title.');
      return;
    }

    setSaving(true);
    try {
      await onSave(form);
      setSavedNote('Settings saved and applied across your journal.');
    } catch {
      setErrorNote('Could not save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto px-6 sm:px-8 py-12 sm:py-16">
      <header className="pb-8 border-b border-rule flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight text-ink">
            Mini Settings
          </h1>
          <p className="mt-2 text-sm text-ink-2">
            Shape your journal title, voice, typography, and reading grid in one calm place.
          </p>
        </div>

        {!isAdmin && (
          <button
            type="button"
            onClick={onSignIn}
            className="accent-btn px-4 py-2 text-xs font-medium rounded-sm cursor-pointer focus-ring whitespace-nowrap shrink-0"
          >
            Sign in to edit
          </button>
        )}
      </header>

      <form onSubmit={handleSubmit} className="mt-10 space-y-12">
        {/* Identity */}
        <section className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-6 md:gap-12">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Identity</h2>
            <p className="mt-1 text-xs text-ink-3 leading-relaxed">
              The wordmark, subtitle, and personal note visitors see.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="s-title" className="block text-xs font-medium text-ink-2 mb-1.5">
                Blog title
              </label>
              <input
                id="s-title"
                type="text"
                disabled={!isAdmin}
                maxLength={SCHEMA_LIMITS.blogTitleMax}
                value={form.blogTitle}
                onChange={(e) => updateField('blogTitle', e.target.value)}
                className="w-full max-w-sm px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)] disabled:opacity-75"
              />
            </div>

            <div>
              <label htmlFor="s-author" className="block text-xs font-medium text-ink-2 mb-1.5">
                Author display name
              </label>
              <input
                id="s-author"
                type="text"
                disabled={!isAdmin}
                maxLength={SCHEMA_LIMITS.authorNameMax}
                value={form.authorDisplayName}
                onChange={(e) => updateField('authorDisplayName', e.target.value)}
                className="w-full max-w-sm px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)] disabled:opacity-75"
              />
            </div>

            <div>
              <label htmlFor="s-tagline" className="block text-xs font-medium text-ink-2 mb-1.5">
                Masthead tagline
              </label>
              <input
                id="s-tagline"
                type="text"
                disabled={!isAdmin}
                maxLength={SCHEMA_LIMITS.taglineMax}
                value={form.tagline}
                onChange={(e) => updateField('tagline', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink focus:outline-none focus:border-[var(--folio-accent)] disabled:opacity-75"
              />
            </div>

            <div>
              <label htmlFor="s-about" className="block text-xs font-medium text-ink-2 mb-1.5">
                About page note
              </label>
              <textarea
                id="s-about"
                rows={5}
                disabled={!isAdmin}
                maxLength={SCHEMA_LIMITS.aboutTextMax}
                value={form.aboutText}
                onChange={(e) => updateField('aboutText', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-sheet border border-rule rounded-sm text-ink leading-relaxed focus:outline-none focus:border-[var(--folio-accent)] disabled:opacity-75"
              />
            </div>
          </div>
        </section>

        <div className="h-px bg-rule" />

        {/* Typography & Appearance */}
        <section className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-6 md:gap-12">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Reading desk</h2>
            <p className="mt-1 text-xs text-ink-3 leading-relaxed">
              Tune accent tone, typeface, measure, and the subtle drafting grid.
            </p>
          </div>

          <div className="space-y-6">
            {/* Accent tone */}
            <div>
              <p className="text-xs font-medium text-ink-2 mb-2.5">Accent tone</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ACCENT_OPTIONS.map((opt) => {
                  const active = form.accentTone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => updateField('accentTone', opt.id)}
                      className={`p-3 text-left border rounded-sm transition-colors cursor-pointer focus-ring disabled:opacity-70 ${
                        active
                          ? 'border-ink bg-sheet'
                          : 'border-rule bg-transparent hover:bg-sheet'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 rounded-sm shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span className="text-sm font-medium text-ink">{opt.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-ink-3">{opt.note}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Prose typeface */}
            <div>
              <p className="text-xs font-medium text-ink-2 mb-2.5">Entry typeface</p>
              <div className="inline-flex border border-rule rounded-sm overflow-hidden">
                {(['serif', 'sans'] as ProseFont[]).map((font) => {
                  const active = form.proseFont === font;
                  return (
                    <button
                      key={font}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => updateField('proseFont', font)}
                      className={`px-4 py-2 text-xs font-medium cursor-pointer transition-colors focus-ring ${
                        active
                          ? 'bg-ink text-sheet'
                          : 'bg-sheet text-ink-2 hover:text-ink'
                      }`}
                    >
                      {font === 'serif' ? 'Fraunces' : 'Archivo'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font size */}
            <div>
              <p className="text-xs font-medium text-ink-2 mb-2.5">Text size</p>
              <div className="inline-flex border border-rule rounded-sm overflow-hidden">
                {(['small', 'medium', 'large'] as FontScale[]).map((size) => {
                  const active = form.fontScale === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => updateField('fontScale', size)}
                      className={`px-4 py-2 text-xs font-medium capitalize cursor-pointer transition-colors focus-ring ${
                        active
                          ? 'bg-ink text-sheet'
                          : 'bg-sheet text-ink-2 hover:text-ink'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column width */}
            <div>
              <p className="text-xs font-medium text-ink-2 mb-2.5">Reading width</p>
              <div className="inline-flex border border-rule rounded-sm overflow-hidden">
                {(['narrow', 'standard', 'wide'] as ReadingWidth[]).map((width) => {
                  const active = form.readingWidth === width;
                  return (
                    <button
                      key={width}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => updateField('readingWidth', width)}
                      className={`px-4 py-2 text-xs font-medium capitalize cursor-pointer transition-colors focus-ring ${
                        active
                          ? 'bg-ink text-sheet'
                          : 'bg-sheet text-ink-2 hover:text-ink'
                      }`}
                    >
                      {width}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={form.showGridLines}
                  onChange={(e) => updateField('showGridLines', e.target.checked)}
                  className="mt-0.5 accent-[var(--folio-accent)] w-4 h-4 rounded-sm"
                />
                <span>
                  <span className="block text-sm text-ink">Show drafting grid</span>
                  <span className="block text-xs text-ink-3">
                    Faint ruled squares behind every page, like a notebook.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={form.showWritingPrompts}
                  onChange={(e) => updateField('showWritingPrompts', e.target.checked)}
                  className="mt-0.5 accent-[var(--folio-accent)] w-4 h-4 rounded-sm"
                />
                <span>
                  <span className="block text-sm text-ink">Show writing prompts</span>
                  <span className="block text-xs text-ink-3">
                    Displays a quiet optional prompt beside the editor when you want help starting.
                  </span>
                </span>
              </label>
            </div>
          </div>
        </section>

        {isAdmin && (
          <div className="pt-6 border-t border-rule flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs">
              {errorNote && (
                <span role="alert" className="text-[#8f1811]">
                  {errorNote}
                </span>
              )}
              {savedNote && !errorNote && (
                <span role="status" className="accent-text font-medium">
                  {savedNote}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="accent-btn px-5 py-2.5 text-sm font-medium rounded-sm cursor-pointer focus-ring disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
