import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { numbers } from '../components/FoodSheets';
import { NumberField, Seg, TextField, TimeField } from '../components/inputs';
import { toast } from '../components/Toast';
import { Button, Empty, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { mealNumbers, type Anchor, type MealItem, type SavedMeal, type UsualMeal } from '../engine/food';
import { ANCHORS_MAX, ANCHORS_MIN } from '../engine/tuning';
import { db, newId, setMeta } from '../lib/db';
import { anchors as getAnchors, saveAnchors, saveMeal, saveUsual, savedMeals, usualMeals } from '../lib/food';

/** §6.1: 3–5 meal anchors with a time and a share of the day. Breakfast, lunch and dinner are main meals. */
export function MealTimesScreen({ nav }: { nav: Nav }) {
  const stored = useLiveQuery(getAnchors, []);
  const [a, setA] = useState<Anchor[] | null>(null);
  if (!stored) return <Screen title="Meal times" onBack={nav.back}><Skeleton /></Screen>;
  const list = a ?? stored;
  const change = (next: Anchor[]) => {
    setA(next);
    void saveAnchors(next);
  };
  const total = Math.round(list.reduce((s, x) => s + x.share, 0) * 100);
  return (
    <Screen title="Meal times" subtitle="The Eat screen is built around these. A day is complete when every main meal is logged or skipped." onBack={nav.back}>
      {list.map((x, i) => (
        <Section key={x.id} label={x.name || 'Meal'} right={x.main ? 'main meal' : 'optional'}>
          <TextField label="Name" value={x.name} onChange={(name) => change(list.map((y, k) => (k === i ? { ...y, name } : y)))} />
          <div className="flex items-end gap-4">
            <TimeField stack className="flex-1" label="Time" value={x.time} onChange={(time) => change(list.map((y, k) => (k === i ? { ...y, time } : y)))} />
            <NumberField stack className="w-28" label="Share" unit="%" decimal={false} value={Math.round(x.share * 100)} onChange={(n) => n !== undefined && change(list.map((y, k) => (k === i ? { ...y, share: n / 100 } : y)))} />
          </div>
          <Seg
            options={[
              { value: 1, label: 'Main meal' },
              { value: 0, label: 'Optional' },
            ]}
            value={x.main ? 1 : 0}
            onChange={(v) => change(list.map((y, k) => (k === i ? { ...y, main: !!v } : y)))}
          />
          {list.length > ANCHORS_MIN && (
            <Button kind="quiet" className="w-full" onClick={() => change(list.filter((_, k) => k !== i))}>
              Remove {x.name.toLowerCase()}
            </Button>
          )}
        </Section>
      ))}
      <p className="py-2 text-[14px] text-ink-soft">
        Shares add up to {total}%{total !== 100 ? ', they’re scaled to 100% when targets arrive' : ''}. They split calories and protein once there are targets.
      </p>
      {list.length < ANCHORS_MAX && (
        <Button kind="outline" className="w-full" onClick={() => change([...list, { id: newId(), name: 'Snack', time: '21:00', share: 0.1, main: false }])}>
          Add a meal time
        </Button>
      )}
    </Screen>
  );
}

/** §6.2, §6.3 in Stage 1b: saved meals and usual meals, without the food database yet. */
export function MealsScreen({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => ({ usuals: await usualMeals(), saved: await savedMeals(), anchors: await getAnchors() }), []);
  if (!data) return <Screen title="My meals" onBack={nav.back}><Skeleton /></Screen>;
  const { usuals, saved, anchors } = data;
  return (
    <Screen title="My meals" onBack={nav.back}>
      <Section label="Usual meals" right="one tap to log">
        <div>
          {anchors.map((a) =>
            [false, true].map((weekend) => {
              const u = usuals.find((x) => x.anchor === a.id && x.weekend === weekend);
              if (!u && weekend && !usuals.some((x) => x.anchor === a.id)) return null;
              return (
                <RowButton
                  key={`${a.id}${weekend}`}
                  title={u ? u.name : `Usual ${a.name.toLowerCase()}${weekend ? ' at weekends' : ''}`}
                  detail={u ? `${a.name}${weekend ? ', Sat and Sun' : u && usuals.some((x) => x.anchor === a.id && x.weekend) ? ', Mon to Fri' : ''} · ${numbers(mealNumbers(u.items))}` : weekend ? 'Add a different one for Saturday and Sunday' : 'Not set'}
                  onClick={() => nav.open('meal', { id: u?.id ?? 'new', usual: `${a.id}${weekend ? ':weekend' : ''}` })}
                />
              );
            }),
          )}
        </div>
      </Section>
      <Section label="Saved meals">
        {!saved.length && (
          <Empty label="None yet" title="Meals you eat often">
            <p>Save one here, or from any logged entry with “Save as my meal”. Then it’s three taps.</p>
          </Empty>
        )}
        <div>
          {saved.map((m) => (
            <RowButton key={m.id} title={m.name} detail={numbers(mealNumbers(m.items))} onClick={() => nav.open('meal', { id: m.id })} />
          ))}
        </div>
        <Button kind="outline" className="w-full" onClick={() => nav.open('meal', { id: 'new' })}>
          New saved meal
        </Button>
      </Section>
    </Screen>
  );
}

/** One meal: a name and its items with kcal and protein. Usual meals and saved meals look the same. */
export function MealScreen({ nav, id, usual }: { nav: Nav; id: string; usual?: string }) {
  const [anchor, weekendFlag] = (usual ?? '').split(':');
  const stored = useLiveQuery(async () => {
    if (id === 'new') return null;
    return ((usual ? await db.usualMeals.get(id) : await db.meals.get(id)) as unknown as UsualMeal | SavedMeal | undefined) ?? null;
  }, [id]);
  const anchorsList = useLiveQuery(getAnchors, []);
  const [m, setM] = useState<{ name: string; items: MealItem[] } | null>(null);
  if (stored === undefined || !anchorsList) return <Screen title="Meal" onBack={nav.back}><Skeleton /></Screen>;
  const a = anchorsList.find((x) => x.id === anchor);
  const cur = m ?? (stored ? { name: stored.name, items: stored.items } : { name: usual ? `Usual ${a?.name.toLowerCase() ?? 'meal'}` : '', items: [{ name: '' }] });
  const setItem = (k: number, p: Partial<MealItem>) => setM({ ...cur, items: cur.items.map((x, j) => (j === k ? { ...x, ...p } : x)) });
  const items = cur.items.filter((i) => i.name.trim() || i.kcal !== undefined);
  const save = async () => {
    const clean = items.map((i) => ({ ...i, name: i.name.trim() || 'Item' }));
    if (usual) {
      const u: UsualMeal = { id: stored?.id ?? newId(), anchor, weekend: weekendFlag === 'weekend', name: cur.name.trim() || 'Usual', items: clean };
      await saveUsual(u);
      await setMeta('usualAsked', true);
    } else {
      const s = stored as SavedMeal | null;
      await saveMeal({ id: s?.id ?? newId(), name: cur.name.trim() || 'My meal', items: clean, uses: s?.uses ?? {}, lastUsed: s?.lastUsed });
    }
    toast('Saved. Already logged meals keep their numbers.');
    nav.back();
  };
  return (
    <Screen title={cur.name || (usual ? 'Usual meal' : 'New meal')} meta={usual ? `${a?.name ?? ''}${weekendFlag ? ', Saturday and Sunday' : ''}` : 'Saved meal'} onBack={nav.back}>
      <Section>
        <TextField label="Name" placeholder={usual ? 'Oats with berries' : 'Salmon rice'} value={cur.name} onChange={(name) => setM({ ...cur, name })} />
      </Section>
      <Section label="What’s in it" right={numbers(mealNumbers(items))}>
        {cur.items.map((it, k) => (
          <div key={k} className="space-y-1 border-t border-rule pt-2 first:border-t-0 first:pt-0">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <TextField placeholder="Oats 80 g" value={it.name} onChange={(name) => setItem(k, { name })} />
              </div>
              <button aria-label="Remove" onClick={() => setM({ ...cur, items: cur.items.filter((_, j) => j !== k) })} className="label min-h-12 px-2 text-[11px] text-ink-soft">
                Remove
              </button>
            </div>
            <div className="flex gap-4">
              <NumberField className="flex-1" decimal={false} unit="kcal" value={it.kcal} onChange={(kcal) => setItem(k, { kcal })} />
              <NumberField className="flex-1" unit="g protein" value={it.protein} onChange={(protein) => setItem(k, { protein })} />
            </div>
          </div>
        ))}
        <Button kind="outline" className="w-full" onClick={() => setM({ ...cur, items: [...cur.items, { name: '' }] })}>
          Add an item
        </Button>
        <p className="text-[13.5px] text-ink-soft">Numbers from the pack or a rough guess. Searching and scanning come in the next stage.</p>
      </Section>
      <div className="flex gap-2 pt-3">
        {stored && (
          <Button
            kind="outline"
            className="flex-1"
            onClick={async () => {
              if (!(await ask({ title: `Delete ${stored.name}?`, text: 'Meals already logged keep their numbers.', action: 'Delete', danger: true }))) return;
              await (usual ? db.usualMeals : db.meals).delete(stored.id);
              nav.back();
            }}
          >
            Delete
          </Button>
        )}
        <Button big className="flex-[2]" disabled={!items.length} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Screen>
  );
}
