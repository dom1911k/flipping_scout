import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Button, Screen, Section } from '../components/ui';
import { UpdateNotice } from '../components/Updates';
import { afterMidnight, dayKey } from '../lib/day';

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Wed 16 Dec", or "Wed 16 Dec · after midnight" between midnight and 04:00 (the day before still counts). */
export function todayLabel(now = Date.now()) {
  const label = SHORT_DAY.format(new Date(`${dayKey(now)}T12:00`)).replace(',', '');
  return afterMidnight(now) ? `${label} · after midnight` : label;
}

/**
 * Stage 0: there is nothing to train or eat yet, so the one obvious next thing is the phone
 * tests. From Stage 1a this screen changes with the time of day (§10.1).
 */
export function TodayScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Today" meta={todayLabel()} right={<Gear nav={nav} />}>
      <UpdateNotice />
      <Section n="01" label="Phone tests" right="about 10 min">
        <p className="text-[18px] leading-snug">
          Three quick tests before any training is built on them: the rest timer with the screen off, the barcode scanner, and reading
          a nutrition label.
        </p>
        <Button big className="w-full" onClick={() => nav.open('phoneTests')}>
          Start the phone tests
        </Button>
      </Section>
      <Section n="02" label="Then">
        <p className="text-[16px] leading-relaxed text-ink-soft">
          Your first workout comes with the next version: a short quick start, then straight into Upper A.
        </p>
      </Section>
    </Screen>
  );
}
