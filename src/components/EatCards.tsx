import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Anchor } from '../engine/food';
import { round10, snackTime } from '../engine/targets';
import { ANCHORS_MAX, SNACK_SHARE } from '../engine/tuning';
import { dayKey } from '../lib/day';
import { useDayTargets } from './Targets';
import { saveAnchors } from '../lib/food';
import { newId } from '../lib/db';
import { answerSuggestion, reminderSuggestion, setReminder } from '../lib/reminders';
import { answerTooLittle, tooLittleNow } from '../lib/targets';
import { openFromAnywhere } from '../lib/navBus';
import { toast } from './Toast';
import { Button, Section } from './ui';

/**
 * §6.5 eating too little is a real alert: a plain card with a button that adds the meal.
 * "You've been around 500 kcal under for 3 days. Adding a snack at 16:30 would fix most of it."
 */
export const useTooLittle = (anchors: Anchor[] | undefined) => useLiveQuery(async () => (anchors ? ((await tooLittleNow(anchors)) ?? null) : undefined), [anchors]);

export function LowCard({ anchors }: { anchors: Anchor[] }) {
  const low = useTooLittle(anchors);
  if (!low) return null;
  return (
    <Section label="Eating too little">
      <LowBody anchors={anchors} low={low} />
    </Section>
  );
}

/** The card's text and buttons, for Today's numbered cards and the Eat screen. */
export function LowBody({ anchors, low, first = false }: { anchors: Anchor[]; low: { under: number; days: number }; first?: boolean }) {
  const at = snackTime(anchors);
  const room = anchors.length < ANCHORS_MAX;
  // Honest about how far a snack goes: a tenth of the day, compared with the gap.
  const tg = useDayTargets(dayKey());
  const snack = tg?.t ? round10((tg.t.kcal * SNACK_SHARE) / (anchors.reduce((s, a) => s + a.share, 0) + SNACK_SHARE)) : undefined;
  const fixes = snack === undefined || low.under <= snack * 1.5;
  return (
    <div className="space-y-3">
      <p className="text-[17px] leading-snug">
        You’ve been around {low.under} kcal under for {low.days} days.{' '}
        {room
          ? fixes
            ? `Adding a snack at ${at} would fix most of it.`
            : `A snack at ${at} (about ${snack} kcal) would help, and a bit more at each meal would do the rest.`
          : 'A bigger snack, or a little more at each meal, would fix most of it.'}
      </p>
      <div className="flex gap-2">
        {room ? (
          <Button
            kind={first ? 'primary' : 'solid'}
            className="flex-[2]"
            onClick={async () => {
              await saveAnchors([...anchors, { id: newId(), name: 'Snack', time: at, share: SNACK_SHARE, main: false }]);
              await answerTooLittle();
              toast(`Snack at ${at} added to your meal times.`);
            }}
          >
            Add a snack at {at}
          </Button>
        ) : (
          <Button kind={first ? 'primary' : 'solid'} className="flex-[2]" onClick={() => (void answerTooLittle(), openFromAnywhere({ page: 'mealTimes' }))}>
            Meal times
          </Button>
        )}
        <Button kind="outline" className="flex-1" onClick={() => void answerTooLittle()}>
          Not now
        </Button>
      </div>
    </div>
  );
}

/** §6.1 "Suggest switching on one or two during the first week (the meals I tend to miss)." */
export function ReminderCard({ anchors }: { anchors: Anchor[] }) {
  const meals = useLiveQuery(() => reminderSuggestion(anchors), [anchors]);
  const [busy, setBusy] = useState(false);
  if (!meals?.length) return null;
  const names = meals.map((m) => m.name.toLowerCase()).join(' and ');
  return (
    <Section label="Reminders">
      <p className="text-[17px] leading-snug">
        {names[0].toUpperCase() + names.slice(1)} went unlogged a few times this week. A quiet reminder 45 minutes after {meals.length > 1 ? 'them' : 'it'}, only if it isn’t logged, with “Ate my usual” and “Skipped” right in it?
      </p>
      <div className="flex gap-2">
        <Button
          kind="solid"
          className="flex-[2]"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            let ok = true;
            for (const m of meals) ok = (await setReminder(m.id, true)) && ok;
            await answerSuggestion();
            toast(ok ? 'Reminders on. Change them under Settings, Reminders.' : 'Notifications are off for Rack. Allow them in Android settings, then switch reminders on under Settings.', ok ? 2500 : 5000);
          }}
        >
          Remind me
        </Button>
        <Button kind="outline" className="flex-1" onClick={() => void answerSuggestion()}>
          No thanks
        </Button>
      </div>
    </Section>
  );
}
