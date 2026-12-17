import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ReserveChips, Stepper } from '../components/inputs';
import { BandSwatch, PlateChangeText, Sleeve } from '../components/Plates';
import { toast } from '../components/Toast';
import { Button, Num, Skeleton } from '../components/ui';
import { AddExerciseSheet, MenuSheet, NoteSheet, PainSheet, PrefRow, SwapSheet } from '../components/WorkoutSheets';
import { bandsByLevel } from '../engine/gym';
import { changeBetween, changeTo, loadsFor, nearest, stepDown, stepUp, type Sleeve as SleeveT } from '../engine/plates';
import { learnedPace, minutesLeft } from '../engine/queue';
import { SECONDS_STEP } from '../engine/tuning';
import type { Gym } from '../engine/types';
import { db, getMeta, setMeta } from '../lib/db';
import { lightTap } from '../lib/haptics';
import { isNative, Rack } from '../lib/native';
import { fmtKg } from '../lib/num';
import {
  addSet,
  answerReserve,
  current,
  finishSession,
  isDone,
  logSet,
  order,
  restAfter,
  setsOf,
  undoLast,
  updateItem,
  visibleItems,
  weightWords,
  type PlanItem,
  type SessionRow,
  type SetRow,
} from '../lib/session';
import { activeGym, setupNote } from '../lib/training';

const KIND: Record<string, string> = { warmup: 'Warm-up', calibration: 'Finding the weight', heavy: 'Heavy set', lighter: 'Lighter set', work: 'Set' };

/** The plates on the bar before a set: every barbell set done so far, in the order it was done. */
function sleeveBefore(gym: Gym, s: SessionRow, sets: SetRow[]): SleeveT {
  let sleeve: SleeveT = [];
  for (const r of sets) {
    const item = s.items.find((i) => i.key === r.itemKey);
    if (item?.load !== 'barbell' || r.weight === undefined) continue;
    sleeve = sleeveFor(gym, sleeve, item.sets[r.idx]?.sleeve, item.sets[r.idx]?.weight, r.weight);
  }
  return sleeve;
}

/** The planned plates when they still fit the weight and move no more plates than the simplest way; otherwise the simplest way. */
function sleeveFor(gym: Gym, from: SleeveT, planned: SleeveT | undefined, plannedW: number | undefined, w: number): SleeveT {
  const simple = changeTo(gym, from, w);
  if (planned && plannedW === w && simple && changeBetween(from, planned).moves <= simple.moves) return planned;
  return simple?.sleeve ?? from;
}

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (s: number) => `${Math.floor(s / 60)}:${pad(Math.max(0, s) % 60)}`;
const setText = (i: PlanItem, w: number | undefined, reps: number, band?: string) => {
  const r = `${reps}${i.seconds ? ' s' : ''}`;
  if (i.load === 'barbell' || i.load === 'dumbbell') return `${fmtKg(w ?? 0)} kg × ${r}`;
  if (band) return `${band} band × ${r}`;
  return i.seconds ? `${reps} seconds` : `${reps} reps`;
};

interface Rest {
  until: number;
  total: number;
}

/**
 * §5.7 the workout screen: one exercise at a time, big numbers, usable with one sweaty thumb.
 * One big tap logs a set as planned. Every set is saved the moment it's tapped.
 */
export function WorkoutScreen({ nav, id }: { nav: Nav; id: string }) {
  const session = useLiveQuery(() => db.sessions.get(id), [id]) as SessionRow | undefined | null;
  const sets = useLiveQuery(() => setsOf(id), [id]);
  const gym = useLiveQuery(async () => ((session ? await db.equipmentProfiles.get(session.gymId) : undefined) as unknown as Gym | undefined) ?? activeGym(), [session?.gymId]);
  const pace = useLiveQuery(paceFromHistory, []);
  const [rest, setRest] = useState<Rest | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lastRow, setLastRow] = useState<SetRow | null>(null);
  const [sheet, setSheet] = useState<null | 'pain' | 'swap' | 'note' | 'menu' | 'add'>(null);
  const [edit, setEdit] = useState<{ key: string; weight?: number; band?: string; reps: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const past = !!session?.past;

  // §5.7: the screen stays on while the workout is open.
  useEffect(() => {
    if (!isNative || past) return;
    void Rack.keepAwake({ on: true }).catch(() => undefined);
    return () => void Rack.keepAwake({ on: false }).catch(() => undefined);
  }, [past]);

  // The rest timer runs natively (screen off, app in the background); the screen follows it.
  useEffect(() => {
    if (!isNative) return;
    void Rack.timer().then((t) => t.running && setRest({ until: t.endAt, total: Math.round((t.endAt - t.startedAt) / 1000) }));
    const sub = Rack.addListener('timer', (t) => setRest(t.running ? { until: t.endAt, total: Math.round((t.endAt - t.startedAt) / 1000) } : null));
    return () => void sub.then((h) => h.remove());
  }, []);
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (!isNative && Date.now() >= rest.until) setRest(null);
    }, 250);
    return () => clearInterval(t);
  }, [rest]);

  const x = session && sets ? current(session, sets) : undefined;
  const xKey = x ? `${x.item.key}#${x.idx}` : '';
  const editing = edit && edit.key === xKey ? edit : null;
  const weight = editing?.weight ?? x?.set.weight;
  const band = editing?.band ?? x?.set.band;
  const reps = editing?.reps ?? x?.set.reps ?? 0;

  const note = useLiveQuery(() => (x ? setupNote(x.item.exerciseId) : ''), [x?.item.exerciseId]);

  const loads = useMemo(() => (gym && x && (x.item.load === 'barbell' || x.item.load === 'dumbbell') ? loadsFor(gym, x.item.load) : []), [gym, x]);
  const bands = useMemo(() => (gym ? bandsByLevel(gym) : []), [gym]);
  const bandName = (id?: string) => bands.find((b) => b.id === id)?.name;

  const startRest = useCallback(
    async (seconds: number, text: string) => {
      if (past || seconds <= 0) return;
      if (isNative) {
        // §4: notifications are asked when the first rest timer starts, with one sentence why.
        if (!(await getMeta('notifAsked', false))) {
          await setMeta('notifAsked', true);
          toast('Allow notifications so the rest timer can ring with the screen off.', 4000);
          await Rack.askNotifications().catch(() => undefined);
        }
        const t = await Rack.startTimer({ seconds, title: 'Rest', text });
        setRest({ until: t.endAt, total: seconds });
      } else setRest({ until: Date.now() + seconds * 1000, total: seconds });
    },
    [past],
  );

  if (!session || !sets || !gym) return <div className="px-[18px] pt-safe"><Skeleton /></div>;
  if (session.status !== 'active') return <div className="px-[18px] pt-safe"><p className="py-10 text-[18px]">This workout is finished.</p><Button onClick={() => nav.back()}>Back</Button></div>;

  const seq = order(session, sets);
  const visible = visibleItems(session, sets).filter((i) => !i.skipped);
  const remaining = seq.filter((s) => !s.item.ended && !isDone(sets, s));
  const minutes = minutesLeft(
    {
      warmups: remaining.filter((s) => s.set.kind === 'warmup').length,
      main: remaining.filter((s) => s.set.kind !== 'warmup' && s.item.role !== 'accessory').length,
      accessory: remaining.filter((s) => s.item.role === 'accessory').length,
    },
    pace ?? learnedPace({ main: [], accessory: [] }),
  );
  const exerciseNo = x ? visible.findIndex((i) => i.key === x.item.key) + 1 : visible.length;

  const done = async () => {
    if (!x || busy) return;
    setBusy(true);
    try {
      lightTap();
      const ask = x.set.ask;
      const asked = x.item.mode === 'normal' && ask ? Math.round((x.item.reserve[0] + x.item.reserve[1]) / 2) : undefined;
      const r = await logSet(session, x, { weight: x.item.load === 'barbell' || x.item.load === 'dumbbell' ? weight : undefined, band, reps, reserve: asked });
      setEdit(null);
      setLastRow(ask ? r.row : null);
      if (r.note) toast(r.note, 3500);
      const after = [...sets, r.row];
      const next = current(r.session, after);
      const secs = next ? restAfter(r.session, after, x) : 0;
      if (next && secs > 0) await startRest(secs, `Next: ${next.item.name}, ${setText(next.item, next.set.weight, next.set.reps, bandName(next.set.band))}`);
      else if (rest) {
        if (isNative) await Rack.skipTimer();
        setRest(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const tickWarmups = async () => {
    if (!x || busy) return;
    setBusy(true);
    let s = session;
    let all = sets;
    try {
      for (const w of seq.filter((y) => y.item.key === x.item.key && y.set.kind === 'warmup' && !isDone(all, y))) {
        const r = await logSet(s, w, { weight: w.set.weight, reps: w.set.reps });
        s = r.session;
        all = [...all, r.row];
      }
      lightTap();
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    const s = await undoLast(session);
    if (s) {
      setLastRow(null);
      setEdit(null);
      if (rest) {
        if (isNative) await Rack.skipTimer();
        setRest(null);
      }
      toast('Last set taken back.');
    }
  };

  const finish = async () => {
    if (isNative && rest) await Rack.skipTimer().catch(() => undefined);
    const s = await finishSession(session);
    if (s.status === 'done') nav.replace('end', { id: s.id });
    else nav.back();
  };

  const stepWeight = (dir: 1 | -1) => {
    if (!x) return;
    if (x.item.load === 'band' || x.item.load === 'assisted') {
      const i = Math.max(0, bands.findIndex((b) => b.id === band));
      const nb = bands[Math.min(bands.length - 1, Math.max(0, i + dir))];
      setEdit({ key: xKey, weight, band: nb?.id, reps });
    } else if (loads.length) {
      const w = weight ?? loads[0];
      setEdit({ key: xKey, weight: dir > 0 ? stepUp(loads, w) : stepDown(loads, w), band, reps });
    }
  };
  const typeWeight = (n: number) => loads.length && setEdit({ key: xKey, weight: nearest(loads, n), band, reps });
  const stepReps = (dir: 1 | -1) => setEdit({ key: xKey, weight, band, reps: Math.max(0, reps + dir * (x?.item.seconds ? SECONDS_STEP : 1)) });

  const resting = rest && rest.until > now && x;
  const lastItem = lastRow && session.items.find((i) => i.key === lastRow.itemKey);
  const lastAnswered = lastRow ? (sets.find((r) => r.id === lastRow.id)?.reserve ?? undefined) : undefined;
  const answer = async (n: number) => {
    if (!lastRow) return;
    const r = await answerReserve(session, sets.find((s) => s.id === lastRow.id) ?? lastRow, n);
    if (r.note) toast(r.note, 3500);
  };
  const reserveQuestion = lastRow && lastItem && (
    <section className="space-y-2.5 border-b border-rule pt-3 pb-4">
      <div className="label">How many more could you have done?</div>
      <p className="text-[14.5px] text-ink-soft">
        {lastItem.key !== x?.item.key ? `${lastItem.name}, ${KIND[lastRow.kind].toLowerCase()}` : KIND[lastRow.kind]}: {setText(lastItem, lastRow.weight, lastRow.reps, bandName(lastRow.band))}
        {lastItem.mode !== 'normal' && lastAnswered === undefined && <b className="font-medium text-ink"> · your answer sets the next weight</b>}
      </p>
      <ReserveChips value={lastAnswered} onChange={(n) => void answer(n)} />
    </section>
  );

  // ---- Header: back (the workout keeps going), where you are, Finish here ----
  const header = (
    <>
      <header className="-mx-1 flex min-h-12 items-center">
        <button onClick={() => nav.back()} aria-label="Back (the workout stays open)" className="flex h-12 w-11 items-center justify-center active:bg-fill">
          <ChevronLeft size={24} strokeWidth={1.6} />
        </button>
        <button onClick={() => setSheet('menu')} className="label min-h-12 min-w-0 flex-1 truncate pl-0.5 text-left">
          {session.name} · {session.size}
          {past && ' · logged later'}
        </button>
        <Button kind="outline" className="!min-h-10 !px-2.5 !text-[12px]" onClick={() => void finish()}>
          Finish here
        </Button>
      </header>
      <div className="mt-1 mb-2 flex gap-1" aria-hidden>
        {visible.map((i) => {
          const all = i.sets.length || 1;
          const n = sets.filter((r) => r.itemKey === i.key).length;
          return (
            <i key={i.key} className="relative h-1.5 flex-1 bg-fill">
              <em className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${i.ended ? 100 : Math.min(100, (n / all) * 100)}%` }} />
            </i>
          );
        })}
      </div>
      <div className="font-mono text-[13px] font-medium text-ink-soft">
        {x ? `Exercise ${exerciseNo} of ${visible.length}` : sets.length ? 'All done' : ''}
        {x && !past && ` · about ${minutes} min left`}
      </div>
    </>
  );

  if (!x)
    return (
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-[18px] pt-safe pb-safe">
        {header}
        {reserveQuestion}
        <div className="flex-1 py-6">
          {sets.length ? (
            <>
              <h1 className="text-[36px] leading-tight tracking-[-0.03em]">That was the last set.</h1>
              <p className="mt-2 text-[16px] text-ink-soft">Everything is saved. Finish to see what went up{session.free ? ', or add another exercise' : ''}.</p>
            </>
          ) : (
            <>
              <h1 className="text-[36px] leading-tight tracking-[-0.03em]">{session.free ? 'Pick your first exercise.' : 'Nothing left to do.'}</h1>
              <p className="mt-2 text-[16px] text-ink-soft">{session.free ? 'Add exercises one by one. The sets are worked out from your history, like in any session.' : 'Add an exercise, or finish.'}</p>
            </>
          )}
        </div>
        <div className="space-y-2 pb-3">
          <Button big kind={sets.length ? 'outline' : 'primary'} className="w-full" onClick={() => setSheet('add')}>
            Add an exercise
          </Button>
          {sets.length > 0 && (
            <Button big className="w-full" onClick={() => void finish()}>
              Finish
            </Button>
          )}
          {sets.length > 0 && (
            <Button kind="quiet" className="w-full" onClick={() => void undo()}>
              Undo last set
            </Button>
          )}
          {!sets.length && (
            <Button kind="quiet" className="w-full" onClick={() => void finish()}>
              Close without logging
            </Button>
          )}
        </div>
        {sheet === 'add' && <AddExerciseSheet session={session} onClose={() => setSheet(null)} />}
        {sheet === 'menu' && <MenuSheet session={session} sets={sets} onClose={() => setSheet(null)} onUndo={() => void undo()} onFinish={() => void finish()} onAdd={() => setSheet('add')} />}
      </div>
    );

  const item = x.item;
  const ww = weightWords(item, weight, bandName(band));
  const work = item.sets.filter((s) => s.kind !== 'warmup');
  const warm = item.sets.filter((s) => s.kind === 'warmup');
  const nInKind = item.sets.slice(0, x.idx + 1).filter((s) => (s.kind === 'warmup') === (x.set.kind === 'warmup')).length;
  const lastSame = item.last?.filter((s) => s.kind !== 'warmup')[Math.max(0, nInKind - 1)];
  const pair = visible.filter((i) => i.block === item.block);
  const partner = pair.length === 2 ? pair.find((i) => i.key !== item.key) : undefined;
  const partnerNext = partner && seq.find((y) => y.item.key === partner.key && !isDone(sets, y) && !y.item.ended);
  const letter = String.fromCharCode(65 + [...new Set(visible.filter((i) => visible.filter((j) => j.block === i.block).length === 2).map((i) => i.block))].indexOf(item.block));
  const tag = partner ? `${letter}${pair.indexOf(item) + 1}` : x.set.kind === 'warmup' ? `${nInKind}/${warm.length}` : x.set.kind === 'calibration' ? `#${nInKind}` : `${nInKind}/${work.length}`;

  // Plate helper: from the plates on the bar now to this set.
  let plates: { sleeve: SleeveT; added: boolean[]; off: number[]; on: number[] } | null = null;
  if (item.load === 'barbell' && weight !== undefined) {
    const before = sleeveBefore(gym, session, sets);
    const target = sleeveFor(gym, before, x.set.sleeve, x.set.weight, weight);
    const c = changeBetween(before, target);
    plates = { ...c, sleeve: target, added: target.map((_, i) => i >= target.length - c.on.length) };
  }

  const nextInItem = seq.find((y) => y.item.key === item.key && !isDone(sets, y) && !(y.idx === x.idx));
  const nextLine =
    nextInItem && nextInItem.set.kind !== x.set.kind
      ? `${work.filter((s) => s.kind === nextInItem.set.kind).length} ${KIND[nextInItem.set.kind].toLowerCase()}${work.filter((s) => s.kind === nextInItem.set.kind).length > 1 ? 's' : ''} · ${setText(item, nextInItem.set.weight, nextInItem.set.reps, bandName(nextInItem.set.band))}`
      : undefined;

  const unitReps = `${item.seconds ? 'seconds' : 'reps'}${item.perSide ? ' each side' : ''} · ${x.set.kind === 'warmup' ? 'warm-up, keep it easy' : x.set.kind === 'calibration' ? 'stop with about 4 left' : `aim ${item.reps[0]}–${item.reps[1]}`}`;

  // ---- Rest view (§5.7): the timer, the question about the set just done, and the next set ----
  if (resting) {
    const left = Math.ceil((rest.until - now) / 1000);
    return (
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-[18px] pt-safe pb-safe">
        {header}
        <section className="mt-2 space-y-2 border-b-2 border-ink pt-2 pb-4">
          <div className="label flex justify-between">
            <span>Rest</span>
            <span className="text-[13px] font-medium tracking-normal text-ink-soft normal-case">of {clock(rest.total)}</span>
          </div>
          <div className="text-center font-mono text-[104px] leading-none font-medium tracking-[-0.06em] tabular" role="timer" aria-live="off">
            <Num>{clock(left)}</Num>
          </div>
          <div className="relative h-2.5 bg-fill" aria-hidden>
            <i className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${Math.min(100, ((rest.total - left) / rest.total) * 100)}%` }} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              big
              kind="outline"
              className="flex-1 !normal-case"
              onClick={async () => {
                if (isNative) {
                  const t = await Rack.extendTimer({ seconds: 30 });
                  setRest({ until: t.endAt, total: rest.total + 30 });
                } else setRest({ until: rest.until + 30_000, total: rest.total + 30 });
              }}
            >
              +30 s
            </Button>
            <Button
              big
              kind="outline"
              className="flex-1"
              onClick={async () => {
                if (isNative) await Rack.skipTimer();
                setRest(null);
              }}
            >
              Skip rest
            </Button>
          </div>
        </section>
        {reserveQuestion}
        <section className="space-y-2 pt-3 pb-3">
          <div className="label flex justify-between gap-2">
            <span>Next</span>
            <span className="truncate text-[13px] font-medium tracking-normal text-ink-soft normal-case">
              {item.name} · {KIND[x.set.kind].toLowerCase()}
            </span>
          </div>
          <p className="text-[20px] leading-snug">{setText(item, weight, reps, bandName(band))}</p>
          {plates && (
            <div className="flex items-center justify-between">
              <Sleeve plates={plates.sleeve} added={plates.added} colors={gym.plates} />
              <PlateChangeText off={plates.off} on={plates.on} empty={!plates.sleeve.length} />
            </div>
          )}
        </section>
        <p className="mt-auto pb-2 text-center text-[14px] text-ink-soft">Screen off is fine: it buzzes and chimes when it’s time.</p>
        <Button kind="quiet" className="mb-2 w-full" onClick={() => void undo()}>
          Undo last set
        </Button>
        {sheet === 'menu' && <MenuSheet session={session} sets={sets} onClose={() => setSheet(null)} onUndo={() => void undo()} onFinish={() => void finish()} onAdd={() => setSheet('add')} />}
        {sheet === 'add' && <AddExerciseSheet session={session} onClose={() => setSheet(null)} />}
      </div>
    );
  }

  // ---- Set view ----
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col px-[18px] pt-safe pb-safe">
      {header}
      <h1 className="pt-2 pb-2 text-[34px] leading-[1.05] tracking-[-0.03em]">{partner ? `Superset ${letter}` : item.name}</h1>
      {item.askPref && <PrefRow item={item} session={session} onSwap={() => setSheet('swap')} />}
      {reserveQuestion}
      <KV k="Why">{item.reason}</KV>
      {note && <KV k="Set-up">{note}</KV>}
      {item.safety && !sets.some((r) => r.itemKey === item.key) && (
        <div className="flex gap-2.5 border-t border-rule bg-warn-soft px-2 py-2 text-[15px] leading-snug">
          <span className="label w-[70px] shrink-0 pt-0.5 text-[11px] text-warn">Safety</span>
          <span>
            <b className="font-semibold">Safety bars set to the right height?</b>
            {!gym.safetyBars && ' No safety bars in this gym: keep 2 or more in reserve on every set.'}
          </span>
        </div>
      )}
      {warm.length > 0 && x.set.kind !== 'warmup' && (
        <KV k="Warm-up" dim>
          ✓ {warm.map((w) => `${fmtKg(w.weight ?? 0)}×${w.reps}`).join(' · ')}
        </KV>
      )}

      <section data-kind={x.set.kind} className="my-1 space-y-1.5 border-y-2 border-ink pt-3 pb-2.5">
        <div className="label flex items-baseline gap-2.5">
          <span className="self-center bg-ink px-[5px] pt-0.5 pb-px tracking-[0.04em] text-bg">{tag}</span>
          <span className="min-w-0 flex-1 truncate">
            {partner ? (
              <>
                {item.name}
                {band && item.load !== 'barbell' && (
                  <span className="ml-1.5 normal-case tracking-normal">
                    <BandSwatch color={bands.find((b) => b.id === band)?.color ?? '#888'} /> {bandName(band)?.toLowerCase()}
                  </span>
                )}
              </>
            ) : (
              KIND[x.set.kind]
            )}
          </span>
          {lastSame && x.set.kind !== 'warmup' && (
            <span className="text-[13px] font-medium tracking-normal text-ink-soft normal-case">last {setText(item, lastSame.weight, lastSame.reps, bandName(lastSame.band))}</span>
          )}
        </div>
        {item.load !== 'bodyweight' && (
          <Stepper
            size="xl"
            label="weight"
            value={item.load === 'barbell' || item.load === 'dumbbell' ? fmtKg(weight ?? 0) : (bandName(band) ?? '—')}
            unit={ww.unit}
            onStep={stepWeight}
            onType={item.load === 'barbell' || item.load === 'dumbbell' ? typeWeight : undefined}
          />
        )}
        <Stepper size={item.load === 'bodyweight' ? 'xl' : 'lg'} label={item.seconds ? 'seconds' : 'reps'} value={String(reps)} unit={unitReps} onStep={stepReps} onType={(n) => setEdit({ key: xKey, weight, band, reps: Math.max(0, Math.round(n)) })} typeDecimal={false} />
        {plates && (
          <div className="flex items-center justify-between border-t border-rule pt-1">
            <Sleeve plates={plates.sleeve} added={plates.added} colors={gym.plates} />
            <PlateChangeText off={plates.off} on={plates.on} empty={!plates.sleeve.length} />
          </div>
        )}
        {x.set.kind === 'warmup' && warm.length > 1 && (
          <Button kind="quiet" className="w-full" onClick={() => void tickWarmups()}>
            Tick all warm-ups
          </Button>
        )}
      </section>
      {partnerNext && (
        <KV k="Then">
          {partner!.name}: {setText(partner!, partnerNext.set.weight, partnerNext.set.reps, bandName(partnerNext.set.band))}. Rest after the pair.
        </KV>
      )}
      {!partner && nextLine && <KV k="Next">{nextLine}</KV>}

      <div className="mt-auto pt-3">
        <div className="flex border-[1.5px] border-ink">
          {(
            [
              ['Pain', () => setSheet('pain')],
              ['Swap', () => setSheet('swap')],
              [
                'Skip',
                async () => {
                  const started = sets.some((r) => r.itemKey === item.key);
                  await updateItem(session, item.key, started ? { ended: true } : { skipped: true });
                  toast(`${item.name} skipped.`, { undo: async () => void updateItem((await db.sessions.get(session.id)) as unknown as SessionRow, item.key, { ended: false, skipped: false }) });
                },
              ],
              ['Note', () => setSheet('note')],
              ['+ Set', () => void addSet(session, item.key).then(() => toast('One more set added.'))],
            ] as const
          ).map(([label, on], i) => (
            <button key={label} onClick={() => void on()} className={`label min-h-14 flex-1 active:bg-fill ${i ? 'border-l-[1.5px] border-ink' : ''}`}>
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={() => void done()}
          disabled={busy}
          className="mt-2 mb-1.5 flex min-h-[76px] w-full flex-col items-center justify-center bg-accent text-on-accent active:brightness-95 disabled:opacity-60"
        >
          <span className="text-[22px] font-semibold tracking-[-0.015em]">{editing ? 'Done' : 'Done as planned'}</span>
          <small className="mt-0.5 font-mono text-[13.5px] font-medium">
            {setText(item, weight, reps, bandName(band))}
            {partnerNext ? `, then ${letter}${pair.indexOf(partner!) + 1}` : ''}
          </small>
        </button>
      </div>

      {sheet === 'pain' && <PainSheet session={session} item={item} onClose={() => setSheet(null)} onSwap={() => setSheet('swap')} onFinish={() => void finish()} />}
      {sheet === 'swap' && <SwapSheet session={session} item={item} onClose={() => setSheet(null)} />}
      {sheet === 'note' && <NoteSheet session={session} item={item} onClose={() => setSheet(null)} />}
      {sheet === 'add' && <AddExerciseSheet session={session} onClose={() => setSheet(null)} />}
      {sheet === 'menu' && <MenuSheet session={session} sets={sets} item={item} onClose={() => setSheet(null)} onUndo={() => void undo()} onFinish={() => void finish()} onAdd={() => setSheet('add')} />}
    </div>
  );
}

function KV({ k, children, dim }: { k: string; children: React.ReactNode; dim?: boolean }) {
  return (
    <p className={`flex gap-2.5 border-t border-rule py-[7px] text-[14.5px] leading-[1.4] ${dim ? 'font-mono text-[13.5px] text-ink-soft' : ''}`}>
      <span className="label w-[70px] shrink-0 pt-0.5 text-[11px] text-ink-soft">{k}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </p>
  );
}

/** §5.7 "learned from my real pace": gaps between logged sets in the last sessions. */
async function paceFromHistory() {
  const recent = (await db.sessions.where('status').equals('done').reverse().sortBy('startedAt')).slice(0, 6) as unknown as SessionRow[];
  const gaps = { main: [] as number[], accessory: [] as number[] };
  for (const s of recent) {
    if (s.past) continue;
    const rows = await setsOf(s.id);
    for (let i = 1; i < rows.length; i++) {
      const item = s.items.find((it) => it.key === rows[i].itemKey);
      if (!item || rows[i].kind === 'warmup') continue;
      (item.role === 'accessory' ? gaps.accessory : gaps.main).push((rows[i].at - rows[i - 1].at) / 1000);
    }
  }
  return learnedPace(gaps);
}

