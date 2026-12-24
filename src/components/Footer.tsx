import { useRef } from 'react';
import { CloudRain, Volume2, VolumeX } from 'lucide-react';
import type { LampMode } from '../types/blog';
import { Link, useNavigate } from '../lib/router';
import { LampButton } from './LampButton';

interface FooterProps {
  blogTitle: string;
  authorName: string;
  isAdmin: boolean;
  lampMode: LampMode;
  soundEnabled: boolean;
  rainEnabled: boolean;
  onCycleLamp: () => void;
  onToggleSound: () => void;
  onToggleRain: () => void;
}

const toggleClass = (on: boolean) =>
  `inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0 ${
    on ? 'accent-text font-medium' : 'hover:text-ink'
  }`;

export function Footer({
  blogTitle,
  authorName,
  isAdmin,
  lampMode,
  soundEnabled,
  rainEnabled,
  onCycleLamp,
  onToggleSound,
  onToggleRain,
}: FooterProps) {
  const navigate = useNavigate();

  // Discreet mobile/mouse trigger: three quick taps on the colophon open the Admin desk
  const tapRef = useRef({ count: 0, last: 0 });
  const handleColophonTap = () => {
    const now = Date.now();
    const count = now - tapRef.current.last > 1200 ? 1 : tapRef.current.count + 1;
    tapRef.current = { count, last: now };
    if (count >= 3) {
      tapRef.current = { count: 0, last: 0 };
      navigate({ view: 'admin' });
    }
  };

  return (
    <footer className="folio-no-print mt-16 border-t border-rule">
      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-ink-3">
        <span onClick={handleColophonTap} className="select-none">
          {blogTitle} · Kept by {authorName}
        </span>
        <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-3">
          {/* Quiet Mood Lamp + Ambient Desk controls */}
          <div className="flex items-center gap-3 pr-3 sm:pr-4 border-r border-rule">
            <LampButton mode={lampMode} onCycle={onCycleLamp} showLabel />
            <button
              type="button"
              onClick={onToggleRain}
              aria-pressed={rainEnabled}
              title={rainEnabled ? 'Turn off rain ambience' : 'Play gentle rain ambience'}
              className={toggleClass(rainEnabled)}
            >
              <CloudRain size={13} />
              <span>Rain</span>
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Mute page & key sounds' : 'Enable subtle page & key sounds'}
              className={toggleClass(soundEnabled)}
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span>Sound</span>
            </button>
          </div>

          <Link to={{ view: 'journal' }} className="hover:text-ink focus-ring rounded-sm">
            Journal
          </Link>
          <Link to={{ view: 'archive' }} className="hover:text-ink focus-ring rounded-sm">
            Archive
          </Link>
          <Link to={{ view: 'about' }} className="hover:text-ink focus-ring rounded-sm">
            About
          </Link>
          {isAdmin && (
            <Link to={{ view: 'settings' }} className="hover:text-ink focus-ring rounded-sm">
              Settings
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
