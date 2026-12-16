import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Empty, Screen } from '../components/ui';

export function EatScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Eat" right={<Gear nav={nav} />}>
      <Empty label="Not yet" title="Today’s meals will be here">
        <p>
          Breakfast, lunch, snack, dinner and in between, with your usual breakfast filled in and confirmed in one tap. A day you
          didn’t log shows as not tracked, never as zero.
        </p>
      </Empty>
      <Empty label="Later" title="Scanning, search and targets">
        <p>Barcodes, nutrition labels, the food database and your calorie and protein targets follow in Stage 2.</p>
      </Empty>
    </Screen>
  );
}
