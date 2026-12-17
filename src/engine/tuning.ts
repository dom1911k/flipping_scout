/**
 * Every number from docs/SPEC.md lives here, with the section it comes from, so a value can
 * be changed without touching any logic. Each stage adds the numbers it starts using.
 *
 * Stage 0 uses: the day boundary, backups, the rest timer and the label check.
 * Stage 1a adds training, Stage 1b meals and weigh-ins.
 */

/** §11: the app's day starts at 04:00 in the phone's current time zone. */
export const DAY_START_HOUR = 4;

// ---- Backups (§11) ----

/** Daily backups kept in Documents/Rack/Backups. Older ones are deleted. */
export const BACKUPS_KEPT = 7;
/** The weekly review mentions it once when the last copy outside the phone is older than this. */
export const OUTSIDE_COPY_REMIND_DAYS = 60;

// ---- Rest timer (§5.7) ----

/** Rest after a set of a main lift: 2–3 minutes. */
export const REST_MAIN_S = { min: 120, max: 180 } as const;
/** Rest after an accessory (or a superset pair): 60–90 seconds. */
export const REST_ACCESSORY_S = { min: 60, max: 90 } as const;
/** The "+30 s" button in the app and in the notification. */
export const REST_EXTEND_S = 30;
/** §5.7: a session left open this long is asked about next time (Finish it / Discard). */
export const STALE_SESSION_HOURS = 3;
/** §13: the phone test runs the timer for 3 minutes with the screen off. */
export const PHONE_TEST_TIMER_S = 180;

// ---- Nutrition label check (§6.4) ----

/** Calories may differ from 4·protein + 4·carbs + 9·fat by at most this share before we flag it. */
export const LABEL_KCAL_MISMATCH = 0.2;
/** No food has more than this per 100 g (pure fat is about 900). Above it, the reading is wrong. */
export const LABEL_MAX_KCAL_PER_100G = 900;
/** Energy per gram used for the check above. */
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;
/**
 * Not in the spec, my addition: for very light foods (drinks, broth) 20 % of almost nothing is
 * too strict, so a difference of up to this many kcal is always fine.
 */
export const LABEL_KCAL_MISMATCH_MIN_KCAL = 15;
/** kJ → kcal, when a label's kcal can't be read. */
export const KJ_PER_KCAL = 4.184;

// =====================================================================================
// Stage 1a: training (§4, §5)
// =====================================================================================

/** §5.1: sessions a week the dots aim for. More dots appear if you do more. */
export const SESSIONS_PER_WEEK = 4;

/** §5.1: what each session size takes, in minutes (shown in the app as a rough length). */
export const SIZE_MINUTES = { full: [50, 60], short: [25, 30], minimum: [10, 15] } as const;

/** §5.3: first guess for a set of 8, as a share of the old best estimated max, by time off. */
export const FIRST_GUESS_SHARE = { under4w: 0.65, w4to8: 0.6, longer: 0.5 } as const;
/** §5.3: estimated max = weight × (1 + (reps + reserve) / 30), only when reps + reserve ≤ 12. */
export const E1RM_DIVISOR = 30;
export const E1RM_MAX_REPS_PLUS_RESERVE = 12;
/** §5.3: "current level" = the average of the best set from the last 3 times. */
export const LEVEL_SESSIONS = 3;

/**
 * §5.3 calibration: sets of 8, building up until about 3–4 are left in reserve.
 * Not in the spec, my choice: with 5+ in reserve the next set is 30 % heavier (at least one
 * step), so a calibration from the empty bar takes about 5 sets instead of 10. At most 7 sets.
 */
export const CALIBRATION_REPS = 8;
export const CALIBRATION_STOP_RESERVE = 4; // stop once the reserve is this or less
export const CALIBRATION_JUMP = 0.3;
export const CALIBRATION_MAX_SETS = 7;
/** Not in the spec: with an old record, calibration starts at this share of the first guess. */
export const CALIBRATION_START_SHARE = 0.75;

/** §5.4: what each phase prescribes. Re-entry has one row per week. */
export const PRESCRIPTIONS = {
  reentry: [
    { main: { sets: 2, reps: [8, 10] }, accessory: { sets: 2, reps: [10, 15] }, reserve: [4, 4] },
    { main: { sets: 3, reps: [8, 10] }, accessory: { sets: 2, reps: [10, 15] }, reserve: [3, 3] },
    { main: { sets: 3, reps: [6, 8] }, accessory: { sets: 3, reps: [8, 15] }, reserve: [2, 3] },
  ],
  /** Cut and Maintain: one heavy set of 4–6, then 2 lighter sets of 6–8 at −10 %. */
  maintain: { heavy: { reps: [4, 6] }, lighter: { sets: 2, reps: [6, 8], off: 0.1 }, accessory: { sets: [2, 3], reps: [8, 15] }, reserve: [1, 3] },
} as const;

/** §5.4 rule 1: lower-body barbell lifts may take two steps (here: with 3 or more in reserve). */
export const TWO_STEPS_MIN_RESERVE = 3;
/** §5.4 rule 3: below the range twice in a row → take this much off. */
export const FAIL_TWICE_OFF = 0.1;
/** §5.4 rule 4: 5+ in reserve → the jump may be up to this much. */
export const BIG_JUMP = 0.1;
/** §5.4 rule 5: a step bigger than this share of the weight widens the rep range first … */
export const STEP_TOO_BIG = 0.1;
/** … by this many reps at the top. */
export const WIDEN_REPS = 3;
/** §5.4 rule 6: during Re-entry no set with fewer than this in reserve. */
export const REENTRY_MIN_RESERVE = 2;
/** §5.4 rule 9: lighter sets that fall below their range twice get this much lighter. */
export const LIGHTER_EXTRA_OFF = 0.05;
/** §5.4 rule 11: a new rep range may go at most this far above the heaviest set of the last 2 weeks. */
export const NEW_RANGE_CAP = 0.05;
export const NEW_RANGE_CAP_DAYS = 14;
/** §5.4 rule 12: worked-out weights pick the fewest plate changes within this many kg. */
export const PLATE_CHANGE_WITHIN_KG = 2.5;

/** §5.4 after a gap, per main lift. */
export const GAP = { sameFrom: 7, sameUntil: 13, lighterFrom: 14, lighterOff: 0.1, reentryFrom: 28, reentryOff: 0.2 } as const;
/** Not in the spec, my mapping for "Re-entry (1–3 weeks depending on the gap)". */
export const REENTRY_WEEKS_BY_GAP_DAYS = [
  { from: 28, weeks: 1 },
  { from: 56, weeks: 2 },
  { from: 120, weeks: 3 },
] as const;
/** Quick start answer → Re-entry weeks (my mapping; the spec's default Re-entry is 3 weeks). */
export const REENTRY_WEEKS_BY_LAYOFF = { under4w: 1, w4to8: 2, m2to6: 3, longer: 3 } as const;

/** §5.4 lighter week: offered after this many weeks of steady training. Half the sets, −10 %. */
export const LIGHTER_WEEK_AFTER_WEEKS = 6;
export const LIGHTER_WEEK_OFF = 0.1;

/** §5.6: warm-up sets as shares of the work weight, after the empty bar. */
export const WARMUP_SHARES = [0.4, 0.6, 0.8] as const;
export const WARMUP_REPS = [10, 5, 3, 2] as const; // empty bar, 40 %, 60 %, 80 %

/** §5.7 rest, in seconds. Inside the spec's 2–3 min and 60–90 s. */
export const REST_S = { heavy: 180, main: 150, accessory: 75, afterPair: 90 } as const;

/** §5.7: rough pace before there is any history, in seconds per set including rest. */
export const DEFAULT_SET_PACE_S = { main: 210, accessory: 110 } as const;

/** §5.6 pain levels. */
export const PAIN = { noteUpTo: 2, swapUpTo: 5, repeatTimes: 3, repeatDays: 21 } as const;

/** §5.6: two of three readiness answers "low" → offer Short or one set fewer. */
export const READINESS_LOW_COUNT = 2;

/** §10.4: "Really?" when a typed number is this far off. */
export const REALLY = { weightKg: 40, reps: 50 } as const;

// =====================================================================================
// Stage 1b: first eating and weighing (§6, §7)
// =====================================================================================

/** §6.1: meal anchors to start with: time and share of the day. Breakfast, lunch, dinner are main meals. */
export const DEFAULT_ANCHORS = [
  { id: 'breakfast', name: 'Breakfast', time: '09:00', share: 0.25, main: true },
  { id: 'lunch', name: 'Lunch', time: '13:00', share: 0.3, main: true },
  { id: 'snack', name: 'Snack', time: '16:30', share: 0.15, main: false },
  { id: 'dinner', name: 'Dinner', time: '19:30', share: 0.3, main: true },
] as const;
export const ANCHORS_MIN = 3;
export const ANCHORS_MAX = 5;

/** §6.2 rough guess: plate size → kcal, protein level → g. Marked as an estimate. */
export const ROUGH_KCAL = { small: 400, normal: 650, big: 900 } as const;
export const ROUGH_PROTEIN_G = { low: 15, medium: 30, high: 45 } as const;

/** §10.4: "Really?" for food. */
export const REALLY_KCAL = 3000;
export const REALLY_PROTEIN_G = 200;

/** §7 weigh-in: on Today until noon. */
export const WEIGH_IN_UNTIL_HOUR = 12;
/** §7: no trend statements before the 5th weigh-in. */
export const TREND_MIN_WEIGH_INS = 5;
/** §7: trend moves towards a new weight by 1 − e^(−days / this). */
export const TREND_DAYS = 10;
/** §7: a day-to-day jump above this gets the "mostly water" note, once. */
export const WATER_JUMP_KG = 1;
/** §10.4: a weigh-in this far from the last asks "Really?". */
export const REALLY_WEIGHT_JUMP_KG = 5;
/** §6.1: before training with no food logged for this long, suggest a small snack. */
export const SNACK_BEFORE_TRAINING_H = 4;

/**
 * Not in the spec, my choice: the + button picks the meal whose time is nearest, unless the
 * nearest is more than this many minutes away; then it goes to "Between meals".
 */
export const MEAL_PICK_WINDOW_MIN = 75;

/** §10.1: the times of day Today switches at (hours, local). */
export const TODAY_HOURS = { midday: 11, evening: 18, late: 21 } as const;

// =====================================================================================
// My gym (§4 step 2, §10.6)
// =====================================================================================

/**
 * The quick start's preset: a 12.5 kg bar and one pair each of 15, 10, 5, 2.5 and 1.25 kg
 * plates, in the colours of my own plates. Not in the spec, my guesses, corrected in the quick
 * start: adjustable dumbbells 2–24 kg in 2 kg steps, and three bands (green light, red medium,
 * black heavy).
 */
export const GYM_PRESET = {
  bar: 12.5,
  plates: [
    { kg: 15, pairs: 1, color: '#f2c200' },
    { kg: 10, pairs: 1, color: '#2b9a52' },
    { kg: 5, pairs: 1, color: '#d9312b' },
    { kg: 2.5, pairs: 1, color: '#2a62d4' },
    { kg: 1.25, pairs: 1, color: '#1d1d1c' },
  ],
  dumbbells: { kind: 'adjustable', min: 2, max: 24, step: 2 },
  bands: [
    { id: 'green', name: 'Green', color: '#2b9a52', level: 'light' },
    { id: 'red', name: 'Red', color: '#d9312b', level: 'medium' },
    { id: 'black', name: 'Black', color: '#1d1d1c', level: 'heavy' },
  ],
} as const;

// ---- Stage 1a choices the spec leaves open (each one is in the stage report) ----

/** Light slots (Romanian deadlift, lighter bench, light squat or press) in Maintain: straight sets. */
export const LIGHT_SLOT_MAINTAIN = { sets: 3, reps: [6, 10] } as const;
/** Accessories in Maintain: 3 sets (the spec says 2–3). */
export const ACCESSORY_SETS_MAINTAIN = 3;
/** Warm-ups for a light barbell lift: the empty bar, then about 60 %. */
export const WARMUP_LIGHT_SHARES = [0.6] as const;
/** A heavy lift with dumbbells gets one warm-up set at about half the weight. */
export const WARMUP_DUMBBELL_SHARE = 0.5;
/** Timed exercises (planks, carries) step by this many seconds. */
export const SECONDS_STEP = 5;
/**
 * "Finding the weight" the first time an exercise comes up without history: if a set was this
 * far under the target reserve (e.g. 0–1 when 3 was asked for), the next set goes one step down.
 */
export const FIND_TOO_HEAVY_BY = 2;

// =====================================================================================
// Stage 2: eat (§6)
// =====================================================================================

/**
 * §6.4 food search. Not numbers from the spec: my weights for "my own foods and meals first,
 * then simple everyday foods, then the rest". Points per typed word, then bonuses.
 */
export const SEARCH = {
  /** Results shown. */
  limit: 30,
  word: {
    exact: 100,
    /** "banan" → "Banane": 70, plus up to 20 the closer it is to the whole word. */
    prefix: 70,
    prefixComplete: 20,
    /** "brot" → "Vollkornbrot" (German compounds end with what they are). */
    compoundEnd: 60,
    /** "korn" → "Vollkornbrot". */
    inside: 40,
    /** One wrong letter ("Brokoli"), two in long words. */
    typo: 50,
    /** A typo while still typing ("Hafrefl…"). */
    typoPrefix: 35,
    /** "Haferflocken" typed, "Hafer Flocken" stored. */
    joined: 95,
    joinedPrefix: 75,
  },
  /** Words this long tolerate 1 typing error, from typo2From on 2. */
  typo1From: 4,
  typo2From: 8,
  /** The typed word is the food's first word ("Reis poliert" for "reis"). */
  firstWord: 25,
  /** Each word of the name that wasn't typed costs a little, so short plain names come first. */
  extraWord: 3,
  extraWordsCap: 24,
  /** My own foods and saved meals come first (§6.4), above the everyday words below. */
  mine: 300,
  /** Packs I scanned before. */
  scanned: 35,
  /** The everyday list (everyday.ts). */
  everyday: 30,
  /** The typed text is one of an everyday food's words … */
  alias: 250,
  /** … the start of one (3+ letters) … */
  aliasPrefix: 140,
  /** … or one with a typing error. */
  aliasTypo: 140,
  /** Ready dishes (codes X and Y) come after plain foods. */
  dish: 25,
  /** Each time I logged a food, up to 10 times. */
  perUse: 5,
  usesCap: 10,
} as const;

/**
 * §6.5 starting estimate: what you burn in a day = resting need (Mifflin-St Jeor) × activity.
 * The factors include 3–4 strength sessions a week, because training is already in the
 * estimate (no "earned" calories). Not numbers from the spec, my choice from the usual tables,
 * set a little low because those tables tend to overestimate. A guess the real data corrects
 * (Stage 3 learns it from your weigh-ins and food).
 */
export const ACTIVITY_FACTOR = { low: 1.45, some: 1.55, active: 1.7, very: 1.85 } as const;
/** Used until "how active" is answered. */
export const ACTIVITY_DEFAULT = 'some';
/** §6.5: calories are a band, target ±5 %. */
export const KCAL_BAND = 0.05;
/** §6.5: protein per kg, 2.0 in a Cut, 1.8 otherwise, adjustable 1.6–2.2. */
export const PROTEIN_PER_KG = { cut: 2.0, other: 1.8, min: 1.6, max: 2.2 } as const;
/** §6.5: fat at least this per kg. Carbs fill the rest. */
export const FAT_MIN_PER_KG = 0.7;
/** §6.5 hard floor: never below resting need, or more than this far below maintenance. */
export const MAX_BELOW_MAINTENANCE = 0.2;
/** §2 Cut: aim −0.5 % of bodyweight a week. 1 kg of body weight ≈ 7700 kcal. */
export const CUT_RATE_PER_WEEK = 0.005;
export const KCAL_PER_KG = 7700;
/** §6.5: no false precision. */
export const ROUND_KCAL = 10;
/** §6.1: if I ate little earlier, the rest is spread over the remaining meals, up to 1.5× a normal meal. */
export const SPREAD_MAX = 1.5;
/**
 * §6.5 eating too little: this many complete days in a row, each more than this far under the
 * target (or under the resting need).
 */
export const TOO_LITTLE = { days: 3, under: 0.15 } as const;
/** Not in the spec: after the card was answered, it stays away this many days. */
export const TOO_LITTLE_QUIET_DAYS = 7;
/** Not in the spec: the share of the day a snack added from the too-little card gets (10 %). */
export const SNACK_SHARE = 0.1;

/**
 * §6.1, §10.4 meal reminders: 45 minutes after the meal's time if it isn't logged, never
 * repeated, at most 3 notifications a day, none between 21:30 and 08:00.
 * In the first week (from the 3rd day on), main meals missed on 2 or more days are suggested.
 */
export const REMINDER = { afterMin: 45, maxPerDay: 3, quietFrom: '21:30', quietTo: '08:00', suggestAfterDays: 3, suggestWithinDays: 7, suggestMissedDays: 2 } as const;
/** §6.4 Open Food Facts limits per minute. */
export const OFF_LIMITS = { product: 15, search: 10 } as const;
/**
 * §6.2 planning ahead. Not in the spec, my choice: adding to a meal that's more than this many
 * minutes away today starts as "Plan it for later" (one tap switches to "Eaten").
 */
export const PLAN_AHEAD_MIN = 60;
