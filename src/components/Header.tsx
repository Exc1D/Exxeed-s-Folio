import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute } from '../types/blog';

interface HeaderProps {
  blogTitle: string;
  route: AppRoute;
  isAdmin: boolean;
  signingIn: boolean;
  headerSunReady: boolean;
  onNavigate: (route: AppRoute) => void;
  onSignIn: () => void;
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
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (view: string) => {
    if (view === 'journal') return route.view === 'journal' || route.view === 'post';
    if (view === 'admin') return route.view === 'admin' || route.view === 'editor';
    return route.view === view;
  };

  const handleNav = (next: AppRoute) => {
    setMobileOpen(false);
    onNavigate(next);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-[var(--bg-header)] backdrop-blur-[3px] transition-colors duration-300">
      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Signature orange sun mark + single-line Fraunces wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ view: 'journal' })}
          className="group inline-flex items-center gap-2.5 text-ink hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-ring rounded-sm"
        >
          <span
            id="folio-header-sun"
            aria-hidden="true"
            className={`folio-mark-sun ${headerSunReady ? '' : 'is-waiting'}`}
          />
          <span
            className={`folio-mark-word text-[1.55rem] font-semibold ${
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
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-2"
        >
          {(isAdmin ? [...PUBLIC_NAV_ITEMS, ...ADMIN_NAV_ITEMS] : PUBLIC_NAV_ITEMS).map((item) => {
            const active = isActive(item.view);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav({ view: item.view })}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-ring rounded-sm ${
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
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Owner primary action (hidden from public visitors) */}
        <div className="flex items-center gap-3 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav({ view: 'editor' })}
              className="accent-btn px-4 py-2 text-sm font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer focus-ring"
            >
              New Entry
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav({ view: item.view })}
                className={`text-left py-2.5 px-2 text-sm font-medium rounded-sm cursor-pointer transition-colors focus-ring ${
                  active ? 'text-ink bg-paper-2/70' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
