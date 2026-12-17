import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { HurtsSheet } from '../components/HurtsSheet';
import { NumberField, Seg, Toggles } from '../components/inputs';
import { toast } from '../components/Toast';
import { Button, KV, Screen, Section, Skeleton } from '../components/ui';
import { PROGRAMMES } from '../engine/programme';
import { AREAS } from '../engine/pain';
import { WEEKDAYS_SHORT } from '../engine/queue';
import { SIZE_MINUTES } from '../engine/tuning';
import type { Size } from '../engine/types';
import { addDays, dayKey, daysBetween } from '../lib/day';
import { db } from '../lib/db';
import { clearPainStop, exerciseById, getProfile, getSettings, inLighterWeek, injuries, painStops, phaseLabel, saveProfile, saveSettings, trainingPhase, type Profile } from '../lib/training';
import { dayName } from './HistoryScreen';

const area = (a: string) => AREAS.find((x) => x.id === a)?.name ?? a;

/** Programme, preferred days, time, usual length, Re-entry, lighter week, and what hurts. */
export function TrainingSettingsScreen({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => {
    const stops = await painStops();
    return {
      s: await getSettings(),
      inj: await injuries(),
      stops: await Promise.all(stops.map(async (p) => ({ ...p, name: (await exerciseById(p.exerciseId))?.name ?? p.exerciseId }))),
    };
  }, []);
  const [hurts, setHurts] = useState(false);
  if (!data?.s) return <Screen title="Training" onBack={nav.back}><Skeleton /></Screen>;
  const { s, inj, stops } = data;
  const today = dayKey();
  const phase = trainingPhase(s, today);
  const save = (p: Partial<typeof s>) => saveSettings({ ...s, ...p });
  return (
    <Screen title="Training" onBack={nav.back}>
      <Section n="01" label="Programme">
        <Seg options={PROGRAMMES.map((p) => ({ value: p.id, label: p.name.replace(': ', ' · ') }))} value={s.programmeId} onChange={(programmeId) => void save({ programmeId })} />
        <p className="text-[14px] text-ink-soft">{PROGRAMMES.find((p) => p.id === s.programmeId)!.sessions.map((x) => x.name).join(', ')}, in a queue. Switching keeps all your history.</p>
      </Section>
      <Section n="02" label="Preferred days" right="a soft plan">
        <Toggles options={WEEKDAYS_SHORT.map((label, value) => ({ value, label: label.slice(0, 2) }))} value={s.days} onChange={(days) => void save({ days: [...days].sort() })} />
        <div className="flex items-center gap-3">
          <span className="label w-24 shrink-0 text-ink-soft">Around</span>
          <input type="time" value={s.time ?? ''} onChange={(e) => void save({ time: e.target.value || undefined })} className="min-h-12 flex-1 border-b-[1.5px] border-ink bg-transparent font-mono text-[20px] outline-none focus:border-accent" />
        </div>
      </Section>
      <Section n="03" label="Usual length">
        <Seg options={(['full', 'short', 'minimum'] as Size[]).map((v) => ({ value: v, label: `${SIZE_MINUTES[v][0]}–${SIZE_MINUTES[v][1]}` }))} value={s.size} onChange={(size) => void save({ size })} />
      </Section>
      <Section n="04" label="Phase" right={phaseLabel(phase)}>
        {phase.type === 'reentry' ? (
          <>
            <p className="text-[15px] leading-snug">Re-entry until {dayName(addDays(s.reentryStart, s.reentryWeeks * 7 - 1))}, then Maintain until phases come in a later version.</p>
            <Button kind="outline" className="w-full" onClick={() => void save({ reentryWeeks: Math.max(0, Math.floor(daysBetween(s.reentryStart, today) / 7)) })}>
              End Re-entry now
            </Button>
          </>
        ) : (
          <>
            <p className="text-[15px] leading-snug">Maintain: one heavy set and lighter sets on the main lifts, normal progression.</p>
            <div className="flex gap-2">
              {[1, 2, 3].map((w) => (
                <Button key={w} kind="outline" className="flex-1" onClick={() => void save({ reentryStart: today, reentryWeeks: w }).then(() => toast(`Re-entry, ${w} week${w > 1 ? 's' : ''}.`))}>
                  Re-entry {w} wk
                </Button>
              ))}
            </div>
          </>
        )}
        {inLighterWeek(s, today) ? (
          <Button kind="outline" className="w-full" onClick={() => void save({ lighterWeekFrom: undefined, lighterWeekCountFrom: today })}>
            End the lighter week
          </Button>
        ) : (
          phase.type !== 'reentry' && (
            <Button kind="quiet" className="w-full" onClick={() => void save({ lighterWeekFrom: today, lighterWeekCountFrom: addDays(today, 7) })}>
              Start a lighter week now
            </Button>
          )
        )}
      </Section>
      <Section n="05" label="What hurts">
        {!inj.length && !stops.length && <p className="text-[15px] text-ink-soft">Nothing noted.</p>}
        <div>
          {inj.map((i) => (
            <KV key={i.id} k={i.now ? 'Hurts now' : 'Old injury'}>
              <span className="flex items-baseline gap-2">
                <span className="flex-1">
                  {area(i.area)}
                  {i.trigger && <span className="text-ink-soft">, {i.trigger}</span>}
                </span>
                <button className="label min-h-12 px-2 text-[11px] underline" onClick={() => void db.injuries.put({ ...i, cleared: today } as never).then(() => toast('Noted as fine again.'))}>
                  Fine now
                </button>
              </span>
            </KV>
          ))}
          {stops.map((p) => (
            <KV key={p.exerciseId} k="Stopped">
              <span className="flex items-baseline gap-2">
                <span className="flex-1">
                  {p.name}, after pain on {dayName(p.day)}
                </span>
                <button className="label min-h-12 px-2 text-[11px] underline" onClick={() => void clearPainStop(p.exerciseId)}>
                  Try again
                </button>
              </span>
            </KV>
          ))}
        </div>
        <Button kind="outline" className="w-full" onClick={() => setHurts(true)}>
          Something hurts
        </Button>
        <p className="text-[13.5px] text-ink-soft">The app never diagnoses. If something keeps coming back, a doctor or physio is the right person.</p>
      </Section>
      {hurts && <HurtsSheet onClose={() => setHurts(false)} />}
    </Screen>
  );
}

/** §4 step 1, changeable later. */
export function MeScreen({ nav }: { nav: Nav }) {
  const stored = useLiveQuery(getProfile, []);
  const [me, setMe] = useState<Profile | null>(null);
  if (!stored) return <Screen title="You" onBack={nav.back}><Skeleton /></Screen>;
  const p = me ?? stored;
  const change = (next: Profile) => {
    setMe(next);
    void saveProfile(next);
  };
  return (
    <Screen title="You" subtitle="For the calorie estimate in a later version." onBack={nav.back}>
      <Section>
        <NumberField label="Height" unit="cm" decimal={false} value={p.height} onChange={(height) => change({ ...p, height })} />
        <NumberField label="Born in" decimal={false} value={p.birthYear} onChange={(birthYear) => change({ ...p, birthYear })} />
        <Seg
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={p.sex}
          onChange={(sex) => change({ ...p, sex })}
        />
        <Seg
          options={[
            { value: 'low', label: 'Little' },
            { value: 'some', label: 'Some' },
            { value: 'active', label: 'Active' },
            { value: 'very', label: 'Very' },
          ]}
          value={p.activity}
          onChange={(activity) => change({ ...p, activity })}
        />
        <p className="text-[14px] text-ink-soft">Active outside training. Your weight comes from the weigh-ins.</p>
      </Section>
    </Screen>
  );
}
