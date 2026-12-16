import { ChartLine } from 'lucide-react';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Empty, Screen } from '../components/ui';

export function ProgressScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Progress" right={<Gear nav={nav} />}>
      <Empty icon={<ChartLine size={24} />} title="Your trend and lifts will be here">
        <p>
          Your weight trend against the band your phase expects, your main lifts against your old bests, and your goals. A chart
          only appears once there’s something to draw.
        </p>
        <p className="text-ink-faint">Lifts arrive in the next version, weigh-ins in Stage 1b.</p>
      </Empty>
    </Screen>
  );
}
