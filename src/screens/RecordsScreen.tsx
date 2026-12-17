import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { NumberField, Seg, TextField } from '../components/inputs';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { Button, Empty, Screen, Section, Skeleton } from '../components/ui';
import { estimatedMax } from '../engine/strength';
import type { Exercise, PastRecord } from '../engine/types';
import { db, newId, setMeta } from '../lib/db';
import { fmtKg } from '../lib/num';
import { allExercises, pastRecords } from '../lib/training';

type Rec = PastRecord & { id: string };

/**
 * §9 earlier records: lift, weight × reps, a rough date, bodyweight then, exact or from memory.
 * Never used as today's weights (§5.3): only a careful first guess and the way back.
 */
export function RecordsScreen({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => {
    const list = (await allExercises()).filter((e) => e.load === 'barbell' || e.load === 'dumbbell');
    return { recs: await pastRecords(), lifts: [...list.filter((e) => e.main), ...list.filter((e) => !e.main)] };
  }, []);
  const [edit, setEdit] = useState<Partial<Rec> | null>(null);
  if (!data) return <Screen title="Earlier records" onBack={nav.back}><Skeleton /></Screen>;
  const { recs, lifts } = data;
  const name = (id: string) => lifts.find((e) => e.id === id)?.name ?? id;
  const byLift = [...new Set(recs.map((r) => r.exerciseId))];
  return (
    <Screen title="Earlier records" subtitle="From before Rack. Never used as today’s weights: they only give a careful first guess and show the way back." onBack={nav.back}>
      <div className="pt-3">
        <Button kind="solid" className="w-full" onClick={() => setEdit({ exerciseId: 'bench', exact: false })}>
          Add a record
        </Button>
      </div>
      {!recs.length && (
        <Empty label="None yet" title="Your old bests go here">
          <p>Bench 100 kg × 5 in summer 2023, from memory, is enough. A rough date is fine.</p>
        </Empty>
      )}
      {byLift.map((id) => (
        <Section key={id} label={name(id)}>
          <div>
            {recs
              .filter((r) => r.exerciseId === id)
              .map((r) => (
                <button key={r.id} onClick={() => setEdit(r)} className="flex min-h-12 w-full items-baseline gap-3 border-t border-rule py-2 text-left first:border-t-0 active:bg-fill">
                  <span className="font-mono text-[18px] font-medium">
                    {fmtKg(r.weight)} × {r.reps}
                  </span>
                  <span className="min-w-0 flex-1 text-[14.5px] text-ink-soft">
                    {r.when}
                    {r.exact ? '' : ', from memory'}
                    {r.bodyweight ? `, at ${fmtKg(r.bodyweight)} kg` : ''}
                  </span>
                  <span className="shrink-0 font-mono text-[12.5px] text-ink-soft">max ~{fmtKg(Math.round(estimatedMax(r.weight, r.reps) ?? 0))}</span>
                </button>
              ))}
          </div>
        </Section>
      ))}
      {edit && <RecordSheet rec={edit} lifts={lifts} onClose={() => setEdit(null)} />}
    </Screen>
  );
}

function RecordSheet({ rec, lifts, onClose }: { rec: Partial<Rec>; lifts: Exercise[]; onClose: () => void }) {
  const [r, setR] = useState(rec);
  const ok = r.exerciseId && r.weight && r.reps && r.when?.trim();
  return (
    <Sheet title={rec.id ? 'Earlier record' : 'Add a record'} onClose={onClose}>
      <div className="space-y-2">
        <div className="label">Lift</div>
        <select value={r.exerciseId} onChange={(e) => setR({ ...r, exerciseId: e.target.value })} className="min-h-12 w-full border-[1.5px] border-ink bg-bg px-2 text-[16px]">
          {lifts.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-4">
        <NumberField stack className="flex-1" label="Weight" unit="kg" value={r.weight} onChange={(weight) => setR({ ...r, weight })} />
        <NumberField stack className="w-28" label="Reps" decimal={false} value={r.reps} onChange={(reps) => setR({ ...r, reps })} />
      </div>
      <TextField label="When, roughly" placeholder="Summer 2023" value={r.when ?? ''} onChange={(when) => setR({ ...r, when })} />
      <NumberField label="You weighed" unit="kg" placeholder="optional" value={r.bodyweight} onChange={(bodyweight) => setR({ ...r, bodyweight })} />
      <Seg
        options={[
          { value: 1, label: 'Exact' },
          { value: 0, label: 'From memory' },
        ]}
        value={r.exact ? 1 : 0}
        onChange={(v) => setR({ ...r, exact: !!v })}
      />
      {(r.reps ?? 0) > 12 && <p className="text-[14px] text-ink-soft">Sets over 12 reps are kept but don’t count towards the estimated max: too far from a heavy set to say much.</p>}
      <div className="flex gap-2">
        {rec.id && (
          <Button
            kind="outline"
            className="flex-1"
            onClick={async () => {
              await db.pastRecords.delete(rec.id!);
              toast('Record deleted.', { undo: () => void db.pastRecords.put(rec as never) });
              onClose();
            }}
          >
            Delete
          </Button>
        )}
        <Button
          kind="solid"
          className="flex-1"
          disabled={!ok}
          onClick={async () => {
            await db.pastRecords.put({ ...r, id: r.id ?? newId(), when: r.when!.trim() } as never);
            await setMeta('recordsCardDone', true);
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}
