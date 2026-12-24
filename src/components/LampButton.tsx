import { Moon, Sun, Sunset } from 'lucide-react';
import type { LampMode } from '../types/blog';

const LAMPS = {
  paper: { label: 'Paper', Icon: Sun },
  golden: { label: 'Golden', Icon: Sunset },
  dusk: { label: 'Dusk', Icon: Moon },
} as const;

interface LampButtonProps {
  mode: LampMode;
  onCycle: () => void;
  showLabel?: boolean;
}

export function LampButton({ mode, onCycle, showLabel }: LampButtonProps) {
  const { label, Icon } = LAMPS[mode];
  return (
    <button
      type="button"
      onClick={onCycle}
      title={`Switch reading lamp (currently ${label})`}
      aria-label={`Switch reading lamp, currently ${label}`}
      className={`inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0 ${
        showLabel ? '' : 'p-2 text-ink-2'
      }`}
    >
      <Icon size={showLabel ? 13 : 17} />
      {showLabel && <span>{label}</span>}
    </button>
  );
}
