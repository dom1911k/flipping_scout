import { libraryExercise } from '../engine/library';
import { adjustAfterSet, afterCalibration, calibrationNext, oneSetFewer, prescribe, type Mode, type Prescription } from '../engine/prescribe';
import { fill, sized, template, type FilledBlock } from '../engine/programme';
import type { Readiness } from '../engine/queue';
import { REST_S } from '../engine/tuning';
import type { Exercise, Gym, LoadType, LoggedSet, PlannedSet, Role, SessionTemplate, SetKind, Size, Slot } from '../engine/types';
import { dayKey } from './day';
import { db, newId } from './db';
import {
  activeGym,
  exerciseById,
  fillContext,
  getSettings,
  historyFor,
  inLighterWeek,
  painSinceLast,
  pastRecords,
  phaseLabel,
  trainingPhase,
  type TrainingSettings,
} from './training';

/**
 * A workout as it's stored: the plan (a copy of everything worked out at the start, so later
 * changes to the rules never rewrite history) and the sets, each saved the moment it's tapped.
 */

export interface PlanItem {
  key: string;
  exerciseId: string;
  name: string;
  load: LoadType;
  perSide?: boolean;
  seconds?: boolean;
  role: Role;
  slot?: Slot;
  /** Items with the same block number alternate as a superset. */
  block: number;
  /** Which sizes keep this item (§5.1). */
  sizes: Size[];
  mode: Mode;
  reps: [number, number];
  base: [number, number];
  reserve: [number, number];
  lighterOff?: number;
  workSets: number;
  sets: PlannedSet[];
  reason: string;
  last?: LoggedSet[];
  skipped?: boolean;
  /** Ended early (pain, swap): the sets not done yet are dropped. */
  ended?: boolean;
  /** Pain of 3+ logged on it today. */
  pain?: boolean;
  note?: string;
  /** First time this exercise comes up: ask how I feel about it (§4). */
  askPref?: boolean;
  /** Bench and squat: the safety line on the first warm-up set (§5.6). */
  safety?: boolean;
}

export interface SessionRow {
  id: string;
  day: string;
  startedAt: number;
  endedAt?: number;
  /** When a set was last logged: for "left open for 3 hours". */
  touchedAt: number;
  status: 'active' | 'done' | 'discarded';
  templateId?: string;
  name: string;
  size: Size;
  phase: string;
  gymId: string;
  readiness?: Readiness;
  items: PlanItem[];
  lighterWeek?: boolean;
  /** A band or bodyweight session on a break: doesn't count as real weights. */
  lightOnly?: boolean;
  /** Logged afterwards (§5.7). */
  past?: boolean;
  free?: boolean;
  fewerSets?: boolean;
}

export interface SetRow {
  id: string;
  sessionId: string;
  day: string;
  at: number;
  itemKey: string;
  exerciseId: string;
  role: Role;
  idx: number;
  kind: SetKind;
  weight?: number;
  band?: string;
  reps: number;
  reserve?: number;
  /** What was planned, for the history ("planned 55 × 5"). */
  planned: { weight?: number; band?: string; reps: number };
  /** The item before this set changed it (calibration, finding a weight), for Undo. */
  before?: PlanItem;
}

// ---- Planning ----

const SAFETY = new Set(['bench', 'squat', 'paused-bench', 'close-grip-bench', 'paused-squat', 'front-squat']);

/** Does the barbell or rack exercise need the safety bars? (§5.6) */
const needsSafety = (e: Exercise) => SAFETY.has(e.id);

async function itemFor(e: Exercise, role: Role, block: number, sizes: Size[], gym: Gym, s: TrainingSettings, today: string, slot?: Slot): Promise<PlanItem> {
  const history = await historyFor(e.id);
  const records = await pastRecords(e.id);
  const p: Prescription = prescribe({
    gym,
    exercise: e,
    role,
    phase: trainingPhase(s, today),
    today,
    history,
    records,
    layoff: s.layoff,
    painSinceLast: await painSinceLast(e, history, role),
    lighterWeek: inLighterWeek(s, today),
  });
  const seen = history.length > 0 || (await db.exercisePrefs.get(e.id)) !== undefined;
  return {
    key: `${block}:${e.id}:${role}:${newId().slice(0, 6)}`,
    exerciseId: e.id,
    name: e.name,
    load: e.load,
    perSide: e.perSide,
    seconds: e.seconds,
    role,
    slot,
    block,
    sizes,
    mode: p.mode,
    reps: p.reps,
    base: p.base,
    reserve: p.reserve,
    lighterOff: p.lighterOff,
    workSets: p.workSets,
    sets: p.sets,
    reason: p.reason,
    last: p.last,
    askPref: !seen,
    safety: needsSafety(e),
  };
}

/** The plan for a session from the programme, every size included, ready to save. */
export async function planSession(t: SessionTemplate, size: Size, readiness?: Readiness, fewerSets = false): Promise<SessionRow> {
  const s = (await getSettings())!;
  const today = dayKey();
  const gym = await activeGym();
  const ctx = await fillContext(gym);
  const blocks: FilledBlock[] = fill(t, ctx);
  const short = new Set(sized(blocks, 'short'));
  const min = new Set(sized(blocks, 'minimum'));
  const items: PlanItem[] = [];
  for (const [b, block] of blocks.entries()) {
    const sizes: Size[] = ['full', ...(short.has(block) ? (['short'] as Size[]) : []), ...(min.has(block) ? (['minimum'] as Size[]) : [])];
    for (const f of block) {
      let item = await itemFor(f.exercise, f.slot.role, b, sizes, gym, s, today, f.slot);
      if (fewerSets) item = { ...item, ...pick(oneSetFewer(asPrescription(item))) };
      items.push(item);
    }
  }
  const now = Date.now();
  return {
    id: newId(),
    day: today,
    startedAt: now,
    touchedAt: now,
    status: 'active',
    templateId: t.id,
    name: t.name,
    size,
    phase: phaseLabel(trainingPhase(s, today)),
    gymId: gym.id,
    readiness,
    items,
    lighterWeek: inLighterWeek(s, today) || undefined,
    lightOnly: !gym.barbell && gym.dumbbells.kind === 'none' ? true : undefined,
    fewerSets: fewerSets || undefined,
  };
}

/** A free session (§5.1): exercises I pick myself, added one by one. */
export async function planFree(): Promise<SessionRow> {
  const s = (await getSettings())!;
  const gym = await activeGym();
  const today = dayKey();
  const now = Date.now();
  return { id: newId(), day: today, startedAt: now, touchedAt: now, status: 'active', name: 'Free session', size: 'full', phase: phaseLabel(trainingPhase(s, today)), gymId: gym.id, items: [], free: true };
}

const asPrescription = (i: PlanItem): Prescription => ({
  exerciseId: i.exerciseId,
  role: i.role,
  mode: i.mode,
  sets: i.sets,
  reps: i.reps,
  base: i.base,
  reserve: i.reserve,
  lighterOff: i.lighterOff,
  workSets: i.workSets,
  reason: i.reason,
  last: i.last,
});
const pick = (p: Prescription) => ({ sets: p.sets, workSets: p.workSets });

export async function startSession(row: SessionRow) {
  await db.sessions.put(row as never);
  return row.id;
}

export async function activeSession(): Promise<SessionRow | undefined> {
  return (await db.sessions.where('status').equals('active').first()) as unknown as SessionRow | undefined;
}

// ---- Order and position ----

/** The items this size keeps, plus anything already started. */
export const visibleItems = (s: SessionRow, sets: SetRow[]) => s.items.filter((i) => i.sizes.includes(s.size) || sets.some((x) => x.itemKey === i.key));

export interface Slotted {
  item: PlanItem;
  idx: number;
  set: PlannedSet;
}

/**
 * The order the sets come in. Single exercises: set by set. A superset: each exercise's warm-ups
 * first, then the work sets alternate, A1 B1 A2 B2 … (§5.7).
 */
export function order(s: SessionRow, sets: SetRow[]): Slotted[] {
  const items = visibleItems(s, sets).filter((i) => !i.skipped);
  const out: Slotted[] = [];
  const blocks = [...new Set(items.map((i) => i.block))];
  for (const b of blocks) {
    const inBlock = items.filter((i) => i.block === b);
    for (const it of inBlock) it.sets.forEach((set, idx) => set.kind === 'warmup' && out.push({ item: it, idx, set }));
    const work = inBlock.map((it) => it.sets.map((set, idx) => ({ item: it, idx, set })).filter((x) => x.set.kind !== 'warmup'));
    const n = Math.max(0, ...work.map((w) => w.length));
    for (let k = 0; k < n; k++) for (const w of work) if (w[k]) out.push(w[k]);
  }
  return out;
}

export const isDone = (sets: SetRow[], x: { item: PlanItem; idx: number }) => sets.some((s) => s.itemKey === x.item.key && s.idx === x.idx);

/** The next set to do: the first in order not done, skipping exercises that were ended. */
export function current(s: SessionRow, sets: SetRow[]): Slotted | undefined {
  return order(s, sets).find((x) => !x.item.ended && !isDone(sets, x));
}

/** Rest after a set: none between the two halves of a superset, the pair's rest after the second (§5.7). */
export function restAfter(s: SessionRow, sets: SetRow[], done: Slotted): number {
  const seq = order(s, sets);
  const at = seq.findIndex((x) => x.item.key === done.item.key && x.idx === done.idx);
  const next = seq.slice(at + 1).find((x) => !x.item.ended && !isDone(sets, x));
  if (done.set.kind === 'warmup') return 0;
  if (done.set.kind === 'calibration') return REST_S.main;
  const pair = s.items.filter((i) => i.block === done.item.block && !i.skipped && !i.ended && i.sizes.includes(s.size));
  if (pair.length < 2) return done.set.rest;
  // First half of the pair: straight on to the second. Second half: the pair's rest.
  const first = pair[0].key === done.item.key;
  return first && next && next.item.key !== done.item.key && next.item.block === done.item.block ? 0 : REST_S.afterPair;
}

// ---- Logging ----

export async function saveSession(s: SessionRow) {
  await db.sessions.put(s as never);
}

export async function setsOf(sessionId: string): Promise<SetRow[]> {
  return ((await db.sets.where('sessionId').equals(sessionId).toArray()) as unknown as SetRow[]).sort((a, b) => a.at - b.at);
}

/**
 * Saves a set the moment it's tapped, then lets the rules react within the session:
 * calibration picks the next weight or the work sets, a first-time exercise adjusts, Re-entry
 * eases off after a very hard set.
 */
export async function logSet(s: SessionRow, x: Slotted, done: { weight?: number; band?: string; reps: number; reserve?: number }): Promise<{ row: SetRow; session: SessionRow; note?: string }> {
  const prior = await setsOf(s.id);
  // Strictly after the set before, so the order survives two taps in the same millisecond.
  const now = Math.max(Date.now(), (prior[prior.length - 1]?.at ?? 0) + 1);
  const row: SetRow = {
    id: newId(),
    sessionId: s.id,
    day: s.day,
    at: now,
    itemKey: x.item.key,
    exerciseId: x.item.exerciseId,
    role: x.item.role,
    idx: x.idx,
    kind: x.set.kind,
    weight: done.weight,
    band: done.band,
    reps: done.reps,
    reserve: done.reserve,
    planned: { weight: x.set.weight, band: x.set.band, reps: x.set.reps },
  };
  const { session, note } = await react(s, x, row, [...prior, row]);
  if (session !== s) row.before = x.item;
  await db.transaction('rw', db.sets, db.sessions, async () => {
    await db.sets.put(row as never);
    await db.sessions.put({ ...session, touchedAt: now } as never);
  });
  return { row, session: { ...session, touchedAt: now }, note };
}

/** The answer to "How many more could you have done?", given during the rest. */
export async function answerReserve(s: SessionRow, row: SetRow, reserve: number): Promise<{ session: SessionRow; note?: string }> {
  const updated = { ...row, reserve };
  const item = s.items.find((i) => i.key === row.itemKey);
  const all = (await setsOf(s.id)).map((r) => (r.id === row.id ? updated : r));
  let session = s;
  let note: string | undefined;
  if (item) {
    const before = row.before ?? item;
    const restored = { ...s, items: s.items.map((i) => (i.key === item.key ? before : i)) };
    const x = { item: before, idx: row.idx, set: before.sets[row.idx] };
    const r = await react(restored, x, updated, all);
    session = r.session;
    note = r.note;
    if (session !== restored) updated.before = before;
    else if (row.before) session = restored;
  }
  await db.transaction('rw', db.sets, db.sessions, async () => {
    await db.sets.put(updated as never);
    await db.sessions.put(session as never);
  });
  return { session, note };
}

async function react(s: SessionRow, x: Slotted, row: SetRow, all: SetRow[]): Promise<{ session: SessionRow; note?: string }> {
  const e = await exerciseById(x.item.exerciseId);
  if (!e) return { session: s };
  const gym = await activeGym();
  const settings = (await getSettings())!;
  const phase = trainingPhase(settings, s.day);
  const mine: LoggedSet[] = all.filter((r) => r.itemKey === x.item.key).map((r) => ({ kind: r.kind, weight: r.weight, band: r.band, reps: r.reps, reserve: r.reserve }));
  const setItem = (item: PlanItem) => ({ ...s, items: s.items.map((i) => (i.key === item.key ? item : i)) });

  if (x.item.mode === 'calibrate' && row.kind === 'calibration') {
    const step = calibrationNext(gym, e, mine);
    const kept = x.item.sets.slice(0, x.idx + 1);
    if ('needAnswer' in step) return { session: setItem({ ...x.item, sets: kept }) };
    if ('next' in step) {
      const next: PlannedSet = { kind: 'calibration', weight: step.next, reps: 8, ask: true, rest: REST_S.main };
      return { session: setItem({ ...x.item, sets: [...kept, next] }), note: `Next: ${step.next} kg × 8` };
    }
    const a = afterCalibration(gym, e, asPrescription(x.item), mine);
    return { session: setItem({ ...x.item, sets: [...kept, ...a.sets], reason: a.reason }), note: a.reason };
  }
  if (row.reserve === undefined) return { session: s };
  const adj = adjustAfterSet(gym, e, asPrescription(x.item), phase, { kind: row.kind, weight: row.weight, band: row.band, reps: row.reps, reserve: row.reserve });
  if (!adj) return { session: s };
  const sets = x.item.sets.map((p, i) => {
    if (i <= x.idx || p.kind === 'warmup' || all.some((r) => r.itemKey === x.item.key && r.idx === i)) return p;
    return { ...p, weight: adj.weight ?? p.weight, band: adj.band ?? p.band, sleeve: undefined };
  });
  return { session: setItem({ ...x.item, sets }), note: adj.reason };
}

/** Undo the last set: it's deleted, and whatever it changed in the plan goes back. */
export async function undoLast(s: SessionRow): Promise<SessionRow | undefined> {
  const sets = await setsOf(s.id);
  const last = sets[sets.length - 1];
  if (!last) return undefined;
  const session = last.before ? { ...s, items: s.items.map((i) => (i.key === last.itemKey ? last.before! : i)) } : s;
  await db.transaction('rw', db.sets, db.sessions, async () => {
    await db.sets.delete(last.id);
    await db.sessions.put(session as never);
  });
  return session;
}

export async function updateItem(s: SessionRow, key: string, change: Partial<PlanItem>): Promise<SessionRow> {
  const session = { ...s, items: s.items.map((i) => (i.key === key ? { ...i, ...change } : i)) };
  await saveSession(session);
  return session;
}

/** + Set: one more like the last work set. */
export async function addSet(s: SessionRow, key: string): Promise<SessionRow> {
  const item = s.items.find((i) => i.key === key)!;
  const lastWork = [...item.sets].reverse().find((x) => x.kind !== 'warmup');
  if (!lastWork) return s;
  const sets = item.sets.map((x) => (x === lastWork ? { ...x, ask: false } : x));
  return updateItem(s, key, { sets: [...sets, { ...lastWork, kind: lastWork.kind === 'heavy' || lastWork.kind === 'calibration' ? 'work' : lastWork.kind, ask: true }] });
}

/** Do this exercise next: it moves to the front of what's left. */
export async function doNext(s: SessionRow, key: string): Promise<SessionRow> {
  const item = s.items.find((i) => i.key === key)!;
  const minBlock = Math.min(...s.items.map((i) => i.block));
  const session = { ...s, items: s.items.map((i) => (i.block === item.block ? { ...i, block: minBlock - 1 } : i)) };
  // Keep finished blocks first so the order of what's done doesn't jump around.
  const sets = await setsOf(s.id);
  const started = new Set(sets.map((x) => x.itemKey));
  session.items = [...session.items].sort((a, b) => {
    const sa = started.has(a.key) ? 0 : 1;
    const sb = started.has(b.key) ? 0 : 1;
    return sa - sb || a.block - b.block;
  });
  await saveSession(session);
  return session;
}

/**
 * Swap for today (§5.2): the new exercise takes the old one's place, worked out from its own
 * history. Sets already done stay with the old one.
 */
export async function swapItem(s: SessionRow, key: string, exerciseId: string): Promise<SessionRow> {
  const old = s.items.find((i) => i.key === key)!;
  const e = (await exerciseById(exerciseId))!;
  const settings = (await getSettings())!;
  const gym = await activeGym();
  const fresh = await itemFor(e, old.role, old.block, old.sizes, gym, settings, s.day, old.slot);
  const started = (await setsOf(s.id)).some((x) => x.itemKey === key);
  const items = s.items.flatMap((i) => (i.key !== key ? [i] : started ? [{ ...i, ended: true }, fresh] : [fresh]));
  const session = { ...s, items };
  await saveSession(session);
  return session;
}

/** Add an exercise to a free session (or any session). */
export async function addExercise(s: SessionRow, exerciseId: string, role: Role = 'accessory'): Promise<SessionRow> {
  const e = (await exerciseById(exerciseId))!;
  const settings = (await getSettings())!;
  const gym = await activeGym();
  const block = Math.max(0, ...s.items.map((i) => i.block + 1));
  const item = await itemFor(e, role, block, ['full', 'short', 'minimum'], gym, settings, s.day);
  const session = { ...s, items: [...s.items, item] };
  await saveSession(session);
  return session;
}

export async function finishSession(s: SessionRow): Promise<SessionRow> {
  const sets = await setsOf(s.id);
  if (!sets.length) {
    await db.sessions.delete(s.id);
    return { ...s, status: 'discarded' };
  }
  const session: SessionRow = { ...s, status: 'done', endedAt: Math.max(s.touchedAt, ...sets.map((x) => x.at)) };
  await saveSession(session);
  return session;
}

export async function discardSession(s: SessionRow) {
  await db.transaction('rw', db.sets, db.sessions, async () => {
    await db.sets.where('sessionId').equals(s.id).delete();
    await db.sessions.delete(s.id);
  });
}

/** The template a session came from, if any. */
export const templateOf = (s: SessionRow) => (s.templateId ? template(s.templateId) : undefined);

/** "52.5 kg with bar", "14 kg in each hand", "green band", "bodyweight" (§5.7). */
export function weightWords(i: Pick<PlanItem, 'load'>, weight?: number, bandName?: string): { value: string; unit: string } {
  if (i.load === 'barbell') return { value: String(weight ?? ''), unit: 'kg with bar' };
  if (i.load === 'dumbbell') return { value: String(weight ?? ''), unit: 'kg in each hand' };
  if (i.load === 'band' || i.load === 'assisted') return { value: bandName ?? 'band', unit: i.load === 'assisted' ? 'band for help' : 'band' };
  return { value: '', unit: 'bodyweight' };
}

/** Exercise lookups for the plan items of a session. */
export const exerciseOf = (i: PlanItem) => libraryExercise(i.exerciseId);

/** What the rules plan for an exercise next time, from everything logged so far (for the end screen). */
export async function nextPrescription(exerciseId: string, role: Role, day = dayKey()): Promise<Prescription | undefined> {
  const e = await exerciseById(exerciseId);
  if (!e) return undefined;
  const s = (await getSettings())!;
  const gym = await activeGym();
  const history = await historyFor(e.id);
  return prescribe({
    gym,
    exercise: e,
    role,
    phase: trainingPhase(s, day),
    today: day,
    history,
    records: await pastRecords(e.id),
    layoff: s.layoff,
    painSinceLast: await painSinceLast(e, history, role),
    lighterWeek: inLighterWeek(s, day),
  });
}

/** History of an exercise without one session: "before today" for records. */
export async function historyWithout(exerciseId: string, sessionId: string) {
  return (await historyFor(exerciseId)).filter((h) => h.sessionId !== sessionId);
}

/** "40 × 8 · 40 × 8 · 37.5 × 9", or "green × 12", or "8 · 8 · 7" for bodyweight. */
export function setsLine(i: Pick<PlanItem, 'load' | 'seconds'>, rows: Pick<SetRow, 'weight' | 'band' | 'reps' | 'kind'>[], bandName: (id?: string) => string | undefined = (x) => x) {
  return rows
    .filter((r) => r.kind !== 'warmup')
    .map((r) => {
      const reps = `${r.reps}${i.seconds ? ' s' : ''}`;
      if ((i.load === 'barbell' || i.load === 'dumbbell') && r.weight !== undefined) return `${String(r.weight).replace(/\.0$/, '')} × ${reps}`;
      if (r.band) return `${(bandName(r.band) ?? 'band').toLowerCase()} × ${reps}`;
      return reps;
    })
    .join(' · ');
}
