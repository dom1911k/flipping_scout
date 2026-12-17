import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { Button, Screen, Section, Skeleton } from '../components/ui';
import { bandsByLevel } from '../engine/gym';
import { estimatedMax } from '../engine/strength';
import { recordsIn } from '../engine/records';
import type { Gym } from '../engine/types';
import { db, setMeta } from '../lib/db';
import { fmtKg } from '../lib/num';
import { trainOverview } from '../lib/overview';
import { historyWithout, nextPrescription, setsLine, setsOf, type SessionRow } from '../lib/session';
import { activeGym, pastRecords } from '../lib/training';

const SIZE_NAME = { full: 'Full', short: 'Short', minimum: 'Minimum' } as const;

/** The heaviest work weight of a plan or of logged sets. */
const top = (xs: { kind: string; weight?: number }[]) => Math.max(0, ...xs.filter((x) => x.kind !== 'warmup').map((x) => x.weight ?? 0));

/** §5.7 end screen: what went up, any records, what's next. Calm, one screen, no confetti. */
export function EndScreen({ nav, id }: { nav: Nav; id: string }) {
  const data = useLiveQuery(async () => {
    const s = (await db.sessions.get(id)) as unknown as SessionRow | undefined;
    if (!s) return null;
    const sets = await setsOf(id);
    const gym = ((await db.equipmentProfiles.get(s.gymId)) as unknown as Gym | undefined) ?? (await activeGym());
    const bands = bandsByLevel(gym);
    const bandName = (b?: string) => bands.find((x) => x.id === b)?.name;
    const lines = [];
    for (const item of s.items) {
      const mine = sets.filter((r) => r.itemKey === item.key);
      if (!mine.length) continue;
      const next = item.pain ? undefined : await nextPrescription(item.exerciseId, item.role, s.day);
      const record = recordsIn(
        mine.map((r) => ({ kind: r.kind, weight: r.weight, reps: r.reps, reserve: r.reserve })),
        await historyWithout(item.exerciseId, s.id),
        await pastRecords(item.exerciseId),
      );
      const up = next && (item.load === 'barbell' || item.load === 'dumbbell') && top(next.sets) > top(mine) ? top(next.sets) : undefined;
      lines.push({ item, done: setsLine(item, mine, bandName), next, record, up });
    }
    return { s, sets, lines, o: await trainOverview() };
  }, [id]);

  if (data === undefined) return <Screen title="Done" onBack={nav.back}><Skeleton /></Screen>;
  if (data === null) return <Screen title="Not found" onBack={nav.back}><p className="py-6 text-[17px]">This workout no longer exists.</p></Screen>;
  const { s, lines, o } = data;
  const minutes = Math.max(1, Math.round(((s.endedAt ?? s.touchedAt) - s.startedAt) / 60000));
  const records = lines.filter((l) => l.record);

  return (
    <Screen title="Done." meta={`${s.name} · ${SIZE_NAME[s.size]}${s.past ? '' : ` · ${minutes} min`}`}>
      {records.length > 0 && (
        <Section n="01" label="Records">
          {records.map(({ item, record }) => (
            <p key={item.key} className="text-[17px] leading-snug">
              <b className="font-semibold">{item.name}</b>: {fmtKg(record!.set.weight ?? 0)} kg × {record!.set.reps}
              <span className="block text-[14px] text-ink-soft">
                Best {record!.kind === 'all-time' ? 'ever' : 'since your return'}. Estimated max {fmtKg(Math.round(estimatedMax(record!.set.weight, record!.set.reps, record!.set.reserve) ?? 0))} kg
                {record!.previous ? `, before ${fmtKg(Math.round(record!.previous.max))} kg` : ''}.
              </span>
            </p>
          ))}
        </Section>
      )}
      <Section n={records.length ? '02' : '01'} label="What you did, and next time">
        {lines.map(({ item, done, next, up }) => (
          <div key={item.key} className="border-t border-rule pt-2 first:border-t-0 first:pt-0">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 text-[17px] font-medium">{item.name}</span>
              {up !== undefined && <span className="label shrink-0 text-[12px]">↑ {fmtKg(up)} kg</span>}
            </div>
            <div className="font-mono text-[13.5px] text-ink-soft">{done}</div>
            {item.pain ? (
              <p className="text-[14.5px] leading-snug">Pain was logged here: no step up next time.</p>
            ) : (
              next && <p className="text-[14.5px] leading-snug">{next.reason}</p>
            )}
          </div>
        ))}
        {!lines.length && <p className="text-[16px]">Nothing was logged.</p>}
      </Section>
      {o && (
        <Section label="Next">
          <p className="text-[18px] leading-snug">{o.plan.text.startsWith('Done for today') ? `${o.plan.text.replace('Done for today. ', '')}.` : `Next: ${o.next.name}.`}</p>
        </Section>
      )}
      {o?.recordsCard && (
        <Section label="Your best times">
          <p className="text-[16px] leading-snug">Want to add your old records? They’re never used as today’s weights, only to show how far back you are.</p>
          <div className="flex gap-2">
            <Button kind="solid" className="flex-1" onClick={() => nav.replace('records')}>
              Add records
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => setMeta('recordsCardDone', true)}>
              Not now
            </Button>
          </div>
        </Section>
      )}
      <div className="pt-3">
        <Button big className="w-full" onClick={() => nav.back()}>
          Close
        </Button>
      </div>
    </Screen>
  );
}
