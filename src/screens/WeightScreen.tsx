import { useState } from 'react';
import type { Nav } from '../App';
import { DateField, NumberField } from '../components/inputs';
import { LineChart } from '../components/LineChart';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { Button, Empty, Screen, Section, Skeleton } from '../components/ui';
import { useWeight, WeighInCard } from '../components/WeighIn';
import { Seg } from '../components/inputs';
import { addDays, dayKey } from '../lib/day';
import { db } from '../lib/db';
import { fmtWeight } from '../lib/num';
import type { WeighInRow } from '../lib/food';
import { dayName } from './HistoryScreen';

export type Range = 30 | 90 | 365 | 0;
export const RANGES: { value: Range; label: string }[] = [
  { value: 30, label: '1 M' },
  { value: 90, label: '3 M' },
  { value: 365, label: '1 Y' },
  { value: 0, label: 'All' },
];

/** The weight chart with its range chips. Phases (and their expected band) come in Stage 3. */
export function WeightChart({ range }: { range: Range }) {
  const w = useWeight();
  if (!w || w.pts.length < 2) return null;
  const from = range ? addDays(dayKey(), -range) : '0000';
  const pts = w.pts.filter((p) => p.day >= from);
  if (pts.length < 2) return <p className="text-[15px] text-ink-soft">No weigh-ins in this range.</p>;
  return <LineChart unit="kg" step={0.5} points={pts.map((p) => ({ day: p.day, y: p.trend, raw: p.kg, label: `${dayName(p.day)} · ${fmtWeight(p.kg)} kg, trend ${fmtWeight(p.trend)}` }))} />;
}

/** §7: every weigh-in, with the trend. Tap one to correct or delete it; add one for a missed day. */
export function WeightScreen({ nav }: { nav: Nav }) {
  const w = useWeight();
  const [range, setRange] = useState<Range>(90);
  const [edit, setEdit] = useState<WeighInRow | 'new' | null>(null);
  if (!w) return <Screen title="Weight" onBack={nav.back}><Skeleton /></Screen>;
  return (
    <Screen title="Weight" onBack={nav.back}>
      {w.pts.length >= 2 && (
        <Section label="Trend" right={w.collecting ?? `${fmtWeight(w.last!.trend)} kg`}>
          <Seg options={RANGES} value={range} onChange={setRange} />
          <WeightChart range={range} />
          <p className="text-[13.5px] text-ink-soft">The line is the trend, the dots the scale. Tap the chart for a day’s numbers.</p>
        </Section>
      )}
      {!w.all.length && (
        <Empty label="Nothing yet" title="Your weigh-ins will be listed here">
          <p>One number in the morning, four or more a week is plenty. The trend appears from the 5th.</p>
        </Empty>
      )}
      <Section label="Weigh-ins" right={`${w.all.length}`}>
        <Button kind="outline" className="w-full" onClick={() => setEdit('new')}>
          Add a weigh-in
        </Button>
        <div>
          {[...w.all].reverse().map((r) => {
            const p = w.pts.find((x) => x.day === r.day);
            return (
              <button key={r.id} onClick={() => setEdit(r)} className="flex min-h-12 w-full items-baseline gap-3 border-t border-rule text-left first:border-t-0 active:bg-fill">
                <span className="label w-[92px] shrink-0 text-[11px] text-ink-soft">{dayName(r.day)}</span>
                <span className="flex-1 font-mono text-[17px]">{fmtWeight(r.kg)} kg</span>
                {p && w.pts.length >= 5 && <span className="font-mono text-[13px] text-ink-soft">trend {fmtWeight(p.trend)}</span>}
              </button>
            );
          })}
        </div>
      </Section>
      {edit === 'new' && <NewWeighIn onClose={() => setEdit(null)} />}
      {edit && edit !== 'new' && <EditWeighIn row={edit} onClose={() => setEdit(null)} />}
    </Screen>
  );
}

function NewWeighIn({ onClose }: { onClose: () => void }) {
  const today = dayKey();
  const [day, setDay] = useState(today);
  return (
    <Sheet title="Add a weigh-in" onClose={onClose}>
      <DateField value={day} max={today} onChange={setDay} />
      <WeighInCard key={day} day={day} onDone={onClose} />
    </Sheet>
  );
}

function EditWeighIn({ row, onClose }: { row: WeighInRow; onClose: () => void }) {
  const [kg, setKg] = useState<number | undefined>(row.kg);
  return (
    <Sheet title={dayName(row.day)} onClose={onClose}>
      <NumberField label="Weight" unit="kg" value={kg} onChange={setKg} />
      <div className="flex gap-2">
        <Button
          kind="outline"
          className="flex-1"
          onClick={async () => {
            await db.weighIns.delete(row.id);
            toast('Weigh-in deleted.', { undo: () => void db.weighIns.put(row as never) });
            onClose();
          }}
        >
          Delete
        </Button>
        <Button
          kind="solid"
          className="flex-1"
          disabled={!kg}
          onClick={async () => {
            await db.weighIns.put({ ...row, kg } as never);
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}
