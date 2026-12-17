import { daysBetween } from '../lib/day';
import { PAIN } from './tuning';
import type { Joint } from './types';

/**
 * §5.6 the pain button: area, 0–10, sharp or dull. The app never diagnoses and never says to
 * push through pain.
 */

export type Area = 'shoulder' | 'elbow' | 'wrist' | 'neck' | 'upper-back' | 'lower-back' | 'hip' | 'knee' | 'ankle' | 'other';

export const AREAS: { id: Area; name: string }[] = [
  { id: 'shoulder', name: 'Shoulder' },
  { id: 'elbow', name: 'Elbow' },
  { id: 'wrist', name: 'Wrist or hand' },
  { id: 'neck', name: 'Neck' },
  { id: 'upper-back', name: 'Upper back' },
  { id: 'lower-back', name: 'Lower back' },
  { id: 'hip', name: 'Hip' },
  { id: 'knee', name: 'Knee' },
  { id: 'ankle', name: 'Ankle or foot' },
  { id: 'other', name: 'Somewhere else' },
];

/** Which of the library's joints an area means, for choosing exercises that load it less. */
export const AREA_JOINTS: Record<Area, Joint[]> = {
  shoulder: ['shoulder'],
  elbow: ['elbow'],
  wrist: ['wrist'],
  neck: ['neck', 'shoulder'],
  'upper-back': ['shoulder'],
  'lower-back': ['lower-back'],
  hip: ['hip'],
  knee: ['knee'],
  ankle: ['ankle'],
  other: [],
};

export interface PainReport {
  area: Area;
  level: number;
  sharp: boolean;
  /** Numbness or tingling. */
  numb: boolean;
}

/** note: log it and carry on. swap: stop this exercise, offer an easier one, no progress next time. stop: end the movement for today, get it checked. */
export type PainAction = 'note' | 'swap' | 'stop';

export function painAction(p: PainReport): PainAction {
  if (p.sharp || p.numb || p.level > PAIN.swapUpTo) return 'stop';
  if (p.level > PAIN.noteUpTo) return 'swap';
  return 'note';
}

/** What the app says, in one or two calm sentences. */
export function painAdvice(a: PainAction): string {
  if (a === 'stop') return 'Stop this movement for today. Get it checked before loading it again; until then the app picks exercises that spare it.';
  if (a === 'swap') return 'Stop this exercise. Here are alternatives that load it less, and this movement won’t go up next time.';
  return 'Noted. Carry on if it stays like this.';
}

/** Chest pain, fainting or unusual breathlessness: stop training and get medical help now. */
export const RED_FLAG_TEXT = 'Stop training now and get medical help. If it’s severe or getting worse, call 112.';

/**
 * §5.6: the same area 3 times in 3 weeks → suggest a doctor or physio. Counts pain of 3 or more
 * (0–2 is "note it, carry on").
 */
export function repeatedArea(logs: { day: string; area: Area; level: number }[], area: Area, today: string): boolean {
  const n = logs.filter((l) => l.area === area && l.level > PAIN.noteUpTo && daysBetween(l.day, today) <= PAIN.repeatDays).length;
  return n >= PAIN.repeatTimes;
}
