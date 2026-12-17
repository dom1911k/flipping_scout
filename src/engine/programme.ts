import { canDo } from './gym';
import type { Block, Exercise, Gym, Joint, Pattern, Pref, Programme, Role, SessionTemplate, Size, Slot } from './types';

/**
 * §5.1, §5.2: programmes made of slots by movement. The app fills each slot with the best
 * exercise you can and want to do. Blocks with two slots are supersets.
 */

const slot = (key: string, label: string, patterns: Pattern[], role: Role, prefer?: string[]): Slot => ({ key, label, patterns, role, prefer });
const single = (s: Slot): Block => ({ slots: [s] });
const pair = (a: Slot, b: Slot): Block => ({ slots: [a, b] });

const UPPER_A: SessionTemplate = {
  id: 'upper-a',
  name: 'Upper A',
  blocks: [
    single(slot('upper-a/main', 'Horizontal push, heavy', ['hpush'], 'heavy')),
    single(slot('upper-a/hpull', 'Horizontal pull', ['hpull'], 'accessory')),
    pair(slot('upper-a/vpush', 'Light vertical push', ['vpush'], 'light', ['seated-db-press', 'standing-db-press']), slot('upper-a/vpull', 'Vertical pull', ['vpull'], 'accessory')),
    pair(slot('upper-a/rear', 'Rear shoulder', ['rear-delt'], 'accessory'), slot('upper-a/triceps', 'Triceps', ['triceps'], 'accessory')),
  ],
};

const LOWER_A: SessionTemplate = {
  id: 'lower-a',
  name: 'Lower A',
  blocks: [
    single(slot('lower-a/main', 'Squat, heavy', ['squat'], 'heavy')),
    single(slot('lower-a/hinge', 'Light hip hinge', ['hinge'], 'light', ['rdl', 'db-rdl'])),
    pair(slot('lower-a/single', 'Single leg', ['single-leg'], 'accessory'), slot('lower-a/core', 'Core', ['core'], 'accessory')),
  ],
};

const UPPER_B: SessionTemplate = {
  id: 'upper-b',
  name: 'Upper B',
  blocks: [
    single(slot('upper-b/main', 'Vertical push, heavy', ['vpush'], 'heavy')),
    single(slot('upper-b/vpull', 'Vertical pull', ['vpull'], 'accessory')),
    pair(slot('upper-b/hpush', 'Lighter bench', ['hpush'], 'light', ['bench', 'paused-bench', 'close-grip-bench']), slot('upper-b/hpull', 'Row', ['hpull'], 'accessory')),
    pair(slot('upper-b/biceps', 'Biceps', ['biceps'], 'accessory'), slot('upper-b/rear', 'Rear shoulder', ['rear-delt'], 'accessory')),
  ],
};

const LOWER_B: SessionTemplate = {
  id: 'lower-b',
  name: 'Lower B',
  blocks: [
    single(slot('lower-b/main', 'Hip hinge, heavy', ['hinge'], 'heavy')),
    single(slot('lower-b/squat', 'Light squat variation', ['squat'], 'light', ['front-squat', 'paused-squat', 'goblet-squat'])),
    pair(slot('lower-b/single', 'Single leg or hip thrust', ['single-leg', 'hip-thrust'], 'accessory', ['bulgarian-split-squat', 'db-hip-thrust']), slot('lower-b/core', 'Core or carry', ['core', 'carry'], 'accessory', ['farmer-carry', 'suitcase-carry'])),
  ],
};

/** Not in the spec's table, my layout of "3× full body": a heavy lift each, bench twice a week again. */
const FULL_A: SessionTemplate = {
  id: 'full-a',
  name: 'Full body A',
  blocks: [
    single(slot('full-a/main', 'Squat, heavy', ['squat'], 'heavy')),
    single(slot('full-a/hpush', 'Lighter bench', ['hpush'], 'light', ['bench', 'paused-bench', 'db-bench'])),
    pair(slot('full-a/hpull', 'Horizontal pull', ['hpull'], 'accessory'), slot('full-a/core', 'Core', ['core'], 'accessory')),
  ],
};
const FULL_B: SessionTemplate = {
  id: 'full-b',
  name: 'Full body B',
  blocks: [
    single(slot('full-b/main', 'Horizontal push, heavy', ['hpush'], 'heavy')),
    single(slot('full-b/hinge', 'Light hip hinge', ['hinge'], 'light', ['rdl', 'db-rdl'])),
    pair(slot('full-b/vpull', 'Vertical pull', ['vpull'], 'accessory'), slot('full-b/single', 'Single leg', ['single-leg'], 'accessory')),
  ],
};
const FULL_C: SessionTemplate = {
  id: 'full-c',
  name: 'Full body C',
  blocks: [
    single(slot('full-c/main', 'Hip hinge, heavy', ['hinge'], 'heavy')),
    single(slot('full-c/vpush', 'Vertical push', ['vpush'], 'light', ['ohp', 'seated-db-press'])),
    pair(slot('full-c/row', 'Row', ['hpull'], 'accessory'), slot('full-c/carry', 'Core or carry', ['core', 'carry'], 'accessory', ['farmer-carry'])),
  ],
};

export const PROGRAMMES: Programme[] = [
  { id: 'upper-lower', name: '4 days: upper / lower', sessions: [UPPER_A, LOWER_A, UPPER_B, LOWER_B] },
  { id: 'full-body', name: '3 days: full body', sessions: [FULL_A, FULL_B, FULL_C] },
];

export const programme = (id: string) => PROGRAMMES.find((p) => p.id === id) ?? PROGRAMMES[0];
export const template = (id: string) => PROGRAMMES.flatMap((p) => p.sessions).find((s) => s.id === id);

// ---- Filling slots ----

export interface FillContext {
  gym: Gym;
  /** Library plus my own exercises. */
  exercises: Exercise[];
  prefs: Record<string, Pref>;
  /** Joints that hurt now, or pain that ended a movement and isn't cleared yet: avoided. */
  sore: Joint[];
  /** Joints of an old injury to respect: exercises easier on them come first where it's close. */
  careful?: Joint[];
  /** Exercises stopped for pain until I say it's been checked. */
  stopped: string[];
  /** "Swap for good" choices, by slot key. */
  chosen: Record<string, string>;
}

/** Can the exercise go into this slot at all? */
function fits(s: Slot, e: Exercise, c: FillContext): boolean {
  if (!s.patterns.includes(e.pattern)) return false;
  if (!canDo(c.gym, e)) return false;
  const p = c.prefs[e.id] ?? 'fine';
  return p === 'like' || p === 'fine';
}

/**
 * Lower is better. A joint that hurts now outweighs everything: anything loading it goes to the
 * back. Then what the slot asks for, then liked exercises, then what suits the role (a heavy slot
 * wants a main lift with the barbell), then the library's order. An old injury only reorders
 * close choices. A "Like it" weighs less than the role, so liking dumbbell curls never puts them
 * in place of the bench press.
 */
function score(s: Slot, e: Exercise, c: FillContext, order: number): number {
  let n = order;
  const asked = s.prefer?.indexOf(e.id) ?? -1;
  if (asked >= 0) n -= 2000 - asked * 10;
  if (c.prefs[e.id] === 'like') n -= 250;
  if (s.role === 'heavy' && !e.main) n += 500;
  if (s.role === 'heavy' && e.load !== 'barbell') n += 100;
  if (s.role === 'light' && e.load !== 'barbell' && e.load !== 'dumbbell') n += 100;
  if (s.role === 'accessory' && e.main) n += 300;
  n += 2500 * e.joints.filter((j) => c.sore.includes(j)).length;
  n += 400 * e.joints.filter((j) => c.careful?.includes(j)).length;
  return n;
}

/** Everything that may fill a slot, best first. */
export function candidates(s: Slot, c: FillContext): Exercise[] {
  const order = new Map(c.exercises.map((e, i) => [e.id, i]));
  return c.exercises
    .filter((e) => fits(s, e, c) && !c.stopped.includes(e.id))
    .sort((a, b) => score(s, a, c, order.get(a.id)!) - score(s, b, c, order.get(b.id)!));
}

/** Both need the barbell, so a superset would mean re-building the cage between sets. */
const barbellSetup = (e: Exercise) => e.needs.includes('barbell');

export interface FilledSlot {
  slot: Slot;
  exercise: Exercise;
}
export type FilledBlock = FilledSlot[];

/**
 * Fills a session: each slot gets the chosen exercise if it's still possible, otherwise the best
 * candidate. Never two barbell set-ups in one superset (§5.2): the second slot then takes its
 * best non-barbell option. A slot nothing fits is left out.
 */
export function fill(t: SessionTemplate, c: FillContext): FilledBlock[] {
  const out: FilledBlock[] = [];
  const used = new Set<string>();
  for (const b of t.blocks) {
    const block: FilledBlock = [];
    for (const s of b.slots) {
      let list = candidates(s, c).filter((e) => !used.has(e.id));
      const mine = c.chosen[s.key];
      const chosen = mine ? list.find((e) => e.id === mine) : undefined;
      if (chosen) list = [chosen, ...list.filter((e) => e !== chosen)];
      if (block.length && barbellSetup(block[0].exercise)) {
        const other = list.filter((e) => !barbellSetup(e));
        if (other.length) list = other;
      }
      const e = list[0];
      if (!e) continue;
      used.add(e.id);
      block.push({ slot: s, exercise: e });
    }
    if (block.length) out.push(block);
  }
  return out;
}

/**
 * §5.1 sizes. Full: everything. Short: the main lift plus one pair. Minimum: the main lift only.
 * Bands-only gyms have no heavy lift worth keeping alone, so Minimum keeps the first block.
 */
export function sized(blocks: FilledBlock[], size: Size): FilledBlock[] {
  if (size === 'full' || !blocks.length) return blocks;
  const [main, ...rest] = blocks;
  if (size === 'minimum') return [main];
  const pairBlock = rest.find((b) => b.length === 2) ?? rest[0];
  return pairBlock ? [main, pairBlock] : [main];
}

/**
 * §5.2 swap: only sensible alternatives for that slot, those that load the painful joint less
 * first when the swap comes from the pain button.
 */
export function swapOptions(s: Slot, current: string, c: FillContext, avoid: Joint[] = []): Exercise[] {
  const ctx = { ...c, sore: [...new Set([...c.sore, ...avoid])] };
  return candidates(s, ctx).filter((e) => e.id !== current && (!avoid.length || !e.joints.some((j) => avoid.includes(j))));
}
