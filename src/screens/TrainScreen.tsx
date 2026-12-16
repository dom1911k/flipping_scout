import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Empty, Screen } from '../components/ui';

export function TrainScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Train" right={<Gear nav={nav} />}>
      <Empty label="Not yet" title="Your next session will be here">
        <p>
          Upper A, Lower A, Upper B, Lower B, in a queue: the next one simply waits for you, nothing is ever overdue. Each comes as
          Full, Short or Minimum.
        </p>
        <p>Below it: the queue, your programme, the exercises and your history.</p>
      </Empty>
      <Empty label="Comes with" title="A 3-minute quick start">
        <p>Your gym, when you last trained, and anything that hurts. Then straight into the first session.</p>
      </Empty>
    </Screen>
  );
}
