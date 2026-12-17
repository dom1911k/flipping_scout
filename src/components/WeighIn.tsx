import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { collecting, reallyWeight, trend, waterJump } from '../engine/weight';
import { dayKey } from '../lib/day';
import { getMeta, setMeta } from '../lib/db';
import { saveWeighIn, weighIns } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { fmtWeight } from '../lib/num';
import { getProfile } from '../lib/training';
import { ask } from './Confirm';
import { Stepper } from './inputs';
import { toast } from './Toast';
import { Button } from './ui';

const kg1 = (n: number) => Math.round(n * 10) / 10;

/**
 * §7 weigh-in: one number, pre-filled with the last one, nudged by 0.1. On Today until noon.
 * Weigh-in budget: nudge, nudge, Save = 3 taps.
 */
export function WeighInCard({ day = dayKey(), onDone, primary }: { day?: string; onDone?: () => void; primary?: boolean }) {
  const data = useLiveQuery(async () => {
    const all = await weighIns();
    const before = all.filter((w) => w.day < day);
    return { last: before[before.length - 1]?.kg ?? (await getProfile()).weight, count: all.length };
  }, [day]);
  const [kg, setKg] = useState<number | null>(null);
  if (!data) return null;
  const value = kg ?? data.last ?? 80;
  const save = async () => {
    if (reallyWeight(data.last, value) && !(await ask({ title: `${fmtWeight(value)} kg?`, text: `That’s ${fmtWeight(Math.abs(kg1(value - (data.last ?? value))))} kg from the last weigh-in. Typo?`, action: 'Yes, save it', cancel: 'Change it' }))) return;
    lightTap();
    await saveWeighIn(day, kg1(value));
    // §7: explain a jump of more than 1 kg once.
    if (waterJump(data.last, value) && !(await getMeta('waterNoteShown', false))) {
      await setMeta('waterNoteShown', true);
      toast('A jump of over 1 kg in a day is mostly water and food in the gut, not fat. The trend smooths it out.', 6000);
    } else toast('Saved.');
    onDone?.();
  };
  return (
    <div className="space-y-3">
      <Stepper size="md" label="weight" value={fmtWeight(value)} unit={`kg${data.last === undefined ? '' : ` · last ${fmtWeight(data.last)}`}`} onStep={(d) => setKg(kg1(value + d * 0.1))} onType={(n) => setKg(kg1(n))} />
      <Button kind={primary ? 'primary' : 'solid'} className="w-full" onClick={() => void save()}>
        Save {fmtWeight(value)} kg
      </Button>
    </div>
  );
}

/** Trend big, today's number small; "Collecting, 3 of 5" before the 5th weigh-in (§7). */
export function useWeight() {
  return useLiveQuery(async () => {
    const all = await weighIns();
    const pts = trend(all);
    const last = pts[pts.length - 1];
    return { all, pts, last, collecting: collecting(pts.length) };
  }, []);
}
