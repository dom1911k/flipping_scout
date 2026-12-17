import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Anchor, Entry } from '../engine/food';
import { dayPicture, type DayPicture, type Targets } from '../engine/targets';
import { dayKey } from '../lib/day';
import { db } from '../lib/db';
import { fmtNum } from '../lib/num';
import { bodyNow, ensureDayTargets, type DayRow } from '../lib/targets';

/** The day's targets, live. Today gets its copy taken the first time it's looked at (§11). */
export function useDayTargets(day: string): { t?: Targets; missing: string[] } | undefined {
  useEffect(() => {
    if (day === dayKey()) void ensureDayTargets(day);
  }, [day]);
  return useLiveQuery(async () => {
    const row = (await db.days.get(day)) as DayRow | undefined;
    if (row?.targets) return { t: row.targets, missing: [] };
    return { missing: (await bodyNow()).missing };
  }, [day]);
}

const hhmm = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const kcalText = (n: number) => `${fmtNum(n)} kcal`;

/** Calories and protein as two big numbers side by side (they don't fit on one line as a sentence). */
export function KcalProtein({ kcal, protein }: { kcal: number; protein: number }) {
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-mono text-[24px] leading-tight font-medium">
      <span>{kcalText(kcal)}</span>
      <span>{Math.round(protein)} g protein</span>
    </p>
  );
}

/** "Lunch: around 810 kcal, 43 g protein." */
export const mealTargetText = (a: DayPicture['ahead'][number]) => `${a.anchor.name}: around ${kcalText(a.kcal)}, ${a.protein} g protein${a.bigger ? ' (a bit more today)' : ''}.`;

/** What's left today, in one sentence (§10.1 evening). */
export function leftSentence(p: DayPicture, t: Targets): string {
  if (p.over !== undefined) return `Around ${fmtNum(p.over)} over today. Nothing to do.`;
  if (p.onTarget) return p.eaten.protein >= t.protein ? 'On target today, protein too.' : `On target. Protein: ${Math.max(0, Math.round(t.protein - p.eaten.protein))} g to go.`;
  if (p.comesInLow) return 'Today will come in a bit low. Normal breakfast tomorrow.';
  const planned = p.planned.kcal ? ` (with what’s planned)` : '';
  return `Left today${planned}: about ${kcalText(p.left.kcal)} and ${p.left.protein} g protein.`;
}

/**
 * §6.1, §6.5 the top of the Eat screen: eaten against the band, the next meal's target and
 * what's left. Only calories and protein up front; carbs and fat one tap away.
 */
export function DayTargets({ t, anchors, entries, isToday }: { t: Targets; anchors: Anchor[]; entries: Entry[]; isToday: boolean }) {
  const [more, setMore] = useState(false);
  const p = dayPicture(t, anchors, entries, isToday ? hhmm() : '23:59');
  const food = entries.filter((e) => e.kind === 'food' && !e.planned);
  const carbs = food.reduce((s, e) => s + (e.carbs ?? 0), 0);
  const fat = food.reduce((s, e) => s + (e.fat ?? 0), 0);
  const unknownMacros = food.some((e) => e.carbs === undefined || e.fat === undefined);
  const max = Math.max(t.high, p.eaten.kcal + p.planned.kcal) * 1.04;
  const pc = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  const next = isToday ? p.ahead[0] : undefined;
  return (
    <div className="space-y-2 border-b border-rule py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[15px] font-medium">
          {fmtNum(Math.round(p.eaten.kcal))} <span className="text-ink-soft">of {fmtNum(t.kcal)} kcal</span>
        </span>
        <span className="font-mono text-[15px] font-medium">
          {Math.round(p.eaten.protein)} <span className="text-ink-soft">of {t.protein} g protein</span>
        </span>
      </div>
      {/* Eaten (ink), planned (hatched), and the band as two ticks. The words below say the same. */}
      <div className="relative h-3 border border-ink" aria-hidden>
        <div className="absolute inset-y-0 left-0 bg-ink" style={{ width: pc(p.eaten.kcal) }} />
        <div className="hatch absolute inset-y-0" style={{ left: pc(p.eaten.kcal), width: pc(p.planned.kcal) }} />
        <div className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: pc(t.low) }} />
        <div className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: pc(t.high) }} />
      </div>
      {next && !p.comesInLow && <p className="text-[16px] leading-snug">{mealTargetText(next)}</p>}
      <p className="text-[16px] leading-snug">{isToday ? leftSentence(p, t) : p.onTarget ? 'On target.' : p.over !== undefined ? `Around ${fmtNum(p.over)} over.` : `${fmtNum(Math.max(0, t.kcal - Math.round(p.eaten.kcal)))} kcal under the target.`}</p>
      <button onClick={() => setMore(!more)} aria-expanded={more} className="label min-h-12 text-[11px] text-ink-soft active:bg-fill">
        {more ? 'Less' : 'Carbs and fat'}
      </button>
      {more && (
        <p className="font-mono text-[13.5px] leading-relaxed text-ink-soft">
          Carbs {Math.round(carbs)} g of about {t.carbs} g · fat {Math.round(fat)} g, at least {t.fat} g
          {unknownMacros ? ' · some entries have only calories and protein' : ''}
          <br />
          Band {fmtNum(t.low)}–{fmtNum(t.high)} kcal{t.mode === 'cut' ? ' · Cut' : ''}
        </p>
      )}
    </div>
  );
}
