import { Utensils } from 'lucide-react';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Empty, Screen } from '../components/ui';

export function EatScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Eat" right={<Gear nav={nav} />}>
      <Empty icon={<Utensils size={24} />} title="Today’s meals will be here">
        <p>
          Breakfast, lunch, snack, dinner and in between, with your usual breakfast filled in and confirmed in one tap. A day you
          didn’t log shows as not tracked, never as zero.
        </p>
        <p className="text-ink-faint">Arrives in Stage 1b. Scanning, search and targets follow in Stage 2.</p>
      </Empty>
    </Screen>
  );
}
