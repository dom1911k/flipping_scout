import { FlaskConical } from 'lucide-react';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Button, Card, Screen } from '../components/ui';
import { UpdateNotice } from '../components/Updates';
import { afterMidnight, dayKey } from '../lib/day';

const LONG_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export function todayLabel(now = Date.now()) {
  const label = LONG_DAY.format(new Date(`${dayKey(now)}T12:00`));
  return afterMidnight(now) ? `${label} · after midnight` : label;
}

/**
 * Stage 0: there is nothing to train or eat yet, so the one obvious next thing is the phone
 * tests. From Stage 1a this screen changes with the time of day (§10.1).
 */
export function TodayScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Today" subtitle={todayLabel()} right={<Gear nav={nav} />}>
      <UpdateNotice />
      <Card className="px-5 py-6">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <FlaskConical size={24} />
        </div>
        <h2 className="text-[22px] leading-snug">Next: three quick tests on your phone</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          Before any training is built on it, check that the rest timer rings with the screen off, the barcode scanner opens, and
          a nutrition label can be read. About 10 minutes, most of it waiting for the timer.
        </p>
        <Button big className="mt-4 w-full" onClick={() => nav.open('phoneTests')}>
          Start the phone tests
        </Button>
      </Card>
      <p className="px-1 text-[14px] leading-relaxed text-ink-faint">
        Your first workout comes with the next version: a short quick start, then straight into Upper A.
      </p>
    </Screen>
  );
}
