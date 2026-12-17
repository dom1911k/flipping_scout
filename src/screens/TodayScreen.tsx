import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ScanLine } from 'lucide-react';
import { AddSheet, MissingCard, numbers, useFoodDay, UsualRow } from '../components/FoodSheets';
import { FoodFlow } from '../components/FoodFlow';
import { LowBody, useTooLittle } from '../components/EatCards';
import { leftSentence, mealTargetText, useDayTargets } from '../components/Targets';
import { toast } from '../components/Toast';
import { dayPicture } from '../engine/targets';
import { confirmPlanned, saveEntry } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { Gear } from '../components/Gear';
import { ActiveCard, OfferCards } from '../components/TrainCards';
import { Button, Screen, Section, Skeleton } from '../components/ui';
import { UpdateNotice } from '../components/Updates';
import { useWeight, WeighInCard } from '../components/WeighIn';
import { PhaseLine } from '../components/Week';
import { askAboutYesterday, nextMeal, totals, usualFor } from '../engine/food';
import { SNACK_BEFORE_TRAINING_H, TODAY_HOURS, WEIGH_IN_UNTIL_HOUR } from '../engine/tuning';
import { addDays, afterMidnight, dayKey } from '../lib/day';
import { fmtWeight } from '../lib/num';
import { trainOverview } from '../lib/overview';

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Wed 16 Dec", or "Wed 16 Dec · after midnight" between midnight and 04:00 (the day before still counts). */
export function todayLabel(now = Date.now()) {
  const label = SHORT_DAY.format(new Date(`${dayKey(now)}T12:00`)).replace(',', '');
  return afterMidnight(now) ? `${label} · after midnight` : label;
}

const hhmm = (t = Date.now()) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

interface Card {
  key: string;
  label: string;
  right?: string;
  /** `first`: the first open card gets the one orange button (§10.6). */
  body: (first: boolean) => ReactNode;
}

/**
 * §10.1 Today changes with the day. Never more than 3 open cards; finished ones shrink to one
 * line. The phase line and the week's squares are always at the top.
 */
export function TodayScreen({ nav, now: fixed }: { nav: Nav; now?: number }) {
  const now = fixed ?? Date.now();
  const today = dayKey(now);
  const yesterday = addDays(today, -1);
  const o = useLiveQuery(() => trainOverview(fixed ?? Date.now()), [today, fixed]);
  const f = useFoodDay(today);
  const y = useFoodDay(yesterday);
  const w = useWeight();
  const tg = useDayTargets(today);
  const low = useTooLittle(f?.anchors);
  const [add, setAdd] = useState<string | null>(null);
  const [scan, setScan] = useState<string | null>(null);
  // Right after the day turns, the overview can still be yesterday's for a moment.
  if (o === undefined || o.today !== today || !f || !y || !w || !tg || low === undefined) return <Screen title="Today" meta={todayLabel(now)} right={<Gear nav={nav} />}><Skeleton /></Screen>;
  if (!o) return null;

  const hour = new Date(now).getHours() + (afterMidnight(now) ? 24 : 0);
  const time = hhmm(now);
  const open: Card[] = [];
  const done: string[] = [];

  // During a session: only "Back to your workout".
  if (o.active && !o.stale) {
    open.push({ key: 'workout', label: 'Workout', body: () => <ActiveCard nav={nav} o={o} /> });
  } else {
    if (o.active) open.push({ key: 'stale', label: 'Open workout', body: () => <ActiveCard nav={nav} o={o} /> });

    // Planned meals aren't eaten yet: they stay the next meal, with "Ate it" (§6.2).
    const logged = new Set(f.entries.filter((e) => !e.planned).map((e) => e.meal));
    const t = totals(f.entries);
    const picture = tg.t ? dayPicture(tg.t, f.anchors, f.entries, time) : undefined;
    const missingY = hour < WEIGH_IN_UNTIL_HOUR ? askAboutYesterday(y.anchors, y.entries) : [];
    const weighed = w.all.find((x) => x.day === today);
    const lastFood = f.entries.filter((e) => e.kind === 'food').pop()?.at;
    const planMins = o.settings.time ? mins(o.settings.time) : undefined;
    const beforeTraining = o.plan.training && !o.trainedToday && planMins !== undefined && mins(time) >= planMins - 180;
    const snack = beforeTraining && (lastFood === undefined ? hour >= 12 : now - lastFood > SNACK_BEFORE_TRAINING_H * 3_600_000);
    const allLogged = f.status === 'complete';

    const sessionCard: Card = {
      key: 'train',
      label: o.next.name,
      right: o.plan.text.includes('planned') ? `planned ${o.settings.time ?? ''}` : undefined,
      body: (first) => (
        <div className="space-y-2">
          <OfferCards o={o} />
          {snack && <p className="text-[16px] leading-snug">Nothing eaten for {SNACK_BEFORE_TRAINING_H}+ hours. A small snack first makes the session easier.</p>}
          <Button big kind={first ? 'primary' : 'solid'} className="w-full" onClick={() => nav.open('start', { t: o.next.id })}>
            Start {o.next.name}
          </Button>
        </div>
      ),
    };
    const mealCard = (id: string): Card => {
      const a = f.anchors.find((x) => x.id === id)!;
      const u = usualFor(f.usuals, id, today);
      const planned = f.entries.filter((e) => e.meal === id && e.planned);
      const ahead = picture?.ahead.find((x) => x.anchor.id === id);
      // §10.1 midday: lunch with its target. Evening: what's left today, in one sentence.
      const line = picture && tg.t ? (hour >= TODAY_HOURS.evening ? leftSentence(picture, tg.t) : ahead && !picture.comesInLow ? mealTargetText(ahead) : leftSentence(picture, tg.t)) : hour >= TODAY_HOURS.evening && (t.kcal > 0 || t.protein > 0) ? `So far today: ${numbers(t)}.` : undefined;
      return {
        key: `meal-${id}`,
        label: a.name,
        right: a.time,
        body: (first) => (
          <div className="space-y-2">
            {line && <p className="text-[16px] leading-snug">{line}</p>}
            {planned.length > 0 ? (
              <>
                {planned.map((e) => (
                  <p key={e.id} className="text-[17px] leading-snug">
                    <b className="font-semibold">{e.name ?? 'Meal'}</b>
                    <span className="block font-mono text-[13.5px] text-ink-soft">planned · {numbers(e)}</span>
                  </p>
                ))}
                <Button
                  big={first}
                  kind={first ? 'primary' : 'solid'}
                  className="w-full"
                  onClick={async () => {
                    lightTap();
                    for (const e of planned) await confirmPlanned(e);
                    toast(`${a.name} logged.`, { undo: () => void Promise.all(planned.map((e) => saveEntry(e))) });
                  }}
                >
                  Ate it
                </Button>
              </>
            ) : u ? (
              <UsualRow u={u} day={today} main={a.main} big={first} />
            ) : (
              <div className="flex gap-2">
                <Button big={first} kind={first ? 'primary' : 'solid'} className="flex-[2]" onClick={() => setAdd(id)}>
                  Add {a.name.toLowerCase()}
                </Button>
                <Button big={first} kind="outline" className="flex-1" onClick={() => setScan(id)}>
                  <ScanLine size={18} strokeWidth={1.8} aria-hidden /> Scan
                </Button>
              </div>
            )}
          </div>
        ),
      };
    };

    // Late evening with everything logged: "That's it for today." Nothing else.
    if (hour >= TODAY_HOURS.late && allLogged && !o.active) {
      open.length = 0;
      open.push({ key: 'end', label: 'Today', body: () => <p className="text-[22px] leading-snug">That’s it for today.</p> });
    } else {
      if (hour < WEIGH_IN_UNTIL_HOUR && !weighed) open.push({ key: 'weigh', label: 'Weigh-in', right: w.collecting ?? (w.last ? `trend ${fmtWeight(w.last.trend)}` : undefined), body: (first) => <WeighInCard primary={first} /> });
      const next = nextMeal(f.anchors, time, logged);
      // Before training: the session comes first.
      if (beforeTraining) open.push(sessionCard);
      if (next) open.push(mealCard(next.id));
      // §6.5 a real alert, right after the next meal.
      if (low) open.push({ key: 'low', label: 'Eating too little', body: (first) => <LowBody anchors={f.anchors} low={low} first={first} /> });
      if (missingY.length) open.push({ key: 'missing', label: 'Yesterday', body: () => <MissingCard day={yesterday} missing={missingY} /> });
      if (!beforeTraining && o.plan.training && !o.trainedToday) open.push(sessionCard);
    }

    if (weighed) done.push(`Weighed in: ${fmtWeight(weighed.kg)} kg`);
    for (const a of f.anchors) {
      const mine = f.entries.filter((e) => e.meal === a.id && !e.planned);
      if (!mine.length) continue;
      const food = mine.filter((e) => e.kind === 'food');
      done.push(food.length ? `${a.name}: ${food.map((e) => e.name ?? 'food').join(', ')} · ${numbers(totals(food))}` : `${a.name}: ${mine[0].kind === 'skipped' ? 'skipped' : 'don’t know'}`);
    }
    if (o.trainedToday) {
      const s = o.done.filter((d) => d.day === today).pop();
      if (s) done.push(`${s.name} done ✓. Next: ${o.next.name}`);
    }
  }

  const shown = open.slice(0, 3);
  return (
    <Screen title="Today" meta={todayLabel(now)} right={<Gear nav={nav} />}>
      <PhaseLine phase={o.phase} {...o.dots} />
      {!o.active && !o.trainedToday && !shown.some((c) => c.key === 'train') && (
        <div className="flex items-center gap-3 border-b border-rule py-1.5">
          <p className="flex-1 text-[16px] leading-snug">{o.plan.text}.</p>
          {/* §10.3: today's workout is always two taps away, even when its card isn't open yet. */}
          {o.plan.training && (
            <Button kind="outline" className="!min-h-12 shrink-0 !px-3" onClick={() => nav.open('start', { t: o.next.id })}>
              Start
            </Button>
          )}
        </div>
      )}
      <UpdateNotice />
      {shown.map((c, i) => (
        <Section key={c.key} n={String(i + 1).padStart(2, '0')} label={c.label} right={c.right}>
          {c.body(i === 0)}
        </Section>
      ))}
      {done.length > 0 && (
        <Section label="Done">
          <ul className="space-y-1">
            {done.map((d) => (
              <li key={d} className="flex gap-2 text-[15px] leading-snug">
                <span className="font-mono text-ink-soft" aria-hidden>
                  –
                </span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {add && <AddSheet day={today} meal={add} onClose={() => setAdd(null)} />}
      {scan && <FoodFlow start="scan" target={{ kind: 'log', day: today, meal: scan, mealName: f.anchors.find((a) => a.id === scan)?.name ?? 'Meal' }} onClose={() => setScan(null)} />}
    </Screen>
  );
}
