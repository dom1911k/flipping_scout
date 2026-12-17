import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, ScanLine } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { AddSheet, EntrySheet, mealName, numbers, useFoodDay, UsualRow } from '../components/FoodSheets';
import { FoodFlow } from '../components/FoodFlow';
import { Gear } from '../components/Gear';
import { DayTargets, useDayTargets } from '../components/Targets';
import { LowCard, ReminderCard } from '../components/EatCards';
import { toast } from '../components/Toast';
import { Box, Button, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { BETWEEN, mealAt, totals, usualFor, type Entry } from '../engine/food';
import { dayPicture } from '../engine/targets';
import { addDays, dayKey } from '../lib/day';
import { getMeta, setMeta } from '../lib/db';
import { combineEntries, confirmPlanned, copyEntries, deleteEntry, saveEntry } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { onAddRequest } from '../lib/navBus';
import { dayName } from './HistoryScreen';

const hhmm = (t = Date.now()) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const STATUS: Record<string, string> = {
  complete: 'Complete: every main meal logged or skipped',
  partial: 'Partial: counts as not complete',
  open: 'Still open',
  'not-tracked': 'Not tracked',
};

/**
 * §10.2 Eat: today by meals with usual meals filled in, targets for the day and each meal,
 * one big + that picks the meal from the time, scan right next to it, arrows for other days.
 */
export function EatScreen({ nav }: { nav: Nav }) {
  const today = dayKey();
  const [day, setDay] = useState(today);
  const f = useFoodDay(day);
  const tg = useDayTargets(day);
  const asked = useLiveQuery(() => getMeta('usualAsked', false), []);
  const [add, setAdd] = useState<{ meal: string; scan?: boolean } | null>(null);
  const [scan, setScan] = useState<{ meal: string; code?: string } | null>(null);
  const [edit, setEdit] = useState<Entry | null>(null);
  // A notification's "Open" or the app icon's "Scan" lands here with its sheet open.
  useEffect(
    () =>
      onAddRequest((r) => {
        setDay(dayKey());
        if (r.code || r.scan) setScan({ meal: r.meal ?? '', code: r.code });
        else if (r.meal) setAdd({ meal: r.meal });
      }),
    [],
  );
  if (!f || !tg) return <Screen title="Eat" right={<Gear nav={nav} />}><Skeleton /></Screen>;
  const t = totals(f.entries);
  const isToday = day === today;
  const plusMeal = isToday ? mealAt(f.anchors, hhmm()) : (f.missing[0]?.id ?? f.anchors[0].id);
  const breakfastUsual = f.usuals.some((u) => u.anchor === 'breakfast');
  const slots = [...f.anchors.map((a) => ({ id: a.id, name: a.name, time: a.time, main: a.main })), { id: BETWEEN, name: 'Between meals', time: '', main: false }];
  const picture = tg.t ? dayPicture(tg.t, f.anchors, f.entries, isToday ? hhmm() : '23:59') : undefined;

  return (
    <Screen
      title="Eat"
      meta={
        <span className="flex items-center gap-1">
          <button aria-label="Day before" onClick={() => setDay(addDays(day, -1))} className="-ml-2 flex h-12 w-10 items-center justify-center active:bg-fill">
            <ChevronLeft size={20} strokeWidth={1.6} />
          </button>
          <span className="min-w-[96px] text-center">{isToday ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : dayName(day)}</span>
          <button aria-label="Next day" disabled={isToday} onClick={() => setDay(addDays(day, 1))} className="flex h-12 w-10 items-center justify-center active:bg-fill disabled:opacity-25">
            <ChevronRight size={20} strokeWidth={1.6} />
          </button>
        </span>
      }
      right={<Gear nav={nav} />}
    >
      {tg.t ? (
        <DayTargets t={tg.t} anchors={f.anchors} entries={f.entries} isToday={isToday} />
      ) : (
        <div className="flex items-baseline justify-between gap-3 border-b border-rule py-[11px]">
          <span className="font-mono text-[15px] font-medium">{t.kcal || t.protein ? numbers({ kcal: t.kcal, protein: t.protein, estimate: t.estimate }) : 'Nothing logged'}</span>
          <span className="label text-[11px] text-ink-soft">{f.status === 'complete' ? '✓ complete' : f.status === 'partial' ? 'partial' : f.status === 'not-tracked' ? 'not tracked' : `${f.missing.length} to go`}</span>
        </div>
      )}

      {isToday && !tg.t && tg.missing.length > 0 && (
        <Section label="Targets">
          <p className="text-[16px] leading-snug">For calorie and protein targets I need your {tg.missing.join(', ')}.</p>
          <Button kind="solid" className="w-full" onClick={() => nav.open('me')}>
            Fill in
          </Button>
        </Section>
      )}
      {isToday && <LowCard anchors={f.anchors} />}
      {isToday && <ReminderCard anchors={f.anchors} />}

      {isToday && !breakfastUsual && !asked && (
        <Section label="Your usual breakfast">
          <p className="text-[16px] leading-snug">If breakfast is mostly the same, set it once. From then on it’s one tap each morning.</p>
          <div className="flex gap-2">
            <Button kind="solid" className="flex-1" onClick={() => nav.open('meal', { id: 'new', usual: 'breakfast' })}>
              Set it up
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => setMeta('usualAsked', true)}>
              It varies
            </Button>
          </div>
        </Section>
      )}

      {slots.map((a) => {
        const mine = f.entries.filter((e) => e.meal === a.id);
        const usual = a.id !== BETWEEN ? usualFor(f.usuals, a.id, day) : undefined;
        const food = mine.filter((e) => e.kind === 'food' && !e.planned);
        const ahead = picture?.ahead.find((x) => x.anchor.id === a.id);
        const right = food.length > 1 ? numbers(totals(food)) : ahead && isToday ? `${a.time} · ~${ahead.kcal} kcal · ${ahead.protein} g` : a.time;
        return (
          <Section key={a.id} label={a.name} right={right}>
            {mine.map((e) => (
              <div key={e.id} className="flex items-center gap-2 border-t border-rule first:border-t-0">
                <button onClick={() => setEdit(e)} className="flex min-h-12 min-w-0 flex-1 items-baseline gap-3 py-2 text-left active:bg-fill">
                  <span className={`min-w-0 flex-1 text-[16.5px] ${e.kind !== 'food' || e.planned ? 'text-ink-soft italic' : ''}`}>
                    {e.kind === 'skipped' ? 'Skipped' : e.kind === 'unknown' ? 'Don’t know' : (e.name ?? 'Food')}
                    {e.planned && <span className="label ml-2 border border-ink px-1 text-[10px] not-italic">planned</span>}
                    {/* Planned: the numbers go under the name, to leave room for "Ate it". */}
                    {e.planned && <span className="block font-mono text-[13px] not-italic">{numbers(e)}</span>}
                  </span>
                  {e.kind === 'food' && !e.planned && <span className="shrink-0 font-mono text-[13px] text-ink-soft">{numbers(e)}</span>}
                </button>
                {e.planned && (
                  <Button
                    kind="solid"
                    className="!min-h-12 shrink-0 !px-3"
                    onClick={async () => {
                      await confirmPlanned(e);
                      lightTap();
                      toast(`${e.name ?? 'Meal'} logged.`, { undo: () => void saveEntry(e) });
                    }}
                  >
                    Ate it
                  </Button>
                )}
              </div>
            ))}
            {!mine.length && usual && <UsualRow u={usual} day={day} main={a.main} />}
            {(mine.length > 0 || !usual) && (
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setAdd({ meal: a.id })} className="label flex min-h-12 items-center gap-1.5 text-ink-soft active:bg-fill">
                  <Plus size={16} strokeWidth={2} /> Add{a.main && !mine.length ? ' or mark as skipped' : ''}
                </button>
                {/* §6.2 several entries combined into one. */}
                {food.length > 1 && (
                  <button
                    onClick={async () => {
                      const one = await combineEntries(food, `${a.name}, ${food.length} items`);
                      if (one) toast(`Combined into one entry. Tap it to rename or save it as a meal.`, { ms: 4000, undo: async () => {
                        await deleteEntry(one.id);
                        await Promise.all(food.map((e) => saveEntry(e)));
                      } });
                    }}
                    className="label min-h-12 px-1 text-[11px] text-ink-soft underline underline-offset-4 active:bg-fill"
                  >
                    Combine into one
                  </button>
                )}
              </div>
            )}
          </Section>
        );
      })}

      <p className="pt-2 text-[13.5px] leading-snug text-ink-soft">
        {STATUS[f.status]}
        {f.status === 'open' ? `: ${f.missing.map((m) => m.name.toLowerCase()).join(', ')}` : ''}. Only complete days count in averages.
      </p>
      {!isToday && f.entries.some((e) => e.kind === 'food') && (
        <Box className="mt-3">
          <button
            className="font-semibold underline underline-offset-4"
            onClick={async () => {
              const copies = await copyEntries(f.entries, today);
              toast(`${copies.length} ${copies.length === 1 ? 'entry' : 'entries'} copied to today.`, { undo: () => void Promise.all(copies.map((c) => deleteEntry(c.id))) });
            }}
          >
            Copy this day to today
          </button>
        </Box>
      )}
      <div className="pt-2">
        <RowButton title="This week" detail="Daily totals and the week’s average" onClick={() => nav.open('foodWeek')} />
        <RowButton title="My meals" detail="Saved meals, usual meals, cooking a pot" onClick={() => nav.open('meals')} />
        <RowButton title="Meal times" detail={f.anchors.map((x) => `${x.name} ${x.time}`).join(' · ')} onClick={() => nav.open('mealTimes')} />
      </div>

      <div className="h-24" aria-hidden />
      <div className="pointer-events-none fixed inset-x-0 z-20 mx-auto flex max-w-xl justify-end gap-2 px-[18px]" style={{ bottom: 'calc(80px + env(safe-area-inset-bottom))' }}>
        <button onClick={() => setScan({ meal: plusMeal })} aria-label="Scan a pack" className="pointer-events-auto flex h-16 w-16 items-center justify-center border-2 border-ink bg-bg active:bg-fill">
          <ScanLine size={26} strokeWidth={1.8} />
        </button>
        <button onClick={() => setAdd({ meal: plusMeal })} aria-label={`Add to ${mealName(f.anchors, plusMeal)}`} className="pointer-events-auto flex h-16 items-center gap-2 bg-accent px-5 font-mono text-[14px] font-semibold tracking-[0.07em] text-on-accent uppercase active:brightness-95">
          <Plus size={24} strokeWidth={2.2} /> {mealName(f.anchors, plusMeal)}
        </button>
      </div>
      {add && <AddSheet day={day} meal={add.meal} scan={add.scan} onClose={() => setAdd(null)} />}
      {scan && (
        <FoodFlow start="scan" code={scan.code} target={{ kind: 'log', day, meal: scan.meal || plusMeal, mealName: mealName(f.anchors, scan.meal || plusMeal) }} onClose={() => setScan(null)} />
      )}
      {edit && <EntrySheet entry={edit} anchors={f.anchors} onClose={() => setEdit(null)} />}
    </Screen>
  );
}
