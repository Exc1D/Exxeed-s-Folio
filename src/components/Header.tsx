import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, LampMode } from '../types/blog';
import { Link } from '../lib/router';
import { LampButton } from './LampButton';

interface HeaderProps {
  blogTitle: string;
  route: AppRoute;
  isAdmin: boolean;
  headerSunReady: boolean;
  lampMode: LampMode;
  onCycleLamp: () => void;
}

const PUBLIC_NAV_ITEMS: { label: string; view: 'journal' | 'archive' | 'about' }[] = [
  { label: 'Journal', view: 'journal' },
  { label: 'Archive', view: 'archive' },
  { label: 'About', view: 'about' },
];

const ADMIN_NAV_ITEMS: { label: string; view: 'admin' | 'settings' }[] = [
  { label: 'Admin', view: 'admin' },
  { label: 'Settings', view: 'settings' },
];

export function Header({
  blogTitle,
  route,
  isAdmin,
  headerSunReady,
  lampMode,
  onCycleLamp,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [route]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isActive = (view: string) => {
    if (view === 'journal') return route.view === 'journal' || route.view === 'post';
    if (view === 'admin') return route.view === 'admin' || route.view === 'editor';
    return route.view === view;
  };

  return (
    <header className="folio-no-print sticky top-0 z-30 border-b border-rule bg-[var(--bg-header)] backdrop-blur-[3px] transition-colors duration-300">
      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Signature orange sun mark + single-line Fraunces wordmark */}
        <Link
          to={{ view: 'journal' }}
          className="group inline-flex items-center gap-2.5 text-ink hover:opacity-90 transition-opacity whitespace-nowrap min-w-0 focus-ring rounded-sm"
        >
          <span
            id="folio-header-sun"
            aria-hidden="true"
            className={`folio-mark-sun ${headerSunReady ? '' : 'is-waiting'}`}
          />
          <span
            className={`folio-mark-word text-[1.55rem] font-semibold truncate py-1 ${
              headerSunReady ? '' : 'is-waiting'
            }`}
          >
            {blogTitle === 'Folio' ? (
              <>
                Fo<em className="italic font-normal tracking-[-0.04em]">lio</em>
              </>
            ) : (
              blogTitle
            )}
          </span>
        </Link>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-2"
        >
          {(isAdmin ? [...PUBLIC_NAV_ITEMS, ...ADMIN_NAV_ITEMS] : PUBLIC_NAV_ITEMS).map((item) => {
            const active = isActive(item.view);
            return (
              <Link
                key={item.view}
                to={{ view: item.view }}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-ring rounded-sm ${
                  active ? 'text-ink' : 'hover:text-ink'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[2px] h-[1.5px] bg-ink"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Owner primary action (hidden from public visitors) */}
        <div className="flex items-center gap-2 shrink-0">
          <LampButton mode={lampMode} onCycle={onCycleLamp} />
          {isAdmin && (
            <Link
              to={{ view: 'editor' }}
              className="accent-btn px-3 sm:px-4 py-2 text-sm font-medium rounded-sm whitespace-nowrap shrink-0 focus-ring"
            >
              New Entry
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-ink hover:bg-paper-2 rounded-sm cursor-pointer focus-ring"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Compact mobile menu drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-rule bg-sheet px-6 py-4 flex flex-col gap-1"
        >
          {(isAdmin ? [...PUBLIC_NAV_ITEMS, ...ADMIN_NAV_ITEMS] : PUBLIC_NAV_ITEMS).map((item) => {
            const active = isActive(item.view);
            return (
              <Link
                key={item.view}
                to={{ view: item.view }}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`text-left py-2.5 px-2 text-sm font-medium rounded-sm transition-colors focus-ring ${
                  active ? 'text-ink bg-paper-2/70' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
