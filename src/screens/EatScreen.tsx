import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Nav } from '../App';
import { AddSheet, EntrySheet, mealName, numbers, useFoodDay, UsualRow } from '../components/FoodSheets';
import { Gear } from '../components/Gear';
import { Button, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { BETWEEN, mealAt, totals, usualFor, type Entry } from '../engine/food';
import { addDays, dayKey } from '../lib/day';
import { useLiveQuery } from 'dexie-react-hooks';
import { getMeta, setMeta } from '../lib/db';
import { dayName } from './HistoryScreen';

const hhmm = (t = Date.now()) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const STATUS: Record<string, string> = {
  complete: 'Complete: every main meal logged or skipped',
  partial: 'Partial: counts as not complete',
  open: 'Still open',
  'not-tracked': 'Not tracked',
};

/**
 * §10.2 Eat: today by meals with usual meals filled in, one big + that picks the meal from the
 * time, arrows for other days. No targets yet (Stage 2).
 */
export function EatScreen({ nav }: { nav: Nav }) {
  const today = dayKey();
  const [day, setDay] = useState(today);
  const f = useFoodDay(day);
  const asked = useLiveQuery(() => getMeta('usualAsked', false), []);
  const [add, setAdd] = useState<string | null>(null);
  const [edit, setEdit] = useState<Entry | null>(null);
  if (!f) return <Screen title="Eat" right={<Gear nav={nav} />}><Skeleton /></Screen>;
  const t = totals(f.entries);
  const isToday = day === today;
  const plusMeal = isToday ? mealAt(f.anchors, hhmm()) : (f.missing[0]?.id ?? f.anchors[0].id);
  const breakfastUsual = f.usuals.some((u) => u.anchor === 'breakfast');
  const slots = [...f.anchors.map((a) => ({ id: a.id, name: a.name, time: a.time, main: a.main })), { id: BETWEEN, name: 'Between meals', time: '', main: false }];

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
      <div className="flex items-baseline justify-between gap-3 border-b border-rule py-[11px]">
        <span className="font-mono text-[15px] font-medium">
          {t.kcal || t.protein ? numbers({ kcal: t.kcal, protein: t.protein, estimate: t.estimate }) : 'Nothing logged'}
        </span>
        <span className="label text-[11px] text-ink-soft">{f.status === 'complete' ? '✓ complete' : f.status === 'partial' ? 'partial' : f.status === 'not-tracked' ? 'not tracked' : `${f.missing.length} to go`}</span>
      </div>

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
        const food = mine.filter((e) => e.kind === 'food');
        return (
          <Section key={a.id} label={a.name} right={food.length > 1 ? numbers(totals(food)) : a.time}>
            {mine.map((e) => (
              <button key={e.id} onClick={() => setEdit(e)} className="flex min-h-12 w-full items-baseline gap-3 border-t border-rule py-2 text-left first:border-t-0 active:bg-fill">
                <span className={`min-w-0 flex-1 text-[16.5px] ${e.kind !== 'food' ? 'text-ink-soft italic' : ''}`}>{e.kind === 'skipped' ? 'Skipped' : e.kind === 'unknown' ? 'Don’t know' : (e.name ?? 'Food')}</span>
                {e.kind === 'food' && <span className="shrink-0 font-mono text-[13px] text-ink-soft">{numbers(e)}</span>}
              </button>
            ))}
            {!mine.length && usual && <UsualRow u={usual} day={day} main={a.main} />}
            {(mine.length > 0 || !usual) && (
              <button onClick={() => setAdd(a.id)} className="label flex min-h-12 items-center gap-1.5 text-ink-soft active:bg-fill">
                <Plus size={16} strokeWidth={2} /> Add{a.main && !mine.length ? ' or mark as skipped' : ''}
              </button>
            )}
          </Section>
        );
      })}

      <p className="pt-2 text-[13.5px] leading-snug text-ink-soft">{STATUS[f.status]}{f.status === 'open' ? `: ${f.missing.map((m) => m.name.toLowerCase()).join(', ')}` : ''}. Only complete days will count in averages.</p>
      <div className="pt-2">
        <RowButton title="My meals" detail="Saved and usual meals" onClick={() => nav.open('meals')} />
        <RowButton title="Meal times" detail={f.anchors.map((a) => `${a.name} ${a.time}`).join(' · ')} onClick={() => nav.open('mealTimes')} />
      </div>

      <div className="h-24" aria-hidden />
      <div className="pointer-events-none fixed inset-x-0 z-20 mx-auto flex max-w-xl justify-end px-[18px]" style={{ bottom: 'calc(80px + env(safe-area-inset-bottom))' }}>
        <button onClick={() => setAdd(plusMeal)} aria-label={`Add to ${mealName(f.anchors, plusMeal)}`} className="pointer-events-auto flex h-16 items-center gap-2 bg-accent px-5 font-mono text-[14px] font-semibold tracking-[0.07em] text-on-accent uppercase active:brightness-95">
          <Plus size={24} strokeWidth={2.2} /> {mealName(f.anchors, plusMeal)}
        </button>
      </div>
      {add && <AddSheet day={day} meal={add} onClose={() => setAdd(null)} />}
      {edit && <EntrySheet entry={edit} anchors={f.anchors} onClose={() => setEdit(null)} />}
    </Screen>
  );
}
