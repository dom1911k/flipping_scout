import Dexie, { type Table } from 'dexie';

/**
 * Everything Rack keeps lives in this one database on the phone.
 *
 * The tables are the ones suggested in docs/SPEC.md §11, plus `meta` for small settings.
 * Each stage gives the tables it starts using a proper type; until then a row is any
 * object with an id.
 *
 * Rules every table follows:
 * - A log entry stores a copy of the numbers at that moment (nutrients, targets, planned
 *   weight), so editing a recipe later never changes history.
 * - An entry stores its app day as text (`day: "2026-12-16"`, see day.ts).
 * - Missing data is simply missing. Nothing is ever stored as 0 to mean "unknown".
 *
 * Changing the schema: add a new version below the last one (never edit an old one), with
 * an `upgrade` that brings old rows up to date, and a test in db.test.ts. Backups made by an
 * older version go through the same upgrade when they are imported.
 */

export interface Row {
  id: string;
  [field: string]: unknown;
}
export interface Meta {
  key: string;
  value: unknown;
}
export interface DayRow {
  day: string;
  [field: string]: unknown;
}
export interface ExerciseKeyed {
  exerciseId: string;
  [field: string]: unknown;
}

/** Table name → primary key first, then the fields we look things up by. */
export const SCHEMAS: Record<number, Record<string, string>> = {
  1: {
    meta: 'key',
    profile: 'id',
    equipmentProfiles: 'id',
    exercises: 'id, pattern, swapGroup',
    exercisePrefs: 'exerciseId',
    exerciseNotes: 'exerciseId',
    programmes: 'id',
    sessions: 'id, day, startedAt, status',
    sets: 'id, sessionId, exerciseId, day',
    readiness: 'id, day, sessionId',
    painLogs: 'id, day, area, exerciseId',
    injuries: 'id, area',
    pastRecords: 'id, exerciseId',
    notesThatWorked: 'id',
    foods: 'id, source, barcode, name',
    meals: 'id, name',
    usualMeals: 'id, anchor',
    foodLog: 'id, day, meal, at',
    aiUsage: 'id, month',
    days: 'day',
    pauses: 'id, start',
    weighIns: 'id, day',
    measurements: 'id, day, kind',
    photos: 'id, day',
    phases: 'id, start',
    goals: 'id, phaseId, status',
    reviews: 'id, week',
    changes: 'id, at, kind',
  },
  // Stage 2: the food database you import (public data, kept out of backups), and recent foods.
  2: {
    catalog: 'id',
    foods: 'id, source, barcode, name, lastUsed',
  },
};

export const SCHEMA_VERSION = Math.max(...Object.keys(SCHEMAS).map(Number));
/** Every table, from all versions together. */
export const TABLES = [...new Set(Object.values(SCHEMAS).flatMap((v) => Object.keys(v)))];
/**
 * Not in backups: the food database (7,000 foods of public data, about 1 MB), which can be
 * imported again. Everything I logged keeps its own copy of the numbers anyway.
 */
export const LOCAL_ONLY = ['catalog'];
export const BACKUP_TABLES = TABLES.filter((t) => !LOCAL_ONLY.includes(t));

export type RackDB = Dexie & {
  meta: Table<Meta, string>;
  days: Table<DayRow, string>;
  exercisePrefs: Table<ExerciseKeyed, string>;
  exerciseNotes: Table<ExerciseKeyed, string>;
} & Record<string, Table<Row, string>>;

/** Opens (or creates) the database with every version, oldest first. */
export function openDb(name = 'rack'): RackDB {
  const d = new Dexie(name);
  for (const v of Object.keys(SCHEMAS).map(Number).sort((a, b) => a - b)) {
    d.version(v).stores(SCHEMAS[v]);
    // Future versions: d.version(2).stores({...}).upgrade(tx => ...)
  }
  return d as RackDB;
}

export const db = openDb();

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const r = await db.meta.get(key);
  return r === undefined ? fallback : (r.value as T);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

/** A new id for a row. */
export const newId = () => crypto.randomUUID();
