import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { Gear } from '../components/Gear';
import { Seg } from '../components/inputs';
import { LineChart } from '../components/LineChart';
import { Button, Empty, Num, Screen, Section, Skeleton } from '../components/ui';
import { useWeight } from '../components/WeighIn';
import { LIBRARY } from '../engine/library';
import { bestRecord, bestOf, currentLevel } from '../engine/strength';
import { trendChange } from '../engine/weight';
import { fmtKg, fmtWeight } from '../lib/num';
import { dayKey } from '../lib/day';
import { historyFor, pastRecords } from '../lib/training';
import { dayName } from './HistoryScreen';
import { RANGES, WeightChart, type Range } from './WeightScreen';

const MAIN = LIBRARY.filter((e) => e.main);

/** §10.2 Progress: the weight trend and the main lifts. Phases, goals and measurements come later. */
/**
 * Draw the old best as a dashed line only when it's close to where the line is: far above, it
 * would squash the line flat. Then it's in the sentence instead.
 */
const near = (old: number, pts: { max: number }[]) => old <= Math.max(...pts.map((p) => p.max)) * 1.15;

export function ProgressScreen({ nav }: { nav: Nav }) {
  const w = useWeight();
  const [range, setRange] = useState<Range>(90);
  const lifts = useLiveQuery(async () => {
    const out = [];
    for (const e of MAIN) {
      const h = (await historyFor(e.id)).filter((x) => !x.light).sort((a, b) => (a.day < b.day ? -1 : 1));
      const old = bestRecord(await pastRecords(e.id));
      const pts = h.map((x) => ({ day: x.day, max: bestOf(x.sets) })).filter((p): p is { day: string; max: number } => p.max !== undefined);
      if (!pts.length) continue;
      const now = currentLevel(h);
      out.push({ e, pts, old, now, share: old && now ? Math.round((now / old) * 100) : undefined, first: old ? Math.round((pts[0].max / old) * 100) : undefined });
    }
    return out;
  }, []);
  if (!w || !lifts) return <Screen title="Progress" right={<Gear nav={nav} />}><Skeleton /></Screen>;
  const week = trendChange(w.pts, 7);

  return (
    <Screen title="Progress" right={<Gear nav={nav} />}>
      <Section n="01" label="Weight" right={w.collecting ?? (week !== undefined ? `${week > 0 ? '+' : ''}${fmtWeight(week)} kg in 7 days` : undefined)}>
        {!w.all.length ? (
          <p className="text-[16px] leading-snug text-ink-soft">The trend starts with your first weigh-in. It’s on Today every morning until noon.</p>
        ) : (
          <>
            <div className="flex items-baseline gap-3">
              {w.collecting ? (
                <span className="text-[20px] leading-snug">Not enough weigh-ins to say anything about the trend yet.</span>
              ) : (
                <>
                  <span className="text-[56px] leading-none font-medium tracking-[-0.04em]">
                    <Num>{fmtWeight(w.last!.trend)}</Num>
                  </span>
                  <span className="font-mono text-[14px] text-ink-soft">kg trend</span>
                </>
              )}
              <span className="ml-auto shrink-0 font-mono text-[14px] whitespace-nowrap text-ink-soft">
                {w.last!.day === dayKey() ? 'today' : dayName(w.last!.day).replace(/^\w+ /, '')} {fmtWeight(w.last!.kg)}
              </span>
            </div>
            {w.pts.length >= 2 && (
              <>
                <Seg options={RANGES} value={range} onChange={setRange} />
                <WeightChart range={range} />
              </>
            )}
            <Button kind="outline" className="w-full" onClick={() => nav.open('weight')}>
              All weigh-ins
            </Button>
          </>
        )}
      </Section>

      <Section n="02" label="Main lifts" right="estimated max">
        {!lifts.length && (
          <p className="text-[16px] leading-snug text-ink-soft">Each main lift gets a line here after its first session. Your old records show as a dashed line.</p>
        )}
        {lifts.map(({ e, pts, old, now, share, first }) => (
          <div key={e.id} className="space-y-1 border-t border-rule pt-3 first:border-t-0 first:pt-0">
            <div className="flex items-baseline gap-2">
              <span className="flex-1 text-[18px] font-medium">{e.name}</span>
              {now !== undefined && <span className="font-mono text-[14px]">now ~{fmtKg(Math.round(now))} kg</span>}
            </div>
            {share !== undefined && (
              <p className="text-[14.5px] text-ink-soft">
                {share}% of your old best{old && !near(old, pts) ? ` (~${Math.round(old)} kg)` : ''}
                {first !== undefined && first !== share ? `, from ${first}% on ${dayName(pts[0].day)}` : ''}.
              </p>
            )}
            {pts.length >= 2 ? (
              <LineChart
                height={130}
                unit="kg"
                step={5}
                points={pts.map((p) => ({ day: p.day, y: Math.round(p.max * 10) / 10, label: `${dayName(p.day)} · estimated max ${fmtKg(Math.round(p.max))} kg` }))}
                reference={old && near(old, pts) ? { y: Math.round(old), label: `old best ~${Math.round(old)}` } : undefined}
              />
            ) : (
              <p className="text-[14px] text-ink-soft">One session so far: the line starts with the second.</p>
            )}
          </div>
        ))}
        <Button kind="quiet" className="w-full" onClick={() => nav.open('records')}>
          Earlier records
        </Button>
      </Section>
      {!w.all.length && !lifts.length && (
        <Empty label="Later" title="Goals, phases and measurements">
          <p>They arrive with the phases in a later version.</p>
        </Empty>
      )}
    </Screen>
  );
}
