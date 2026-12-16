import { Settings } from 'lucide-react';
import type { Nav } from '../App';

/** The settings button, top right on every tab. */
export function Gear({ nav }: { nav: Nav }) {
  return (
    <button
      onClick={() => nav.open('settings')}
      aria-label="Settings"
      className="-mr-3 flex h-12 w-12 shrink-0 items-center justify-center text-ink active:bg-fill"
    >
      <Settings size={23} strokeWidth={1.5} />
    </button>
  );
}
