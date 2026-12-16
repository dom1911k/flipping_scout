import { Dumbbell } from 'lucide-react';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Empty, Screen } from '../components/ui';

export function TrainScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Train" right={<Gear nav={nav} />}>
      <Empty icon={<Dumbbell size={24} />} title="Your next session will be here">
        <p>
          Upper A, Lower A, Upper B, Lower B, in a queue: the next one simply waits for you, nothing is ever overdue. Each comes as
          Full, Short or Minimum.
        </p>
        <p>Below it: the queue, your programme, the exercises and your history.</p>
        <p className="text-ink-faint">Arrives in the next version, with a 3-minute quick start.</p>
      </Empty>
    </Screen>
  );
}
