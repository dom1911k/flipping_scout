import { lighterWeekDue, lowDay, nextInQueue, planLine, queueFrom, sameMusclesAsYesterday, weekDots, type DoneSession } from '../engine/queue';
import { programme as programmeById, fill } from '../engine/programme';
import { bestOf } from '../engine/strength';
import { GAP, STALE_SESSION_HOURS } from '../engine/tuning';
import type { Programme, SessionTemplate } from '../engine/types';
import { addDays, dayKey, daysBetween } from './day';
import { db, getMeta } from './db';
import { activeSession, type SessionRow } from './session';
import { asDone, doneSessions, fillContext, getSettings, inLighterWeek, phaseLabel, reentryWeeksForGap, toHistory, trainingPhase, type TrainingSettings } from './training';

/** A session left open this long is asked about next time: Finish it or Discard (§5.7). */
export const STALE_MS = STALE_SESSION_HOURS * 60 * 60 * 1000;

export interface Overview {
  today: string;
  settings: TrainingSettings;
  programme: Programme;
  done: SessionRow[];
  next: SessionTemplate;
  queue: SessionTemplate[];
  dots: { filled: number; total: number };
  phase: string;
  plan: { training: boolean; text: string };
  /** A workout that's still open; `stale` after 3 hours without a set. */
  active?: SessionRow;
  stale: boolean;
  trainedToday: boolean;
  /** Marked as a rest day with "Not today". */
  restToday: boolean;
  /** §5.4: 28+ days since real weights → offer Re-entry of this many weeks. */
  reentryOffer?: { weeks: number; days: number };
  lighterWeekOffer: boolean;
  lighterWeek: boolean;
  /** Muscles the next session shares with yesterday's. */
  sameMuscles: string[];
  /** §4: the first week's exercises, to say how I feel about them. */
  prefsCard: boolean;
  /** §4: "Want to add your old records?" after the first workout. */
  recordsCard: boolean;
}

/** Everything the Train tab and Today need to know about training, in one read. */
export async function trainOverview(now = Date.now()): Promise<Overview | undefined> {
  const settings = await getSettings();
  if (!settings) return undefined;
  const today = dayKey(now);
  const p = programmeById(settings.programmeId);
  const done = await doneSessions();
  const lite: DoneSession[] = await asDone(done);
  const next = nextInQueue(p, lite);
  const active = await activeSession();
  const trainedToday = done.some((s) => s.day === today);
  const restToday = (await getMeta<string | null>('restDay', null)) === today;
  const plan = planLine({ today, days: restToday ? [] : settings.days, time: settings.time, next: next.name, trainedToday });
  if (restToday) Object.assign(plan, { training: false, text: `Rest day. Next: ${next.name}` });

  // §5.4 gaps count real weights only: band sessions on a break don't count.
  const real = done.filter((s) => !s.lightOnly);
  const lastReal = real[real.length - 1]?.day;
  const gap = lastReal ? daysBetween(lastReal, today) : undefined;
  const phase = trainingPhase(settings, today);
  const dismissed = await getMeta<string | null>('reentryOfferDismissed', null);
  const reentryOffer =
    gap !== undefined && gap >= GAP.reentryFrom && phase.type !== 'reentry' && dismissed !== lastReal ? { weeks: reentryWeeksForGap(gap), days: gap } : undefined;

  // Lighter week: offered after 6 steady weeks, or two main lifts dropping twice while run down.
  const history = toHistory(done, (await db.sets.toArray()) as never);
  const heavyIds = [...new Set(history.filter((h) => h.role === 'heavy').map((h) => h.exerciseId))];
  const dropping = heavyIds.filter((id) => {
    const last3 = history.filter((h) => h.exerciseId === id && h.role === 'heavy' && !h.light).slice(-3).map((h) => bestOf(h.sets) ?? 0);
    return last3.length === 3 && last3[2] < last3[1] && last3[1] < last3[0];
  }).length;
  const runDown = done.filter((s) => s.day >= addDays(today, -14) && s.readiness && lowDay(s.readiness)).length;
  const lighterDismissed = await getMeta<string | null>('lighterWeekDismissed', null);
  const lighterWeek = inLighterWeek(settings, today);
  const lighterWeekOffer =
    phase.type !== 'reentry' &&
    !lighterWeek &&
    !(lighterDismissed && daysBetween(lighterDismissed, today) < 14) &&
    lighterWeekDue({ today, sessions: lite.filter((_, i) => !done[i].lightOnly), since: settings.lighterWeekCountFrom ?? settings.returnDay, mainLiftsDroppingTwice: dropping, runDownSessions: runDown });

  const ctx = await fillContext();
  const nextMuscles = [...new Set(fill(next, ctx).flatMap((b) => b.flatMap((f) => f.exercise.muscles)))];
  const prefsCard = !(await getMeta('prefsCardDone', false)) && daysBetween(settings.returnDay, today) < 14;
  const recordsCard = done.length > 0 && !(await getMeta('recordsCardDone', false)) && (await db.pastRecords.count()) === 0;

  return {
    today,
    settings,
    programme: p,
    done,
    next,
    queue: queueFrom(p, next),
    dots: weekDots(lite, today),
    phase: phaseLabel(phase) + (lighterWeek ? ' · lighter week' : ''),
    plan,
    active,
    stale: !!active && now - active.touchedAt > STALE_MS,
    trainedToday,
    restToday,
    reentryOffer,
    lighterWeekOffer,
    lighterWeek,
    sameMuscles: trainedToday ? [] : sameMusclesAsYesterday(lite, today, nextMuscles),
    prefsCard,
    recordsCard,
  };
}
