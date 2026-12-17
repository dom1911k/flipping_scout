import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AREA_JOINTS, AREAS, painAction, painAdvice, RED_FLAG_TEXT, repeatedArea, type Area, type PainReport } from '../engine/pain';
import { swapOptions } from '../engine/programme';
import { PATTERN_NAMES } from '../engine/library';
import { canDo } from '../engine/gym';
import type { Exercise, Joint, Pref, Size, Slot } from '../engine/types';
import { db, getMeta, newId, setMeta } from '../lib/db';
import { addExercise, doNext, swapItem, updateItem, visibleItems, isDone, order, type PlanItem, type SessionRow, type SetRow } from '../lib/session';
import { chooseForGood, exerciseById, fillContext, saveSetupNote, setPref, setupNote, type PainStop } from '../lib/training';
import { SIZE_MINUTES } from '../engine/tuning';
import { Seg, TextField } from './inputs';
import { Sheet } from './Sheet';
import { toast } from './Toast';
import { Box, Button } from './ui';

/** The slot an item fills, or one made from its movement in a free session. */
const slotOf = (item: PlanItem, e?: Exercise): Slot => item.slot ?? { key: '', label: e ? PATTERN_NAMES[e.pattern] : '', patterns: e ? [e.pattern] : [], role: item.role };

/** §5.6 the pain button: area, 0–10, sharp or dull. */
export function PainSheet({ session, item, onClose, onSwap, onFinish }: { session: SessionRow; item: PlanItem; onClose: () => void; onSwap: (avoid: Joint[]) => void; onFinish: () => void }) {
  const [p, setP] = useState<Partial<PainReport>>({ sharp: false, numb: false });
  const [result, setResult] = useState<null | { text: string; action: ReturnType<typeof painAction>; repeat: boolean }>(null);
  const [red, setRed] = useState(false);
  const ready = p.area !== undefined && p.level !== undefined;

  const save = async () => {
    const report = p as PainReport;
    const action = painAction(report);
    const e = await exerciseById(item.exerciseId);
    const logs = (await db.painLogs.toArray()) as unknown as { day: string; area: Area; level: number }[];
    await db.painLogs.put({ id: newId(), day: session.day, at: Date.now(), sessionId: session.id, exerciseId: item.exerciseId, pattern: e?.pattern, ...report, action } as never);
    const repeat = repeatedArea([...logs, { day: session.day, area: report.area, level: report.level }], report.area, session.day);
    if (action === 'note') {
      toast(repeat ? 'Noted. Third time in three weeks here: worth seeing a doctor or physio.' : 'Noted. Carry on if it stays like this.', 4000);
      if (!repeat) return onClose();
    }
    if (action !== 'note') {
      // Stop this exercise; for "stop", every exercise of the same movement today too.
      let s = session;
      for (const i of session.items) {
        const same = i.key === item.key || (action === 'stop' && (await exerciseById(i.exerciseId))?.pattern === e?.pattern);
        if (same) s = await updateItem(s, i.key, { ended: true, pain: true });
      }
      if (action === 'stop') {
        const stops = await getMeta<PainStop[]>('painStops', []);
        await setMeta('painStops', [...stops.filter((x) => x.exerciseId !== item.exerciseId), { exerciseId: item.exerciseId, area: report.area, day: session.day }]);
      }
    }
    setResult({ text: painAdvice(action), action, repeat });
  };

  if (red)
    return (
      <Sheet title="Stop now" onClose={onClose}>
        <Box warn>
          <b className="font-semibold">{RED_FLAG_TEXT}</b>
        </Box>
        <Button big kind="solid" className="w-full" onClick={onFinish}>
          End the workout
        </Button>
      </Sheet>
    );

  if (result)
    return (
      <Sheet title={result.action === 'stop' ? 'Stop this movement' : result.action === 'swap' ? 'Stop this exercise' : 'Noted'} onClose={onClose}>
        <p className="text-[17px] leading-snug">{result.text}</p>
        {result.repeat && <Box warn>The same area three times in three weeks. Worth seeing a doctor or physio; the app keeps offering exercises that spare it.</Box>}
        <div className="flex gap-2">
          {result.action === 'swap' && (
            <Button kind="solid" className="flex-1" onClick={() => onSwap(AREA_JOINTS[p.area!])}>
              See alternatives
            </Button>
          )}
          <Button kind={result.action === 'swap' ? 'outline' : 'solid'} className="flex-1" onClick={onClose}>
            {result.action === 'swap' ? 'Not now' : 'Got it'}
          </Button>
        </div>
      </Sheet>
    );

  return (
    <Sheet title="Something hurts" onClose={onClose}>
      <div className="space-y-2">
        <div className="label">Where</div>
        <div className="grid grid-cols-2 gap-1.5">
          {AREAS.map((a) => (
            <button
              key={a.id}
              aria-pressed={p.area === a.id}
              onClick={() => setP({ ...p, area: a.id })}
              className={`min-h-12 border-[1.5px] px-3 text-left text-[15px] ${p.area === a.id ? 'border-ink bg-ink text-bg' : 'border-rule active:bg-fill'}`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className="label flex justify-between">
          <span>How much, 0–10</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              aria-pressed={p.level === n}
              onClick={() => setP({ ...p, level: n })}
              className={`min-h-12 border-[1.5px] font-mono text-[18px] ${p.level === n ? 'border-ink bg-ink text-bg' : 'border-ink active:bg-fill'}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <Seg
        options={[
          { value: 0, label: 'Dull' },
          { value: 1, label: 'Sharp' },
        ]}
        value={p.sharp ? 1 : 0}
        onChange={(v) => setP({ ...p, sharp: !!v })}
      />
      <button aria-pressed={p.numb} onClick={() => setP({ ...p, numb: !p.numb })} className="flex min-h-12 w-full items-center gap-3 text-left text-[16px] active:bg-fill">
        <i className={`h-6 w-6 border-[1.5px] border-ink ${p.numb ? 'bg-ink' : ''}`} aria-hidden />
        Numbness or tingling
      </button>
      <Button big kind="solid" className="w-full" disabled={!ready} onClick={() => void save()}>
        Save
      </Button>
      <button onClick={() => setRed(true)} className="min-h-12 w-full border-[1.5px] border-danger px-3 text-left text-[15px] text-danger active:bg-fill">
        Chest pain, fainting or unusual breathlessness
      </button>
    </Sheet>
  );
}

/** §5.2 swap: only sensible alternatives for the slot, for today or for good. */
export function SwapSheet({ session, item, avoid = [], onClose }: { session: SessionRow; item: PlanItem; avoid?: Joint[]; onClose: () => void }) {
  const options = useLiveQuery(async () => {
    const e = await exerciseById(item.exerciseId);
    const ctx = await fillContext();
    const used = new Set(session.items.filter((i) => !i.skipped && !i.ended).map((i) => i.exerciseId));
    return swapOptions(slotOf(item, e), item.exerciseId, ctx, avoid).filter((x) => !used.has(x.id)).slice(0, 8);
  }, [item.key]);
  const swap = async (id: string, forGood: boolean) => {
    if (forGood && item.slot) await chooseForGood(item.slot.key, id);
    await swapItem(session, item.key, id);
    toast(forGood ? 'Swapped, also for next time.' : 'Swapped for today.');
    onClose();
  };
  return (
    <Sheet title={`Instead of ${item.name.toLowerCase()}`} onClose={onClose}>
      {avoid.length > 0 && <p className="text-[15px] text-ink-soft">Only exercises that spare the painful spot.</p>}
      {options && !options.length && <p className="text-[16px]">Nothing else fits this slot with this gym. Skip it for today instead.</p>}
      <div>
        {options?.map((e) => (
          <div key={e.id} className="flex items-center gap-2 border-b border-rule py-2">
            <span className="min-w-0 flex-1 text-[17px] leading-snug">{e.name}</span>
            <Button kind="outline" className="!min-h-12 !px-3" onClick={() => void swap(e.id, false)}>
              Today
            </Button>
            {item.slot && (
              <Button kind="outline" className="!min-h-12 !px-3" onClick={() => void swap(e.id, true)}>
                For good
              </Button>
            )}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/** §5.2 my set-up note (always shown) and a note for today. */
export function NoteSheet({ session, item, onClose }: { session: SessionRow; item: PlanItem; onClose: () => void }) {
  const saved = useLiveQuery(() => setupNote(item.exerciseId), [item.exerciseId]);
  const [setup, setSetup] = useState<string | null>(null);
  const [today, setToday] = useState(item.note ?? '');
  return (
    <Sheet title="Note" onClose={onClose}>
      <TextField label="Set-up, shown every time" placeholder="Pins at hole 7, bench on 3, narrow grip" multiline value={setup ?? saved ?? ''} onChange={setSetup} />
      <TextField label="Today only" placeholder="Left shoulder a bit tight" multiline value={today} onChange={setToday} />
      <Button
        kind="solid"
        className="w-full"
        onClick={async () => {
          if (setup !== null) await saveSetupNote(item.exerciseId, setup);
          await updateItem(session, item.key, { note: today.trim() || undefined });
          onClose();
        }}
      >
        Save
      </Button>
    </Sheet>
  );
}

/** Size, doing another exercise next, Undo, Finish here. */
export function MenuSheet({ session, sets, item, onClose, onUndo, onFinish, onAdd }: { session: SessionRow; sets: SetRow[]; item?: PlanItem; onClose: () => void; onUndo: () => void; onFinish: () => void; onAdd: () => void }) {
  const later = visibleItems(session, sets).filter((i) => !i.skipped && !i.ended && i.key !== item?.key && order(session, sets).some((x) => x.item.key === i.key && !isDone(sets, x)));
  return (
    <Sheet title={session.name} onClose={onClose}>
      <div className="space-y-2">
        <div className="label">Size</div>
        <Seg<Size>
          options={(['full', 'short', 'minimum'] as Size[]).map((v) => ({ value: v, label: v === 'full' ? 'Full' : v === 'short' ? 'Short' : 'Minimum' }))}
          value={session.size}
          onChange={async (size) => {
            await db.sessions.put({ ...session, size } as never);
            toast(`${size === 'full' ? 'Full' : size === 'short' ? 'Short' : 'Minimum'}: about ${SIZE_MINUTES[size][0]}–${SIZE_MINUTES[size][1]} min. What you did is kept.`, 3000);
          }}
        />
      </div>
      {later.length > 0 && (
        <div className="space-y-1">
          <div className="label">Do next instead</div>
          {later.map((i) => (
            <button
              key={i.key}
              onClick={async () => {
                await doNext(session, i.key);
                onClose();
              }}
              className="flex min-h-12 w-full items-center border-b border-rule text-left text-[17px] active:bg-fill"
            >
              {i.name}
            </button>
          ))}
        </div>
      )}
      <Button kind="outline" className="w-full" onClick={() => (onClose(), onAdd())}>
        Add an exercise
      </Button>
      <div className="flex gap-2">
        <Button kind="outline" className="flex-1" disabled={!sets.length} onClick={() => (onUndo(), onClose())}>
          Undo last set
        </Button>
        <Button kind="solid" className="flex-1" onClick={() => (onClose(), onFinish())}>
          Finish here
        </Button>
      </div>
      <p className="text-[14px] text-ink-soft">Finishing early is fine: everything you did is saved and counts.</p>
    </Sheet>
  );
}

/** §4: the first time an exercise comes up: how do you feel about it? Only Like it and Fine are suggested again. */
export function PrefRow({ item, session, onSwap }: { item: PlanItem; session: SessionRow; onSwap: () => void }) {
  const choose = async (p: Pref) => {
    await setPref(item.exerciseId, p);
    await updateItem(session, item.key, { askPref: false });
    if (p === 'dont' || p === 'cant') onSwap();
  };
  return (
    <div className="space-y-1.5 border-t border-rule pt-2 pb-2.5">
      <div className="label text-[11px] text-ink-soft">New exercise · how do you feel about it?</div>
      <div className="grid grid-cols-4 gap-1">
        {(
          [
            ['like', 'Like it'],
            ['fine', 'Fine'],
            ['dont', 'Don’t want to'],
            ['cant', 'Can’t now'],
          ] as [Pref, string][]
        ).map(([p, label]) => (
          <button key={p} onClick={() => void choose(p)} className="min-h-12 border border-ink px-1 text-[13px] leading-tight active:bg-fill">
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Free session (§5.1) or one more exercise: anything this gym allows, searchable. */
export function AddExerciseSheet({ session, onClose }: { session: SessionRow; onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = useLiveQuery(async () => {
    const ctx = await fillContext();
    return ctx.exercises.filter((e) => canDo(ctx.gym, e) && ctx.prefs[e.id] !== 'dont' && ctx.prefs[e.id] !== 'cant');
  }, []);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (list ?? []).filter((e) => words.every((w) => `${e.name} ${PATTERN_NAMES[e.pattern]}`.toLowerCase().includes(w)));
  return (
    <Sheet title="Add an exercise" onClose={onClose}>
      <TextField placeholder="Search: bench, row, band …" value={q} onChange={setQ} />
      <div>
        {shown.slice(0, 40).map((e) => (
          <button
            key={e.id}
            onClick={async () => {
              await addExercise(session, e.id, e.main ? 'heavy' : 'accessory');
              onClose();
            }}
            className="flex min-h-12 w-full items-baseline gap-3 border-b border-rule py-2 text-left active:bg-fill"
          >
            <span className="flex-1 text-[17px]">{e.name}</span>
            <span className="font-mono text-[12.5px] text-ink-soft">{PATTERN_NAMES[e.pattern].toLowerCase()}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
