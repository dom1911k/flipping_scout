import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { NumberField, ReserveChips, Seg } from '../components/inputs';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { Button, Empty, Screen, Section, Skeleton } from '../components/ui';
import { bandsByLevel } from '../engine/gym';
import { programme, template } from '../engine/programme';
import type { Gym, Size } from '../engine/types';
import { addDays, dayKey, weekStart } from '../lib/day';
import { db } from '../lib/db';
import { planFree, planSession, setsLine, setsOf, startSession, discardSession, type SessionRow, type SetRow } from '../lib/session';
import { activeGym, doneSessions, getSettings } from '../lib/training';

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const dayName = (day: string) => DAY.format(new Date(`${day}T12:00`)).replace(',', '');
const SIZE_NAME: Record<Size, string> = { full: 'Full', short: 'Short', minimum: 'Minimum' };
const KIND: Record<string, string> = { warmup: 'warm-up', calibration: 'finding', heavy: 'heavy', lighter: 'lighter', work: '' };

/** §5.1: history shows honestly which size each session was. */
export function HistoryScreen({ nav }: { nav: Nav }) {
  const list = useLiveQuery(async () => {
    const done = (await doneSessions()).reverse();
    const counts = new Map<string, number>();
    for (const r of (await db.sets.toArray()) as unknown as SetRow[]) if (r.kind !== 'warmup') counts.set(r.sessionId, (counts.get(r.sessionId) ?? 0) + 1);
    return done.map((s) => ({ s, sets: counts.get(s.id) ?? 0 }));
  }, []);
  if (!list) return <Screen title="History" onBack={nav.back}><Skeleton /></Screen>;
  const weeks = [...new Set(list.map((x) => weekStart(x.s.day)))];
  return (
    <Screen title="History" onBack={nav.back}>
      <div className="pt-3">
        <Button kind="outline" className="w-full" onClick={() => nav.open('logPast')}>
          Log a past session
        </Button>
      </div>
      {!list.length && (
        <Empty label="Nothing yet" title="Your sessions will be listed here">
          <p>Every finished session, with its size and sets. Tap one to correct a set or delete it.</p>
        </Empty>
      )}
      {weeks.map((w) => {
        const inWeek = list.filter((x) => weekStart(x.s.day) === w);
        return (
          <Section key={w} label={`Week of ${dayName(w).replace(/^\w+ /, '')}`} right={`${inWeek.length} session${inWeek.length > 1 ? 's' : ''}`}>
            <div>
              {inWeek.map(({ s, sets }) => (
                <button key={s.id} onClick={() => nav.open('session', { id: s.id })} className="flex min-h-14 w-full items-baseline gap-3 border-t border-rule py-2 text-left first:border-t-0 active:bg-fill">
                  <span className="label w-[86px] shrink-0 text-[11px] text-ink-soft">{dayName(s.day)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-medium">{s.name}</span>
                    <span className="block font-mono text-[13px] text-ink-soft">
                      {SIZE_NAME[s.size]} · {sets} set{sets === 1 ? '' : 's'}
                      {s.past ? ' · logged later' : ` · ${Math.max(1, Math.round(((s.endedAt ?? s.touchedAt) - s.startedAt) / 60000))} min`}
                      {s.lighterWeek ? ' · lighter week' : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Section>
        );
      })}
    </Screen>
  );
}

/** One past session: correct a set, delete a set, or delete the session (§5.7). */
export function SessionScreen({ nav, id }: { nav: Nav; id: string }) {
  const data = useLiveQuery(async () => {
    const s = (await db.sessions.get(id)) as unknown as SessionRow | undefined;
    if (!s) return null;
    const gym = ((await db.equipmentProfiles.get(s.gymId)) as unknown as Gym | undefined) ?? (await activeGym());
    return { s, sets: await setsOf(id), bands: bandsByLevel(gym) };
  }, [id]);
  const [edit, setEdit] = useState<SetRow | null>(null);
  if (data === undefined) return <Screen title="" onBack={nav.back}><Skeleton /></Screen>;
  if (data === null) return <Screen title="Deleted" onBack={nav.back}><p className="py-6 text-[17px]">This session no longer exists.</p></Screen>;
  const { s, sets, bands } = data;
  const bandName = (b?: string) => bands.find((x) => x.id === b)?.name;
  return (
    <Screen title={s.name} meta={`${dayName(s.day)} · ${SIZE_NAME[s.size]}${s.past ? ' · logged later' : ''}`} onBack={nav.back}>
      {s.items.map((item) => {
        const mine = sets.filter((r) => r.itemKey === item.key);
        if (!mine.length) return null;
        return (
          <Section key={item.key} label={item.name} right={setsLine(item, mine, bandName)}>
            <div>
              {mine.map((r, n) => (
                <button key={r.id} onClick={() => setEdit(r)} className="flex min-h-12 w-full items-center gap-3 border-t border-rule text-left first:border-t-0 active:bg-fill">
                  <span className="label w-20 shrink-0 text-[11px] text-ink-soft">
                    {n + 1} {KIND[r.kind]}
                  </span>
                  <span className="flex-1 font-mono text-[16px]">
                    {setsLine(item, [{ ...r, kind: 'work' }], bandName)}
                    {r.reserve !== undefined && <span className="text-ink-soft"> · {r.reserve === 5 ? '5+' : r.reserve} left</span>}
                  </span>
                  <span className="label text-[11px] text-ink-soft">Edit</span>
                </button>
              ))}
            </div>
          </Section>
        );
      })}
      <div className="pt-4">
        <Button
          kind="outline"
          className="w-full !border-danger !text-danger"
          onClick={async () => {
            if (await ask({ title: `Delete ${s.name}?`, text: 'The session and its sets are deleted. Progress is worked out again without it.', action: 'Delete', danger: true })) {
              await discardSession(s);
              toast('Session deleted.');
              nav.back();
            }
          }}
        >
          Delete this session
        </Button>
      </div>
      {edit && <EditSetSheet row={edit} weighted={(() => { const it = s.items.find((i) => i.key === edit.itemKey); return it?.load === 'barbell' || it?.load === 'dumbbell'; })()} onClose={() => setEdit(null)} />}
    </Screen>
  );
}

function EditSetSheet({ row, weighted, onClose }: { row: SetRow; weighted: boolean; onClose: () => void }) {
  const [weight, setWeight] = useState(row.weight);
  const [reps, setReps] = useState<number | undefined>(row.reps);
  const [reserve, setReserve] = useState(row.reserve);
  return (
    <Sheet title="Correct this set" onClose={onClose}>
      {weighted && <NumberField label="Weight" unit="kg" value={weight} onChange={setWeight} />}
      <NumberField label="Reps" decimal={false} value={reps} onChange={setReps} />
      <ReserveChips value={reserve} onChange={setReserve} />
      <div className="flex gap-2">
        <Button
          kind="outline"
          className="flex-1"
          onClick={async () => {
            await db.sets.delete(row.id);
            toast('Set deleted.', { undo: () => void db.sets.put(row as never) });
            onClose();
          }}
        >
          Delete set
        </Button>
        <Button
          kind="solid"
          className="flex-1"
          disabled={!reps || (weighted && !weight)}
          onClick={async () => {
            await db.sets.put({ ...row, weight: weighted ? weight : row.weight, reps: reps!, reserve } as never);
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}

/** §5.7 "I can log past sessions": pick the day and the session, then tick the sets off. */
export function LogPastScreen({ nav }: { nav: Nav }) {
  const settings = useLiveQuery(getSettings, []);
  const today = dayKey();
  const [day, setDay] = useState(addDays(today, -1));
  const [t, setT] = useState<string | null>(null);
  const [size, setSize] = useState<Size>('full');
  if (!settings) return <Screen title="Log a past session" onBack={nav.back}><Skeleton /></Screen>;
  const p = programme(settings.programmeId);
  const go = async () => {
    const tpl = t ? template(t) : undefined;
    const plan = tpl ? await planSession(tpl, size) : await planFree();
    const at = new Date(`${day}T12:00`).getTime();
    const id = await startSession({ ...plan, day, size, startedAt: at, touchedAt: at, past: true });
    nav.replace('workout', { id });
  };
  return (
    <Screen title="Log a past session" subtitle="For a session you did without the app. It counts like any other." onBack={nav.back}>
      <Section n="01" label="Day">
        <input type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} className="min-h-12 w-full border-b-[1.5px] border-ink bg-transparent font-mono text-[20px] outline-none focus:border-accent" />
      </Section>
      <Section n="02" label="Session">
        <div className="border-[1.5px] border-ink">
          {[...p.sessions.map((x) => ({ id: x.id as string | null, name: x.name })), { id: null, name: 'Free session' }].map((x, i) => (
            <button key={x.name} role="radio" aria-checked={t === x.id} onClick={() => setT(x.id)} className={`flex min-h-12 w-full items-center px-3 text-left text-[16px] ${i ? 'border-t border-rule' : ''} ${t === x.id ? 'bg-ink text-bg' : 'active:bg-fill'}`}>
              {x.name}
            </button>
          ))}
        </div>
        {t && (
          <Seg
            options={(['full', 'short', 'minimum'] as Size[]).map((v) => ({ value: v, label: SIZE_NAME[v] }))}
            value={size}
            onChange={setSize}
          />
        )}
      </Section>
      <div className="pt-3">
        <Button big className="w-full" onClick={() => void go()}>
          Log the sets
        </Button>
      </div>
    </Screen>
  );
}
