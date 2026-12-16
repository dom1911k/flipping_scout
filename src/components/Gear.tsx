import { Settings } from 'lucide-react';
import type { Nav } from '../App';

/** The settings button, top right on every tab. */
export function Gear({ nav }: { nav: Nav }) {
  return (
    <button
      onClick={() => nav.open('settings')}
      aria-label="Settings"
      className="-mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-soft active:bg-line/60"
    >
      <Settings size={23} />
    </button>
  );
}
