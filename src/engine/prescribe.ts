import { daysBetween } from '../lib/day';
import { bandsByLevel } from './gym';
import {
  changeOptions,
  changeTo,
  kg,
  lexLess,
  loadsFor,
  pickWorkedOut,
  roundDown,
  sleeveAfter,
  stepDown,
  stepSize,
  stepUp,
  type Sleeve,
} from './plates';
import { bestRecord, currentLevel, estimatedMax, firstGuess, weightFor, type Layoff } from './strength';
import {
  ACCESSORY_SETS_MAINTAIN,
  BIG_JUMP,
  CALIBRATION_JUMP,
  CALIBRATION_MAX_SETS,
  CALIBRATION_REPS,
  CALIBRATION_START_SHARE,
  CALIBRATION_STOP_RESERVE,
  FAIL_TWICE_OFF,
  FIND_TOO_HEAVY_BY,
  GAP,
  LIGHT_SLOT_MAINTAIN,
  LIGHTER_EXTRA_OFF,
  LIGHTER_WEEK_OFF,
  NEW_RANGE_CAP,
  NEW_RANGE_CAP_DAYS,
  PRESCRIPTIONS,
  REENTRY_MIN_RESERVE,
  REST_S,
  SECONDS_STEP,
  STEP_TOO_BIG,
  TWO_STEPS_MIN_RESERVE,
  WARMUP_DUMBBELL_SHARE,
  WARMUP_LIGHT_SHARES,
  WARMUP_REPS,
  WARMUP_SHARES,
  WIDEN_REPS,
} from './tuning';
import type { Exercise, ExerciseHistory, Gym, LoggedSet, PastRecord, PlannedSet, Role, TrainingPhase } from './types';

/**
 * §5.3, §5.4, §5.6: what to do with one exercise today. Every answer carries one sentence that
 * says why, in plain words.
 */

export type Mode = 'normal' | 'calibrate' | 'find';

export interface Prescription {
  exerciseId: string;
  role: Role;
  mode: Mode;
  sets: PlannedSet[];
  /** The rep range asked for today (maybe widened by rule 5). */
  reps: [number, number];
  /** The phase's range for this role. */
  base: [number, number];
  /** Target "how many more could you have done?" */
  reserve: [number, number];
  /** How much lighter the lighter sets are (rule 9). */
  lighterOff?: number;
  /** Work sets planned, for calibration (they're added once the weight is found). */
  workSets: number;
  /** One sentence: why today's weight is what it is. */
  reason: string;
  /** Last time's sets, shown small under each set. */
  last?: LoggedSet[];
}

export interface PrescribeInput {
  gym: Gym;
  exercise: Exercise;
  role: Role;
  phase: TrainingPhase;
  today: string;
  /** Every earlier session with this exercise, any role. */
  history: ExerciseHistory[];
  records: PastRecord[];
  layoff: Layoff;
  /** Pain of 3 or more in this movement since it was last done: no progress (§5.6). */
  painSinceLast?: boolean;
  lighterWeek?: boolean;
}

const weighted = (e: Exercise) => e.load === 'barbell' || e.load === 'dumbbell';
const isWork = (s: LoggedSet) => s.kind === 'work' || s.kind === 'heavy' || s.kind === 'lighter' || s.kind === 'calibration';
const fmt = (n: number) => String(kg(n));

// ---- What the phase asks for ----

interface Row {
  sets: number;
  reps: [number, number];
  reserve: [number, number];
  /** Maintain's heavy set + lighter sets. */
  lighter?: { sets: number; reps: [number, number]; off: number };
}

/** §5.4 table, for a role. Timed, bodyweight and assisted exercises keep their own rep range. */
export function phaseRow(phase: TrainingPhase, role: Role, e: Exercise): Row {
  const own = !weighted(e) && e.load !== 'band';
  if (phase.type === 'reentry') {
    const r = PRESCRIPTIONS.reentry[Math.min(phase.week, PRESCRIPTIONS.reentry.length) - 1];
    const part = role === 'accessory' ? r.accessory : r.main;
    return { sets: part.sets, reps: own ? [...e.reps] : [...part.reps], reserve: [...r.reserve] };
  }
  const m = PRESCRIPTIONS.maintain;
  if (role === 'heavy' && weighted(e)) {
    return { sets: 1, reps: [...m.heavy.reps], reserve: [...m.reserve], lighter: { sets: m.lighter.sets, reps: [...m.lighter.reps], off: m.lighter.off } };
  }
  if (role === 'accessory') return { sets: ACCESSORY_SETS_MAINTAIN, reps: own ? [...e.reps] : [...m.accessory.reps], reserve: [...m.reserve] };
  return { sets: LIGHT_SLOT_MAINTAIN.sets, reps: own ? [...e.reps] : [...LIGHT_SLOT_MAINTAIN.reps], reserve: [...m.reserve] };
}

const restFor = (role: Role, kind: PlannedSet['kind']) =>
  kind === 'warmup' ? 0 : kind === 'heavy' ? REST_S.heavy : role === 'accessory' ? REST_S.accessory : REST_S.main;

const same = (a?: [number, number], b?: [number, number]) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

// ---- Warm-ups (§5.6) ----

/**
 * Empty bar, then about 40, 60 and 80 % (60 % only for a light lift), rounded to weights I can
 * load. Among the weights near each share, the run that moves the fewest plates in total, up to
 * and including the work weight (rule 12). Warm-ups that would equal the bar or the work weight
 * are left out.
 */
export function warmups(gym: Gym, e: Exercise, role: Role, work: number): PlannedSet[] {
  return warmupPlan(gym, e, role, work).sets;
}

/**
 * The warm-ups and the plates the work set ends up with. With `lighterOff`, the plates moved
 * down to the lighter sets count too, so the heavy set's plates suit both sides.
 */
function warmupPlan(gym: Gym, e: Exercise, role: Role, work: number, lighterOff?: number): { sets: PlannedSet[]; work?: Sleeve } {
  if (role === 'accessory' || !weighted(e)) return { sets: [] };
  if (e.load === 'dumbbell') {
    if (role !== 'heavy') return { sets: [] };
    const w = pickWorkedOut(gym, 'dumbbell', work * WARMUP_DUMBBELL_SHARE, { max: work - 0.01 });
    return { sets: w < work ? [{ kind: 'warmup', weight: w, reps: WARMUP_REPS[1], ask: false, rest: 0 }] : [] };
  }
  const loads = loadsFor(gym, 'barbell');
  if (work <= gym.bar) return { sets: [], work: [] };
  const shares = role === 'heavy' ? WARMUP_SHARES : WARMUP_LIGHT_SHARES;
  const reps = role === 'heavy' ? WARMUP_REPS.slice(1) : [WARMUP_REPS[1]];
  const options = shares.map((s) => loads.filter((l) => l > gym.bar && l < work && Math.abs(l - s * work) <= 2.5 + 0.001));
  // Every run of increasing weights (one per share, or the share left out) and every way of
  // arranging the plates along it, up to the work set. Best: as many warm-ups as fit, then the
  // fewest plates moved in total, then the closest to the shares, then heavier plates inside.
  type Step = { share: number; w: number; sleeve: Sleeve };
  let best: { run: Step[]; work: Sleeve; key: number[] } | null = null;
  const walk = (i: number, run: Step[], sleeve: Sleeve, moves: number) => {
    if (i === options.length) {
      const off = run.reduce((a, r) => a + Math.abs(r.w - shares[r.share] * work), 0);
      for (const c of changeOptions(gym, sleeve, work)) {
        const after = lighterOff === undefined ? 0 : lighterMoves(gym, c.sleeve, work, lighterOff);
        const key = [-run.length, moves + c.moves + after, off, ...c.sleeve.map((p) => -p)];
        if (!best || lexLess(key, best.key)) best = { run: [...run], work: c.sleeve, key };
      }
      return;
    }
    const prev = run[run.length - 1]?.w ?? gym.bar;
    let any = false;
    for (const w of options[i]) {
      if (w <= prev) continue;
      any = true;
      for (const c of changeOptions(gym, sleeve, w)) walk(i + 1, [...run, { share: i, w, sleeve: c.sleeve }], c.sleeve, moves + c.moves);
    }
    if (!any) walk(i + 1, run, sleeve, moves);
  };
  walk(0, [], [], 0);
  const found = best as { run: Step[]; work: Sleeve } | null;
  const sets: PlannedSet[] = [{ kind: 'warmup', weight: gym.bar, reps: WARMUP_REPS[0], ask: false, rest: 0, sleeve: [] }];
  // 40 % × 5, 60 % × 3, 80 % × 2: the reps go with the share.
  for (const r of found?.run ?? []) sets.push({ kind: 'warmup', weight: r.w, reps: reps[r.share], ask: false, rest: 0, sleeve: r.sleeve });
  return { sets, work: found?.work };
}

/** The lighter sets' weight after a heavy set with these plates (rule 9 with rule 12). */
function lighterWeight(gym: Gym, load: 'barbell' | 'dumbbell', heavy: number, off: number, from?: Sleeve): number {
  return pickWorkedOut(gym, load, heavy * (1 - off), { from, max: heavy - 0.01 });
}
const lighterMoves = (gym: Gym, from: Sleeve, heavy: number, off: number) =>
  changeTo(gym, from, lighterWeight(gym, 'barbell', heavy, off, from))?.moves ?? 0;

// ---- Calibration (§5.3) ----

/** The first calibration weight: from an old record if there is one, otherwise the empty bar or lightest dumbbell. */
export function calibrationStart(gym: Gym, e: Exercise, records: PastRecord[], layoff: Layoff): number {
  const loads = loadsFor(gym, e.load === 'barbell' ? 'barbell' : 'dumbbell');
  const best = bestRecord(records);
  if (best === undefined) return e.load === 'dumbbell' && e.start !== undefined ? roundDown(loads, e.start) : loads[0];
  return roundDown(loads, firstGuess(best, layoff) * CALIBRATION_START_SHARE);
}

export type CalibrationStep = { next: number } | { needAnswer: true } | { done: true; level?: number; top: number };

/**
 * After each calibration set of 8: with 5+ left, the next set is about 30 % heavier (at least
 * one step, two on a barbell); with 4 or fewer left, or fewer than 8 reps, or after 7 sets, the
 * weight is found.
 */
export function calibrationNext(gym: Gym, e: Exercise, done: LoggedSet[]): CalibrationStep {
  const cal = done.filter((s) => s.kind === 'calibration');
  const last = cal[cal.length - 1];
  if (!last) return { needAnswer: true };
  const load = e.load === 'barbell' ? 'barbell' : 'dumbbell';
  const loads = loadsFor(gym, load);
  const w = last.weight ?? loads[0];
  const level = () => {
    let best: number | undefined;
    for (const s of cal) {
      const m = estimatedMax(s.weight, s.reps, s.reserve ?? 0);
      if (m !== undefined && (best === undefined || m > best)) best = m;
    }
    return best;
  };
  if (last.reps < CALIBRATION_REPS) return { done: true, level: level(), top: w };
  if (last.reserve === undefined) return { needAnswer: true };
  const atTop = stepSize(loads, w) === 0;
  if (last.reserve <= CALIBRATION_STOP_RESERVE || cal.length >= CALIBRATION_MAX_SETS || atTop) return { done: true, level: level(), top: w };
  const from = load === 'barbell' ? sleeveAfter(gym, cal.map((s) => s.weight ?? gym.bar)) : undefined;
  // At least two steps on a barbell (5 kg with my plates), so the empty bar doesn't creep up 2.5 at a time.
  const min = stepUp(loads, w, load === 'barbell' ? 2 : 1);
  return { next: pickWorkedOut(gym, load, Math.max(w * (1 + CALIBRATION_JUMP), min), { from, min }) };
}

/**
 * Once calibration has found the weight: the work sets. In Re-entry the last calibration set
 * counts as the first work set when it already matched the target (8 reps, 4 or fewer left but
 * not below the target); otherwise the work weight comes from the level found, for the middle of
 * the range at the target reserve, never above the heaviest calibration set (rule 11).
 */
export function afterCalibration(gym: Gym, e: Exercise, p: Prescription, done: LoggedSet[]): { sets: PlannedSet[]; reason: string } {
  const step = calibrationNext(gym, e, done);
  const cal = done.filter((s) => s.kind === 'calibration');
  const last = cal[cal.length - 1];
  const load = e.load === 'barbell' ? 'barbell' : 'dumbbell';
  const top = 'done' in step ? step.top : (last?.weight ?? 0);
  const level = 'done' in step ? step.level : undefined;
  const counts =
    !p.lighterOff &&
    !!last &&
    last.reps >= p.reps[0] &&
    last.reserve !== undefined &&
    last.reserve >= p.reserve[0] &&
    last.reserve <= CALIBRATION_STOP_RESERVE;
  let w = top;
  if (!counts && level !== undefined) {
    const mid = (p.reps[0] + p.reps[1]) / 2;
    const res = (p.reserve[0] + p.reserve[1]) / 2;
    const from = load === 'barbell' ? sleeveAfter(gym, cal.map((s) => s.weight ?? gym.bar)) : undefined;
    w = pickWorkedOut(gym, load, weightFor(level, mid, res), { from, max: Math.min(top, weightFor(level, mid, res)) });
  }
  const remaining = counts ? p.workSets - 1 : p.workSets;
  const calSleeve = load === 'barbell' ? sleeveAfter(gym, cal.map((s) => s.weight ?? gym.bar)) : undefined;
  const heavySleeve = calSleeve && changeTo(gym, calSleeve, w)?.sleeve;
  let sets = plannedWork(gym, e, p.role, w, Math.max(0, remaining), p.reps, p.lighterOff, undefined, heavySleeve ?? undefined);
  if (load === 'barbell') sets = withSleeves(gym, sets, heavySleeve ?? undefined);
  const reason = counts
    ? `Found it: ${fmt(w)} kg × ${last!.reps} with ${last!.reserve} left. That was your first work set.`
    : `Found it: your level is about ${fmt(level ?? top)} kg for one rep, so ${fmt(w)} kg for ${p.reps[0]}–${p.reps[1]}.`;
  return { sets, reason };
}

// ---- Work sets ----

function plannedWork(
  gym: Gym,
  e: Exercise,
  role: Role,
  w: number,
  n: number,
  reps: [number, number],
  lighterOff?: number,
  prefill?: number[],
  heavySleeve?: Sleeve,
): PlannedSet[] {
  const sets: PlannedSet[] = [];
  if (lighterOff !== undefined && n > 0) {
    sets.push({ kind: 'heavy', weight: w, reps: prefill?.[0] ?? reps[0], ask: true, rest: REST_S.heavy });
    const load = e.load === 'barbell' ? 'barbell' : 'dumbbell';
    const from = load === 'barbell' ? (heavySleeve ?? sleeveAfter(gym, [w])) : undefined;
    const lw = lighterWeight(gym, load, w, lighterOff, from);
    const lr = PRESCRIPTIONS.maintain.lighter.reps;
    for (let i = 0; i < PRESCRIPTIONS.maintain.lighter.sets; i++)
      sets.push({ kind: 'lighter', weight: lw, reps: prefill?.[i + 1] ?? lr[0], ask: i === PRESCRIPTIONS.maintain.lighter.sets - 1, rest: REST_S.main });
    return sets;
  }
  for (let i = 0; i < n; i++) sets.push({ kind: 'work', weight: w, reps: prefill?.[i] ?? reps[0], ask: i === n - 1, rest: restFor(role, 'work') });
  return sets;
}

/** Plates for each barbell work set: the planned ones for the first, then the fewest moves. */
export function withSleeves(gym: Gym, sets: PlannedSet[], first?: Sleeve): PlannedSet[] {
  let sleeve = first;
  return sets.map((s, i) => {
    if (s.weight === undefined) return s;
    if (i > 0 || !sleeve) sleeve = changeTo(gym, sleeve ?? [], s.weight)?.sleeve;
    return { ...s, sleeve };
  });
}

/** "Last time 50 × 6, 2 left" for the lines under each set. */
export function lastTime(history: ExerciseHistory[], role: Role): ExerciseHistory | undefined {
  return [...history].filter((h) => h.role === role).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
}

/** Days since the lift was last done with real weights, any role. */
function gapDays(history: ExerciseHistory[], today: string): number | undefined {
  const real = history.filter((h) => !h.light && h.sets.some(isWork)).map((h) => h.day).sort();
  const last = real[real.length - 1];
  return last ? daysBetween(last, today) : undefined;
}

/** The sets that decide progress (rule 9): the heavy set when there is one, else every work set. */
function deciding(h: ExerciseHistory): LoggedSet[] {
  const heavy = h.sets.filter((s) => s.kind === 'heavy');
  return heavy.length ? heavy : h.sets.filter((s) => s.kind === 'work' || s.kind === 'calibration');
}

const belowRange = (h: ExerciseHistory) => deciding(h).some((s) => s.reps < h.reps[0]);
const lighterBelow = (h: ExerciseHistory) => {
  const l = h.sets.filter((s) => s.kind === 'lighter');
  return l.length > 0 && l.some((s) => s.reps < PRESCRIPTIONS.maintain.lighter.reps[0]);
};

/** The heaviest work set of the last 2 weeks (rule 11's cap). */
function heaviestRecent(history: ExerciseHistory[], today: string): number | undefined {
  let best: number | undefined;
  for (const h of history) {
    if (h.light || daysBetween(h.day, today) > NEW_RANGE_CAP_DAYS) continue;
    for (const s of h.sets) if (isWork(s) && s.weight !== undefined && (best === undefined || s.weight > best)) best = s.weight;
  }
  return best;
}

/** The whole prescription for one exercise today. */
export function prescribe(i: PrescribeInput): Prescription {
  const { gym, exercise: e, role, phase, today } = i;
  const row = phaseRow(phase, role, e);
  const history = [...i.history].sort((a, b) => (a.day < b.day ? 1 : -1));
  const sameRole = history.filter((h) => h.role === role && !h.light && !h.lighterWeek);
  const last = sameRole[0];
  const base: [number, number] = row.reps;
  const out = (o: Partial<Prescription> & { sets: PlannedSet[]; reason: string }): Prescription => ({
    exerciseId: e.id,
    role,
    mode: 'normal',
    reps: base,
    base,
    reserve: row.reserve,
    workSets: row.sets + (row.lighter?.sets ?? 0),
    lighterOff: row.lighter?.off,
    last: lastTime(history, role)?.sets,
    ...o,
  });

  if (e.load === 'band' || e.load === 'assisted') return bandPrescription(i, row, last, out);
  if (!weighted(e)) return repsPrescription(i, row, last, out);

  const load = e.load === 'barbell' ? 'barbell' : 'dumbbell';
  const loads = loadsFor(gym, load);
  if (!loads.length) return out({ sets: [], reason: 'No weights for this one in this gym.' });

  let lighterOff = row.lighter?.off;
  let reps: [number, number] = base;
  let w: number;
  let prefill: number[] | undefined;
  let reason: string;
  let setsN = row.sets;
  const level = currentLevel(history);
  const gap = gapDays(history, today);

  if (!last) {
    if (level !== undefined) {
      // Done in its other role before (rule 10): start from the level, like a new rep range.
      w = fromLevel(i, row, level, history);
      reason = `First time in this role: ${fmt(w)} kg, worked out from your current level.`;
    } else if (load === 'barbell' || role === 'heavy') {
      const start = calibrationStart(gym, e, i.records, i.layoff);
      const warm: PlannedSet[] = start > gym.bar && load === 'barbell' ? [{ kind: 'warmup', weight: gym.bar, reps: WARMUP_REPS[0], ask: false, rest: 0 }] : [];
      const hasRecord = bestRecord(i.records) !== undefined;
      return out({
        mode: 'calibrate',
        sets: [...warm, { kind: 'calibration', weight: start, reps: CALIBRATION_REPS, ask: true, rest: REST_S.main }],
        reason: hasRecord
          ? `Finding today's weight: sets of 8, starting well below your old best, until about 4 are left.`
          : `Finding today's weight: sets of 8 from the ${load === 'barbell' ? 'empty bar' : 'lightest weight'}, a bit heavier each time, until about 4 are left.`,
      });
    } else {
      const start = e.start !== undefined ? roundDown(loads, e.start) : loads[0];
      return out({
        mode: 'find',
        sets: plannedWork(gym, e, role, start, row.sets, reps),
        reason: `First time: ${fmt(start)} kg to start. If it feels easy, the next set goes up.`,
      });
    }
  } else {
    const lastSets = deciding(last);
    const lastW = Math.max(...lastSets.map((s) => s.weight ?? 0));
    const prev = sameRole[1];
    if (!same(last.base ?? last.reps, base)) {
      // Rule 11: a new rep range (new week of Re-entry, new phase).
      w = level !== undefined ? fromLevel(i, row, level, history) : lastW;
      reason = `New rep range (${base[0]}–${base[1]}): ${fmt(w)} kg, worked out from your current level.`;
      if (i.painSinceLast && w > lastW) w = lastW;
    } else {
      w = lastW;
      reps = last.reps;
      const top = lastSets.every((s) => s.reps >= last.reps[1]);
      const lastReserve = lastSets[lastSets.length - 1]?.reserve;
      const below = belowRange(last);
      prefill = undefined;
      if (lighterOff !== undefined && last.lighterOff !== undefined) {
        lighterOff = last.lighterOff;
        if (prev && lighterBelow(last) && lighterBelow(prev)) lighterOff = kg(last.lighterOff + LIGHTER_EXTRA_OFF);
      }
      if (i.painSinceLast) {
        reason = `Pain was logged in this movement, so the weight stays at ${fmt(w)} kg.`;
        prefill = lastSets.map((s) => s.reps);
      } else if (below) {
        if (prev && belowRange(prev) && same(prev.base ?? prev.reps, base)) {
          const from = load === 'barbell' ? [] : undefined;
          w = pickWorkedOut(gym, load, lastW * (1 - FAIL_TWICE_OFF), { from, max: stepDown(loads, lastW) });
          reps = base;
          reason = `Below the range twice in a row: ${fmt(w)} kg (about 10 % off) to build back up.`;
        } else {
          reason = `Fewer reps than the range last time. Same weight again: ${fmt(w)} kg.`;
          prefill = lastSets.map((s) => s.reps);
        }
      } else if (top && (lastReserve ?? row.reserve[0]) >= row.reserve[0]) {
        const step = stepSize(loads, lastW);
        const reentryTooHard = phase.type === 'reentry' && lastReserve !== undefined && lastReserve < REENTRY_MIN_RESERVE;
        if (reentryTooHard) {
          reason = `Top of the range, but with less than ${REENTRY_MIN_RESERVE} left. Same weight while you're getting back into it.`;
        } else if (step === 0) {
          reps = [last.reps[0], last.reps[1] + WIDEN_REPS];
          reason = `That's everything you can load. Same weight, aim for more reps.`;
        } else if (load === 'dumbbell' && step / lastW > STEP_TOO_BIG && last.reps[1] < base[1] + WIDEN_REPS) {
          // Rule 5: the next dumbbell is a big jump. More reps first.
          reps = [last.reps[0], base[1] + WIDEN_REPS];
          reason = `The next dumbbell is a big jump, so first more reps: up to ${reps[1]} with ${fmt(w)} kg.`;
          prefill = lastSets.map((s) => Math.min(s.reps + 1, reps[1]));
        } else if ((lastReserve ?? 0) >= 5) {
          // Rule 4: 5+ left → up to 10 %.
          const big = roundDown(loads, lastW * (1 + BIG_JUMP));
          const two = e.lower && load === 'barbell' ? stepUp(loads, lastW, 2) : stepUp(loads, lastW);
          w = Math.max(big, two);
          reps = base;
          reason = `5 or more left last time, so a bigger jump: +${fmt(w - lastW)} kg.`;
        } else if (e.lower && load === 'barbell' && (lastReserve ?? 0) >= TWO_STEPS_MIN_RESERVE) {
          w = stepUp(loads, lastW, 2);
          reps = base;
          reason = `All sets hit ${last.reps[1]} reps with ${lastReserve} left, so +${fmt(w - lastW)} kg (two steps for a lower-body lift).`;
        } else {
          w = stepUp(loads, lastW);
          reps = base;
          reason = `All sets hit ${last.reps[1]} reps with ${lastReserve ?? row.reserve[0]} left, so +${fmt(w - lastW)} kg.`;
        }
      } else {
        // Rule 2: inside the range.
        reason = `Same weight as last time. Aim for one more rep.`;
        const r = lastSets.map((s) => s.reps);
        const k = r.findIndex((x) => x < last.reps[1]);
        if (k >= 0) r[k] += 1;
        prefill = r;
      }
      if (w > lastW) prefill = undefined;
    }

    // Gaps (§5.4), counted since the lift was last done with real weights.
    if (gap !== undefined && gap >= GAP.reentryFrom) {
      w = Math.min(w, pickWorkedOut(gym, load, lastW * (1 - GAP.reentryOff), { from: [], max: lastW }));
      reps = base;
      prefill = undefined;
      reason = `Last time was ${gap} days ago. Starting about 20 % lighter: ${fmt(w)} kg.`;
    } else if (gap !== undefined && gap >= GAP.lighterFrom) {
      w = Math.min(w, pickWorkedOut(gym, load, lastW * (1 - GAP.lighterOff), { from: [], max: lastW }));
      reps = base;
      prefill = undefined;
      setsN = Math.max(1, setsN - 1);
      reason = `Last session was ${gap} days ago. Starting a bit lighter this time: ${fmt(w)} kg, one set fewer.`;
    } else if (gap !== undefined && gap >= GAP.sameFrom && gap <= GAP.sameUntil && w > lastW) {
      w = lastW;
      reps = last.reps;
      prefill = deciding(last).map((s) => s.reps);
      reason = `Last session was ${gap} days ago. Same weights as last time.`;
    }
  }

  if (i.lighterWeek) {
    w = pickWorkedOut(gym, load, w * (1 - LIGHTER_WEEK_OFF), { from: [], max: w });
    setsN = Math.max(1, Math.ceil(setsN / 2));
    prefill = undefined;
    reason = `Lighter week: half the sets and about 10 % less, ${fmt(w)} kg.`;
  }

  const warm = warmupPlan(gym, e, role, w, lighterOff);
  let work = plannedWork(gym, e, role, w, setsN, reps, lighterOff, prefill, warm.work);
  if (i.lighterWeek && lighterOff !== undefined) work = work.slice(0, Math.max(1, Math.ceil(work.length / 2)));
  if (load === 'barbell') work = withSleeves(gym, work, warm.work);
  return out({ sets: [...warm.sets, ...work], reps, lighterOff, reason });
}

/** Rule 11: the middle of the range at the target reserve, rounded down, at most 5 % above the last 2 weeks' heaviest set. */
function fromLevel(i: PrescribeInput, row: Row, level: number, history: ExerciseHistory[]): number {
  const load = i.exercise.load === 'barbell' ? 'barbell' : 'dumbbell';
  const mid = (row.reps[0] + row.reps[1]) / 2;
  const res = (row.reserve[0] + row.reserve[1]) / 2;
  const target = weightFor(level, mid, res);
  const recent = heaviestRecent(history, i.today);
  const cap = recent !== undefined ? Math.min(target, recent * (1 + NEW_RANGE_CAP)) : target;
  return pickWorkedOut(i.gym, load, cap, { from: [], max: cap, min: cap - 2.5 });
}

// ---- Bands and bodyweight (rule 8) ----

type Out = (o: Partial<Prescription> & { sets: PlannedSet[]; reason: string }) => Prescription;

function bandPrescription(i: PrescribeInput, row: Row, last: ExerciseHistory | undefined, out: Out): Prescription {
  const bands = bandsByLevel(i.gym);
  if (!bands.length) return out({ sets: [], reason: 'No bands in this gym.' });
  // Assisted: more band means more help, so progress runs from the heaviest band to the lightest.
  const order = i.exercise.load === 'assisted' ? [...bands].reverse() : bands;
  const reps: [number, number] = row.reps;
  const plan = (band: string, r: number[] | number, reason: string, n = row.sets) =>
    out({
      mode: last ? 'normal' : 'find',
      sets: Array.from({ length: n }, (_, k) => ({ kind: 'work' as const, band, reps: Array.isArray(r) ? (r[k] ?? r[r.length - 1]) : r, ask: k === n - 1, rest: restFor(i.role, 'work') })),
      reason,
    });
  if (!last) {
    const first = order[0];
    return plan(first.id, reps[0], i.exercise.load === 'assisted' ? `Start with the ${first.name.toLowerCase()} band for the most help.` : `Start with the ${first.name.toLowerCase()} band. If it's easy, the next set takes the next band.`);
  }
  const sets = deciding(last);
  const bandId = sets[sets.length - 1]?.band ?? order[0].id;
  const at = Math.max(0, order.findIndex((b) => b.id === bandId));
  const top = sets.every((s) => s.reps >= last.reps[1]);
  const reserve = sets[sets.length - 1]?.reserve ?? row.reserve[0];
  if (!i.painSinceLast && top && reserve >= row.reserve[0]) {
    const next = order[at + 1];
    if (next) return plan(next.id, reps[0], i.exercise.load === 'assisted' ? `Top of the range: a lighter band for less help (${next.name.toLowerCase()}).` : `Top of the range: next band (${next.name.toLowerCase()}), back to ${reps[0]} reps.`);
    if (i.exercise.load === 'assisted') return plan(bandId, reps[0], `Top of the range on the lightest band: you may be ready to try it without one.`);
    const r: [number, number] = [last.reps[0], last.reps[1] + WIDEN_REPS];
    return out({ ...plan(bandId, Math.min(last.reps[1] + 1, r[1]), `Top of the range with the heaviest band: aim for more reps.`), reps: r });
  }
  if (belowRange(last) && at > 0) return plan(order[at - 1].id, reps[0], `Below the range: an easier band this time.`);
  const r = sets.map((s) => s.reps);
  const k = r.findIndex((x) => x < last.reps[1]);
  if (k >= 0 && !i.painSinceLast) r[k] += 1;
  return plan(bandId, r, i.painSinceLast ? `Pain was logged in this movement, so it stays the same.` : `Same band as last time. Aim for one more rep.`);
}

function repsPrescription(i: PrescribeInput, row: Row, last: ExerciseHistory | undefined, out: Out): Prescription {
  const step = i.exercise.seconds ? SECONDS_STEP : 1;
  const unit = i.exercise.seconds ? 'seconds' : 'reps';
  const plan = (r: number[] | number, reps: [number, number], reason: string) =>
    out({
      sets: Array.from({ length: row.sets }, (_, k) => ({ kind: 'work' as const, reps: Array.isArray(r) ? (r[k] ?? r[r.length - 1]) : r, ask: k === row.sets - 1, rest: restFor(i.role, 'work') })),
      reps,
      reason,
    });
  if (!last) return plan(row.reps[0], row.reps, `First time: ${row.reps[0]}–${row.reps[1]} ${unit}, as many as feel right.`);
  const sets = deciding(last);
  const top = sets.every((s) => s.reps >= last.reps[1]);
  if (top && !i.painSinceLast) {
    const reps: [number, number] = [last.reps[0], last.reps[1] + WIDEN_REPS * step];
    return plan(Math.min(last.reps[1] + step, reps[1]), reps, `Top of the range last time: aim a little higher.`);
  }
  const r = sets.map((s) => s.reps);
  const k = r.findIndex((x) => x < last.reps[1]);
  if (k >= 0 && !i.painSinceLast) r[k] += step;
  return plan(r, last.reps, i.painSinceLast ? `Pain was logged in this movement, so it stays the same.` : `Same as last time. Aim for a little more.`);
}

// ---- During the session ----

/**
 * After a set: should the rest of this exercise change? Only while finding a weight (first
 * time, no history): 5+ left → the next sets go up about 30 %; far below the target → one step
 * down. And during Re-entry, a set with fewer than 2 left makes the next ones one step lighter
 * (rule 6). Returns the new weight for the remaining sets, or undefined to keep them.
 */
export function adjustAfterSet(gym: Gym, e: Exercise, p: Prescription, phase: TrainingPhase, set: LoggedSet): { weight?: number; band?: string; reason: string } | undefined {
  if (set.reserve === undefined || set.kind === 'warmup' || set.kind === 'calibration') return undefined;
  if (e.load === 'band' && p.mode === 'find' && set.reserve >= 5) {
    const bands = bandsByLevel(gym);
    const at = bands.findIndex((b) => b.id === set.band);
    const next = bands[at + 1];
    return next ? { band: next.id, reason: `5 or more left: next set with the ${next.name.toLowerCase()} band.` } : undefined;
  }
  if (!weighted(e) || set.weight === undefined) return undefined;
  const load = e.load === 'barbell' ? 'barbell' : 'dumbbell';
  const loads = loadsFor(gym, load);
  if (p.mode === 'find' && set.reserve >= 5) {
    const w = Math.max(stepUp(loads, set.weight), roundDown(loads, set.weight * (1 + CALIBRATION_JUMP)));
    if (w > set.weight) return { weight: w, reason: `5 or more left: next set ${fmt(w)} kg.` };
  }
  const tooHard = p.mode === 'find' ? set.reserve <= p.reserve[0] - FIND_TOO_HEAVY_BY : phase.type === 'reentry' && set.reserve < REENTRY_MIN_RESERVE;
  if (tooHard) {
    const w = stepDown(loads, set.weight);
    if (w < set.weight) return { weight: w, reason: `That was hard: next set a bit lighter, ${fmt(w)} kg.` };
  }
  return undefined;
}

/** Readiness low (§5.6): one set fewer, taken from the end (a lighter set before the heavy one). */
export function oneSetFewer(p: Prescription): Prescription {
  const work = p.sets.filter((s) => s.kind !== 'warmup');
  if (work.length <= 1 || p.mode === 'calibrate') return p;
  const idx = p.sets.length - 1;
  const sets = p.sets.slice(0, idx);
  const lastWork = sets[sets.length - 1];
  if (lastWork && lastWork.kind !== 'warmup') sets[sets.length - 1] = { ...lastWork, ask: true };
  return { ...p, sets, workSets: p.workSets - 1 };
}
