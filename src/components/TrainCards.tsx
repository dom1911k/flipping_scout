import type { Nav } from '../App';
import { dayKey } from '../lib/day';
import { setMeta } from '../lib/db';
import type { Overview } from '../lib/overview';
import { discardSession, finishSession, type SessionRow } from '../lib/session';
import { saveSettings } from '../lib/training';
import { ask } from './Confirm';
import { toast } from './Toast';
import { Box, Button } from './ui';

const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/**
 * §5.7: a workout still open. Within 3 hours: back to it. Left open longer: Finish it or Discard,
 * asked once, without blame.
 */
export function ActiveCard({ nav, o }: { nav: Nav; o: Overview }) {
  const s = o.active!;
  if (!o.stale)
    return (
      <div className="space-y-2">
        <p className="text-[18px] leading-snug">
          <b className="font-semibold">{s.name}</b> is open, started at {time(s.startedAt)}.
        </p>
        <Button big className="w-full" onClick={() => nav.open('workout', { id: s.id })}>
          Back to your workout
        </Button>
      </div>
    );
  return <StaleCard nav={nav} s={s} />;
}

function StaleCard({ nav, s }: { nav: Nav; s: SessionRow }) {
  return (
    <div className="space-y-2">
      <p className="text-[17px] leading-snug">
        <b className="font-semibold">{s.name}</b> from {s.day === dayKey() ? 'today' : s.day} was left open. The last set was at {time(s.touchedAt)}.
      </p>
      <div className="flex gap-2">
        <Button
          kind="solid"
          className="flex-1"
          onClick={async () => {
            const done = await finishSession(s);
            if (done.status === 'done') nav.open('end', { id: s.id });
          }}
        >
          Finish it
        </Button>
        <Button
          kind="outline"
          className="flex-1"
          onClick={async () => {
            if (await ask({ title: 'Discard this workout?', text: 'Its sets are deleted. This can’t be undone.', action: 'Discard', danger: true })) {
              await discardSession(s);
              toast('Workout discarded.');
            }
          }}
        >
          Discard
        </Button>
      </div>
    </div>
  );
}

/** §5.4: Re-entry after 28+ days and the lighter week: offered, never forced. */
export function OfferCards({ o }: { o: Overview }) {
  return (
    <>
      {o.reentryOffer && (
        <Box className="space-y-2.5">
          <p>
            Last session with real weights was {o.reentryOffer.days} days ago. Re-entry for {o.reentryOffer.weeks} week{o.reentryOffer.weeks > 1 ? 's' : ''} brings you back gently: lighter, more
            reps, plenty in reserve.
          </p>
          <div className="flex gap-2">
            <Button
              kind="solid"
              className="flex-1"
              onClick={async () => {
                await saveSettings({ ...o.settings, reentryStart: o.today, reentryWeeks: o.reentryOffer!.weeks });
                toast(`Re-entry, ${o.reentryOffer!.weeks} week${o.reentryOffer!.weeks > 1 ? 's' : ''}.`);
              }}
            >
              Start Re-entry
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => setMeta('reentryOfferDismissed', o.done.filter((d) => !d.lightOnly).pop()?.day ?? o.today)}>
              No, carry on
            </Button>
          </div>
        </Box>
      )}
      {o.lighterWeekOffer && (
        <Box className="space-y-2.5">
          <p>Six steady weeks, or a few heavy sessions that felt hard. A lighter week (half the sets, about 10% less weight) lets the body catch up.</p>
          <div className="flex gap-2">
            <Button
              kind="solid"
              className="flex-1"
              onClick={async () => {
                await saveSettings({ ...o.settings, lighterWeekFrom: o.today });
                toast('Lighter week for the next 7 days.');
              }}
            >
              Lighter week
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => setMeta('lighterWeekDismissed', o.today)}>
              Not now
            </Button>
          </div>
        </Box>
      )}
    </>
  );
}
