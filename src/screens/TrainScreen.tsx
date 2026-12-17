import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { ActiveCard, OfferCards } from '../components/TrainCards';
import { toast } from '../components/Toast';
import { Button, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { PhaseLine } from '../components/Week';
import { fill } from '../engine/programme';
import { SIZE_MINUTES } from '../engine/tuning';
import { setMeta } from '../lib/db';
import { trainOverview } from '../lib/overview';
import { planFree, startSession } from '../lib/session';
import { fillContext } from '../lib/training';

/** §10.2 Train: the next session with its sizes and a start button, the queue, programme, exercises, history. */
export function TrainScreen({ nav }: { nav: Nav }) {
  const o = useLiveQuery(() => trainOverview(), []);
  const names = useLiveQuery(async () => {
    if (!o) return [];
    const blocks = fill(o.next, await fillContext());
    return blocks.map((b) => b.map((f) => f.exercise.name).join(' + '));
  }, [o?.next.id]);
  if (!o) return <Screen title="Train" right={<Gear nav={nav} />}><Skeleton /></Screen>;

  return (
    <Screen title="Train" right={<Gear nav={nav} />}>
      <PhaseLine phase={o.phase} {...o.dots} />
      <Section n="01" label={o.active ? 'Open workout' : 'Next'} right={o.active ? undefined : o.trainedToday ? 'done today' : undefined}>
        {o.active ? (
          <ActiveCard nav={nav} o={o} />
        ) : (
          <>
            <div>
              <h2 className="text-[32px] leading-tight tracking-[-0.02em]">{o.next.name}</h2>
              <p className="text-[16px] text-ink-soft">{o.plan.text.replace(`${o.next.name}, `, '').replace(`Next: ${o.next.name}`, 'Next in line')}</p>
            </div>
            <ol className="space-y-0.5 font-mono text-[14px]">
              {names?.map((n, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-ink-soft">{String(i + 1).padStart(2, '0')}</span>
                  <span>{n}</span>
                </li>
              ))}
            </ol>
            <p className="font-mono text-[13px] text-ink-soft">
              Full {SIZE_MINUTES.full.join('–')} min · Short {SIZE_MINUTES.short.join('–')} · Minimum {SIZE_MINUTES.minimum.join('–')}
            </p>
            <OfferCards o={o} />
            <div className="flex gap-2">
              <Button big className="flex-1" onClick={() => nav.open('start', { t: o.next.id })}>
                Start {o.next.name}
              </Button>
            </div>
            {o.plan.training && (
              <Button
                kind="quiet"
                className="w-full"
                onClick={async () => {
                  await setMeta('restDay', o.today);
                  toast(`Rest day. ${o.next.name} waits for you.`, { undo: () => setMeta('restDay', null) });
                }}
              >
                Not today
              </Button>
            )}
          </>
        )}
      </Section>

      {o.prefsCard && (
        <Section n="02" label="Your first week">
          <p className="text-[16px] leading-snug">These are the exercises of your first week. Anything you don’t want or can’t do right now gets swapped.</p>
          <Button kind="solid" className="w-full" onClick={() => nav.open('exercises', { week: '1' })}>
            Go through them
          </Button>
        </Section>
      )}

      {o.recordsCard && (
        <Section label="Your best times">
          <p className="text-[16px] leading-snug">Want to add your old records? They’re never used as today’s weights, only to show the way back.</p>
          <div className="flex gap-2">
            <Button kind="solid" className="flex-1" onClick={() => nav.open('records')}>
              Add records
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => setMeta('recordsCardDone', true)}>
              Not now
            </Button>
          </div>
        </Section>
      )}

      <Section label="Queue" right={o.programme.name}>
        <p className="text-[15px] text-ink-soft">Nothing is ever overdue: the next one waits. Tap one to do it instead.</p>
        <div>
          {o.queue.slice(1).map((t) => (
            <button key={t.id} disabled={!!o.active} onClick={() => nav.open('start', { t: t.id })} className="flex min-h-12 w-full items-center gap-3 border-t border-rule text-left text-[17px] active:bg-fill disabled:opacity-40">
              <span className="flex-1">{t.name}</span>
              <span className="label text-[11px] text-ink-soft">Do instead</span>
            </button>
          ))}
        </div>
      </Section>

      <div className="pt-1">
        <RowButton
          title="Free session"
          detail="Pick the exercises yourself. Fills a square too."
          onClick={async () => {
            if (o.active) return nav.open('workout', { id: o.active.id });
            const id = await startSession(await planFree());
            nav.open('workout', { id });
          }}
        />
        <RowButton title="History" detail={o.done.length ? `${o.done.length} session${o.done.length > 1 ? 's' : ''}, log or correct past ones` : 'Log a session you did without the app'} onClick={() => nav.open('history')} />
        <RowButton title="Exercises" detail="What you like, set-up notes, your own" onClick={() => nav.open('exercises')} />
        <RowButton title="Earlier records" detail="Your best times from before" onClick={() => nav.open('records')} />
        <RowButton title="Programme and days" detail={`${o.programme.name}, ${o.settings.days.length || 'no'} preferred days`} onClick={() => nav.open('trainingSettings')} />
      </div>
    </Screen>
  );
}
