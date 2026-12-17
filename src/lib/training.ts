import { presetGym } from '../engine/gym';
import { LIBRARY } from '../engine/library';
import { AREA_JOINTS, type Area } from '../engine/pain';
import { programme, type FillContext } from '../engine/programme';
import type { DoneSession } from '../engine/queue';
import type { Layoff } from '../engine/strength';
import { REENTRY_WEEKS_BY_GAP_DAYS, REENTRY_WEEKS_BY_LAYOFF } from '../engine/tuning';
import type { Exercise, ExerciseHistory, Gym, Joint, LoggedSet, PastRecord, Pref, Role, Size, TrainingPhase } from '../engine/types';
import { addDays, dayKey, daysBetween } from './day';
import { db, getMeta, newId, setMeta } from './db';
import type { SessionRow, SetRow } from './session';

/**
 * What the training screens read and write. The rules themselves live in src/engine; this file
 * only turns stored rows into the shapes the rules take.
 */

// ---- Me (§4 step 1) ----

export interface Profile {
  id: 'me';
  height?: number;
  birthYear?: number;
  sex?: 'male' | 'female';
  /** kg at the quick start. Later weigh-ins live in weighIns. */
  weight?: number;
  activity?: 'low' | 'some' | 'active' | 'very';
}

export const getProfile = async (): Promise<Profile> => ((await db.profile.get('me')) as unknown as Profile | undefined) ?? { id: 'me' };
export const saveProfile = (p: Profile) => db.profile.put(p as never);

// ---- Training settings (§4 step 3) ----

export interface TrainingSettings {
  programmeId: string;
  layoff: Layoff;
  /** Preferred weekdays, 0 = Monday. */
  days: number[];
  /** Roughly when, "18:30". */
  time?: string;
  /** Usual session length. */
  size: Size;
  /** Re-entry: when it started and how many weeks. After that, Maintain (until Stage 3 has phases). */
  reentryStart: string;
  reentryWeeks: number;
  /** A lighter week runs from this Monday for 7 days. */
  lighterWeekFrom?: string;
  /** Lighter weeks are counted since this day. */
  lighterWeekCountFrom?: string;
  /** The day Rack was first used: "since my return" starts here. */
  returnDay: string;
}

export function defaultSettings(today = dayKey()): TrainingSettings {
  return { programmeId: 'upper-lower', layoff: 'longer', days: [0, 1, 3, 4], time: '18:30', size: 'full', reentryStart: today, reentryWeeks: 3, returnDay: today };
}

export const getSettings = () => getMeta<TrainingSettings | null>('training', null);
export const saveSettings = (s: TrainingSettings) => setMeta('training', s);

export function reentryWeeksFor(layoff: Layoff) {
  return REENTRY_WEEKS_BY_LAYOFF[layoff];
}

/** §5.4 after a gap of 28+ days: Re-entry of 1–3 weeks, depending on the gap. */
export function reentryWeeksForGap(days: number): number {
  let weeks = 0;
  for (const g of REENTRY_WEEKS_BY_GAP_DAYS) if (days >= g.from) weeks = g.weeks;
  return weeks;
}

/** Re-entry week n of N from its start; Maintain after it (§13: until Stage 3 brings phases). */
export function trainingPhase(s: TrainingSettings, today = dayKey()): TrainingPhase {
  const week = Math.floor(daysBetween(s.reentryStart, today) / 7) + 1;
  if (week >= 1 && week <= s.reentryWeeks) return { type: 'reentry', week, weeks: s.reentryWeeks };
  return { type: 'maintain' };
}

export const phaseLabel = (p: TrainingPhase) => (p.type === 'reentry' ? `Re-entry · week ${p.week} of ${p.weeks}` : 'Maintain');

export const inLighterWeek = (s: TrainingSettings, today = dayKey()) =>
  !!s.lighterWeekFrom && today >= s.lighterWeekFrom && today < addDays(s.lighterWeekFrom, 7);

// ---- Gyms (§4 step 2) ----

export async function gyms(): Promise<Gym[]> {
  return (await db.equipmentProfiles.toArray()) as unknown as Gym[];
}

export async function activeGym(): Promise<Gym> {
  const id = await getMeta<string | null>('gymId', null);
  const g = id ? ((await db.equipmentProfiles.get(id)) as unknown as Gym | undefined) : undefined;
  return g ?? ((await db.equipmentProfiles.toCollection().first()) as unknown as Gym | undefined) ?? presetGym();
}

export async function saveGym(g: Gym, makeActive = false) {
  await db.equipmentProfiles.put(g as never);
  if (makeActive) await setMeta('gymId', g.id);
}

// ---- Exercises ----

export async function allExercises(): Promise<Exercise[]> {
  const mine = (await db.exercises.toArray()) as unknown as Exercise[];
  return [...LIBRARY, ...mine];
}

export async function exerciseById(id: string): Promise<Exercise | undefined> {
  return LIBRARY.find((e) => e.id === id) ?? ((await db.exercises.get(id)) as unknown as Exercise | undefined);
}

export async function prefs(): Promise<Record<string, Pref>> {
  const rows = await db.exercisePrefs.toArray();
  return Object.fromEntries(rows.map((r) => [r.exerciseId, r.pref as Pref]));
}

export const setPref = (exerciseId: string, pref: Pref) => db.exercisePrefs.put({ exerciseId, pref });

export async function setupNote(exerciseId: string): Promise<string> {
  return ((await db.exerciseNotes.get(exerciseId))?.text as string | undefined) ?? '';
}
export const saveSetupNote = (exerciseId: string, text: string) =>
  text.trim() ? db.exerciseNotes.put({ exerciseId, text: text.trim() }) : db.exerciseNotes.delete(exerciseId);

export async function addCustomExercise(e: Omit<Exercise, 'id' | 'swapGroup' | 'custom'>): Promise<Exercise> {
  const x: Exercise = { ...e, id: `my-${newId()}`, swapGroup: e.pattern, custom: true };
  await db.exercises.put(x as never);
  return x;
}

// ---- Injuries and pain (§4 step 4, §5.6) ----

export interface Injury {
  id: string;
  area: Area;
  trigger: string;
  /** Hurts now (avoided) or an old injury (respected). */
  now: boolean;
  since: string;
  /** Cleared: no longer taken into account. */
  cleared?: string;
}

export interface PainStop {
  exerciseId: string;
  area: Area;
  day: string;
}

export async function injuries(): Promise<Injury[]> {
  return ((await db.injuries.toArray()) as unknown as Injury[]).filter((i) => !i.cleared);
}

export const painStops = () => getMeta<PainStop[]>('painStops', []);
export async function clearPainStop(exerciseId: string) {
  await setMeta('painStops', (await painStops()).filter((p) => p.exerciseId !== exerciseId));
}

/** Everything slot filling needs to know (§5.2). */
export async function fillContext(gym?: Gym): Promise<FillContext> {
  const [g, exercises, p, inj, stops, chosen] = await Promise.all([gym ?? activeGym(), allExercises(), prefs(), injuries(), painStops(), getMeta<Record<string, string>>('slotChoices', {})]);
  const joints = (areas: Area[]) => [...new Set(areas.flatMap((a) => AREA_JOINTS[a]))] as Joint[];
  return {
    gym: g,
    exercises,
    prefs: p,
    sore: joints([...inj.filter((i) => i.now).map((i) => i.area), ...stops.map((s) => s.area)]),
    careful: joints(inj.filter((i) => !i.now).map((i) => i.area)),
    stopped: stops.map((s) => s.exerciseId),
    chosen,
  };
}

export async function chooseForGood(slotKey: string, exerciseId: string) {
  const c = await getMeta<Record<string, string>>('slotChoices', {});
  await setMeta('slotChoices', { ...c, [slotKey]: exerciseId });
}

// ---- History ----

export async function doneSessions(): Promise<SessionRow[]> {
  return ((await db.sessions.where('status').equals('done').toArray()) as unknown as SessionRow[]).sort((a, b) => a.startedAt - b.startedAt);
}

export async function asDone(sessions?: SessionRow[]): Promise<DoneSession[]> {
  const list = sessions ?? (await doneSessions());
  const ex = new Map((await allExercises()).map((e) => [e.id, e]));
  return list.map((s) => ({
    day: s.day,
    templateId: s.templateId,
    muscles: [...new Set(s.items.filter((i) => !i.skipped).flatMap((i) => ex.get(i.exerciseId)?.muscles ?? []))],
  }));
}

/** Rows → what the rules look at: one entry per exercise and role per finished session. */
export function toHistory(sessions: SessionRow[], sets: SetRow[]): ExerciseHistory[] {
  const bySession = new Map<string, SetRow[]>();
  for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  const out: ExerciseHistory[] = [];
  for (const s of sessions) {
    if (s.status !== 'done') continue;
    const rows = (bySession.get(s.id) ?? []).sort((a, b) => a.at - b.at);
    for (const item of s.items) {
      const mine = rows.filter((r) => r.itemKey === item.key);
      if (!mine.length) continue;
      out.push({
        day: s.day,
        sessionId: s.id,
        exerciseId: item.exerciseId,
        role: item.role,
        reps: item.reps,
        base: item.base,
        lighterOff: item.lighterOff,
        sets: mine.map((r): LoggedSet => ({ kind: r.kind, weight: r.weight, band: r.band, reps: r.reps, reserve: r.reserve })),
        pain: item.pain,
        reentry: s.phase.startsWith('Re-entry'),
        light: s.lightOnly,
        lighterWeek: s.lighterWeek,
      });
    }
  }
  return out;
}

export async function historyFor(exerciseId: string): Promise<ExerciseHistory[]> {
  const sets = (await db.sets.where('exerciseId').equals(exerciseId).toArray()) as unknown as SetRow[];
  const ids = [...new Set(sets.map((s) => s.sessionId))];
  const sessions = ((await db.sessions.bulkGet(ids)) as unknown as (SessionRow | undefined)[]).filter((s): s is SessionRow => !!s);
  return toHistory(sessions, sets).filter((h) => h.exerciseId === exerciseId);
}

/** Pain of 3 or more in this movement since the exercise was last done (§5.6: no progress next time). */
export async function painSinceLast(e: Exercise, history: ExerciseHistory[], role: Role): Promise<boolean> {
  const last = [...history].filter((h) => h.role === role).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  if (last?.pain) return true;
  const since = last?.day ?? '0000';
  const logs = (await db.painLogs.where('day').aboveOrEqual(since).toArray()) as unknown as { exerciseId?: string; level: number; pattern?: string }[];
  return logs.some((l) => l.level >= 3 && (l.exerciseId === e.id || l.pattern === e.pattern));
}

export async function pastRecords(exerciseId?: string): Promise<(PastRecord & { id: string })[]> {
  const rows = (exerciseId ? await db.pastRecords.where('exerciseId').equals(exerciseId).toArray() : await db.pastRecords.toArray()) as unknown as (PastRecord & { id: string })[];
  return rows;
}

export const programmeFor = (s: TrainingSettings) => programme(s.programmeId);
