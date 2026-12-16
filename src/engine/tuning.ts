/**
 * Every number from docs/SPEC.md lives here, with the section it comes from, so a value can
 * be changed without touching any logic. Each stage adds the numbers it starts using.
 *
 * Stage 0 uses: the day boundary, backups, the rest timer and the label check.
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
