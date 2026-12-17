import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { GymForm } from '../components/GymForm';
import { TextField } from '../components/inputs';
import { toast } from '../components/Toast';
import { Button, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { travelGym } from '../engine/gym';
import type { Gym } from '../engine/types';
import { db, getMeta, newId, setMeta } from '../lib/db';
import { activeGym, gyms, saveGym } from '../lib/training';

const summary = (g: Gym) =>
  [g.barbell ? `${g.bar} kg bar, ${g.plates.filter((p) => p.pairs).length} plate sizes` : 'no barbell', g.dumbbells.kind !== 'none' ? 'dumbbells' : '', g.bands.length ? `${g.bands.length} bands` : '']
    .filter(Boolean)
    .join(', ');

/** §4: gyms and equipment. A second profile ("Travel: bands only") can be added any time. */
export function GymsScreen({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => ({ list: await gyms(), active: (await activeGym()).id }), []);
  if (!data) return <Screen title="Gyms" onBack={nav.back}><Skeleton /></Screen>;
  return (
    <Screen title="Gyms" subtitle="Sessions are planned for the gym you’re using now." onBack={nav.back}>
      {data.list.map((g) => (
        <RowButton key={g.id} title={`${g.name}${g.id === data.active ? '  ·  in use' : ''}`} detail={summary(g)} onClick={() => nav.open('gym', { id: g.id })} />
      ))}
      <div className="pt-4">
        <Button
          kind="outline"
          className="w-full"
          onClick={async () => {
            const home = await activeGym();
            const g = travelGym(newId(), home.bands);
            await saveGym(g);
            nav.open('gym', { id: g.id });
          }}
        >
          Add a travel profile
        </Button>
      </div>
    </Screen>
  );
}

/** One gym: everything from the quick start, saved as you go. */
export function GymScreen({ nav, id }: { nav: Nav; id: string }) {
  const stored = useLiveQuery(async () => ({ g: (await db.equipmentProfiles.get(id)) as unknown as Gym | undefined, active: (await activeGym()).id, count: await db.equipmentProfiles.count() }), [id]);
  const [g, setG] = useState<Gym | null>(null);
  useEffect(() => {
    if (stored?.g && !g) setG(stored.g);
  }, [stored, g]);
  if (!stored || !g) return <Screen title="Gym" onBack={nav.back}><Skeleton /></Screen>;
  const change = (next: Gym) => {
    setG(next);
    void saveGym(next);
  };
  const inUse = stored.active === id;
  return (
    <Screen title={g.name || 'Gym'} meta={inUse ? 'In use' : undefined} onBack={nav.back}>
      <Section>
        <TextField label="Name" value={g.name} onChange={(name) => change({ ...g, name })} />
        {!inUse && (
          <Button
            kind="solid"
            className="w-full"
            onClick={async () => {
              await setMeta('gymId', id);
              toast(`Using ${g.name} from now on.`);
            }}
          >
            Use this gym
          </Button>
        )}
      </Section>
      <GymForm gym={g} onChange={change} />
      {stored.count > 1 && (
        <div className="pt-4">
          <Button
            kind="outline"
            className="w-full"
            onClick={async () => {
              if (!(await ask({ title: `Delete ${g.name}?`, text: 'Past sessions keep their sets.', action: 'Delete', danger: true }))) return;
              await db.equipmentProfiles.delete(id);
              if ((await getMeta('gymId', null)) === id) await setMeta('gymId', ((await db.equipmentProfiles.toCollection().first()) as unknown as Gym).id);
              nav.back();
            }}
          >
            Delete this gym
          </Button>
        </div>
      )}
    </Screen>
  );
}
