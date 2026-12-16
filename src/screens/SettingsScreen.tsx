import { Archive, FlaskConical } from 'lucide-react';
import type { Nav } from '../App';
import { RowButton, Screen } from '../components/ui';
import { UpdateCard } from '../components/Updates';

export function SettingsScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Settings" onBack={nav.back}>
      <RowButton icon={<Archive size={22} />} title="Data and backup" detail="Daily backup, send a copy, restore" onClick={() => nav.open('data')} />
      <UpdateCard />
      <RowButton
        icon={<FlaskConical size={22} />}
        title="Phone tests"
        detail="Rest timer, barcode scanner, label reading"
        onClick={() => nav.open('phoneTests')}
      />
      <p className="px-1 pt-2 text-[14px] leading-relaxed text-ink-faint">
        You, your gym, exercises, meal times, reminders and your phase get their settings as each part is built.
      </p>
    </Screen>
  );
}
