/**
 * The shapes the training engine works with. Plain data, so every rule can be tested without
 * the app, the database or the phone.
 */

// ---- Equipment (§4 step 2) ----

export interface PlatePair {
  kg: number;
  /** How many pairs. */
  pairs: number;
  /** For the plate drawing. */
  color: string;
}

export type Dumbbells =
  | { kind: 'adjustable'; min: number; max: number; step: number }
  | { kind: 'fixed'; weights: number[] }
  | { kind: 'none' };

export type BandLevel = 'light' | 'medium' | 'heavy';
export interface Band {
  id: string;
  name: string;
  color: string;
  level: BandLevel;
}

export interface Gym {
  id: string;
  name: string;
  /** "Cage with safety bars". Without, no barbell bench or squat sets below 2 in reserve (§5.5). */
  safetyBars: boolean;
  barbell: boolean;
  pullupBar: boolean;
  bench: 'none' | 'flat' | 'adjustable';
  bar: number;
  plates: PlatePair[];
  dumbbells: Dumbbells;
  bands: Band[];
}

// ---- Exercises (§5.2) ----

export type Pattern =
  | 'hpush'
  | 'hpull'
  | 'vpush'
  | 'vpull'
  | 'squat'
  | 'hinge'
  | 'single-leg'
  | 'hip-thrust'
  | 'core'
  | 'carry'
  | 'biceps'
  | 'triceps'
  | 'rear-delt'
  | 'side-delt'
  | 'calves';

export type Need = 'barbell' | 'rack' | 'dumbbells' | 'bands' | 'bench' | 'incline' | 'pullup';
export type LoadType = 'barbell' | 'dumbbell' | 'band' | 'bodyweight' | 'assisted';
export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'lower-back' | 'hip' | 'knee' | 'ankle' | 'neck';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  /** Exercises that can stand in for each other. */
  swapGroup: string;
  needs: Need[];
  load: LoadType;
  muscles: string[];
  secondary: string[];
  /** Default rep range for accessories. */
  reps: [number, number];
  cues: string[];
  /** Joints it loads most. */
  joints: Joint[];
  /** Can be a heavy main lift. */
  main?: boolean;
  /** Reps are counted per side. */
  perSide?: boolean;
  /** Lower-body barbell lift: may progress two steps (§5.4 rule 1). */
  lower?: boolean;
  /** Reps are seconds (planks, carries). */
  seconds?: boolean;
  /**
   * First weight to try when there's no history and no old record (kg in each hand for
   * dumbbells). Barbell exercises start with the empty bar.
   */
  start?: number;
  /** Added by you. */
  custom?: boolean;
}

export type Pref = 'like' | 'fine' | 'dont' | 'cant';

// ---- Programmes (§5.1, §5.2) ----

/** What an exercise is for in a session. The same exercise in two roles is tracked separately. */
export type Role = 'heavy' | 'light' | 'accessory';

export interface Slot {
  key: string;
  label: string;
  patterns: Pattern[];
  role: Role;
  /** Exercises this slot asks for first, e.g. the Romanian deadlift for "light hip hinge". */
  prefer?: string[];
}
export interface Block {
  slots: Slot[];
}
export interface SessionTemplate {
  id: string;
  name: string;
  blocks: Block[];
}
export interface Programme {
  id: string;
  name: string;
  sessions: SessionTemplate[];
}

export type Size = 'full' | 'short' | 'minimum';

// ---- Phase, as far as training needs it (§2, §5.4) ----

export type TrainingPhase = { type: 'reentry'; week: number; weeks: number } | { type: 'maintain' };

// ---- History ----

export type SetKind = 'warmup' | 'calibration' | 'heavy' | 'lighter' | 'work';

/** One logged set. Weight is kg with the bar (barbell), in each hand (dumbbells), or the band. */
export interface LoggedSet {
  kind: SetKind;
  weight?: number;
  band?: string;
  reps: number;
  /** "How many more could you have done?" 5 means 5+. */
  reserve?: number;
}

/** One exercise in one past session, the way the rules look at it. */
export interface ExerciseHistory {
  day: string;
  /** The stored session it came from, where there is one. */
  sessionId?: string;
  exerciseId: string;
  role: Role;
  /** The range that was asked for (wider than the phase's when rule 5 widened it). */
  reps: [number, number];
  /** The phase's range at the time. A different one today is a new rep range (rule 11). */
  base?: [number, number];
  /** How much lighter the lighter sets were (0.1 = −10 %). */
  lighterOff?: number;
  sets: LoggedSet[];
  /** Pain of 3 or more logged on this exercise that day. */
  pain?: boolean;
  /** Done during Re-entry. */
  reentry?: boolean;
  /** Band or bodyweight session on a pause: doesn't count as real weights (§5.4). */
  light?: boolean;
  /** Part of a lighter week: progress is decided from the session before it. */
  lighterWeek?: boolean;
}

/** One set as the workout screen shows it before it's done. */
export interface PlannedSet {
  kind: SetKind;
  /** kg with the bar, or in each hand. None for bands and bodyweight. */
  weight?: number;
  band?: string;
  /** Pre-filled reps (seconds for timed exercises). */
  reps: number;
  /** "How many more could you have done?" is asked after this set (§5.4). */
  ask: boolean;
  /** Rest after the set in seconds; 0 starts no timer. */
  rest: number;
  /** Barbell: the plates on one side, inside first, as planned (fewest moves, §5.4 rule 12). */
  sleeve?: number[];
}

/** An earlier record you add yourself (§9). */
export interface PastRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  when: string;
  bodyweight?: number;
  exact: boolean;
}
