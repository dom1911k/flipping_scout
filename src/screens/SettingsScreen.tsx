import type { Nav } from '../App';
import { RowButton, Screen, Section } from '../components/ui';
import { UpdateCard } from '../components/Updates';

export function SettingsScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Settings" onBack={nav.back}>
      <UpdateCard />
      <RowButton title="Data and backup" detail="Daily backup, send a copy, restore" onClick={() => nav.open('data')} />
      <RowButton title="Phone tests" detail="Rest timer, barcode scanner, label reading" onClick={() => nav.open('phoneTests')} />
      <Section label="Later">
        <p className="text-[15px] leading-relaxed text-ink-soft">
          You, your gym, exercises, meal times, reminders and your phase get their settings as each part is built.
        </p>
      </Section>
    </Screen>
  );
}
