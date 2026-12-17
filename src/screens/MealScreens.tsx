import { useState } from 'react';
import { ScanLine } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { FoodFlow, per100Line, PrepTag, type FoodTarget } from '../components/FoodFlow';
import { numbers, PotSheet } from '../components/FoodSheets';
import { NumberField, Seg, TextField, TimeField } from '../components/inputs';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { Box, Button, Empty, RowButton, Screen, Section, Skeleton } from '../components/ui';
import { mealAt, mealNumbers, type Anchor, type MealItem, type SavedMeal, type UsualMeal } from '../engine/food';
import { portionOf, regram, scaleItems, type Per100 } from '../engine/foods';
import { TEMPLATES } from '../engine/templates';
import { ANCHORS_MAX, ANCHORS_MIN, SNACK_SHARE } from '../engine/tuning';
import { blsByCode } from '../lib/catalog';
import { dayKey } from '../lib/day';
import { db, newId, setMeta } from '../lib/db';
import { anchors as getAnchors, deleteEntry, logSaved, saveAnchors, saveMeal, saveUsual, savedMeals, usualMeals } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { fmtNum } from '../lib/num';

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
        <Button kind="outline" className="w-full" onClick={() => change([...list, { id: newId(), name: 'Snack', time: '21:00', share: SNACK_SHARE, main: false }])}>
          Add a meal time
        </Button>
      )}
    </Screen>
  );
}

/** §6.2, §6.3 my meals: usual meals, saved meals, and dishes I cook to start from. */
export function MealsScreen({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => ({ usuals: await usualMeals(), saved: await savedMeals(), anchors: await getAnchors() }), []);
  if (!data) return <Screen title="My meals" onBack={nav.back}><Skeleton /></Screen>;
  const { usuals, saved, anchors } = data;
  const names = new Set(saved.map((m) => m.name.toLowerCase()));
  const templates = TEMPLATES.map((t, i) => ({ ...t, i })).filter((t) => !names.has(t.name.toLowerCase()));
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
            <p>Build one here while you cook, or save any logged entry with “Save as my meal”. Then it’s three taps.</p>
          </Empty>
        )}
        <div>
          {[...saved].sort((a, b) => a.name.localeCompare(b.name)).map((m) => (
            <RowButton
              key={m.id}
              title={m.name}
              detail={m.template ? 'Amounts still to fill in' : `${m.pot ? `pot${m.pot.servings ? ` for ${m.pot.servings}` : ''} · ` : ''}${numbers(mealNumbers(m.items))}`}
              onClick={() => nav.open('meal', { id: m.id })}
            />
          ))}
        </div>
        <Button kind="outline" className="w-full" onClick={() => nav.open('meal', { id: 'new' })}>
          Build a new meal
        </Button>
      </Section>
      {templates.length > 0 && (
        <Section label="Dishes you cook" right="fill in the amounts">
          <div>
            {templates.map((t) => (
              <RowButton key={t.i} title={t.name} detail={t.items.map((x) => x.name).join(', ')} onClick={() => nav.open('meal', { id: 'new', template: String(t.i) })} />
            ))}
          </div>
        </Section>
      )}
    </Screen>
  );
}

interface Draft {
  name: string;
  items: MealItem[];
  /** A pot I cook for two or three and eat a share of. */
  pot?: { servings?: number; potG?: number; usualShare?: number };
}

const draftKey = (id: string, usual?: string, template?: string) => `rack.mealDraft:${id}:${usual ?? ''}:${template ?? ''}`;

/** §10.4: half-finished input survives switching apps, even if Android closes Rack. */
function useDraft(key: string): [Draft | null, (d: Draft | null) => void] {
  const [d, setD] = useState<Draft | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null') as Draft | null;
    } catch {
      return null;
    }
  });
  const set = (next: Draft | null) => {
    setD(next);
    if (next) localStorage.setItem(key, JSON.stringify(next));
    else localStorage.removeItem(key);
  };
  return [d, set];
}

/** An empty dish to fill in: the ingredients from the food database, the amounts left blank. */
async function fromTemplate(i: number): Promise<Draft> {
  const t = TEMPLATES[i];
  const items: MealItem[] = [];
  for (const x of t.items) {
    const food = x.code ? await blsByCode(x.code) : undefined;
    items.push({ name: x.name, ...(food ? { foodId: food.id, per100: { kcal: food.per100.kcal, protein: food.per100.protein, carbs: food.per100.carbs, fat: food.per100.fat } } : {}), ...(x.prep ? { prep: x.prep } : {}) });
  }
  return { name: t.name, items, pot: { servings: 2 } };
}

const itemLine = (i: MealItem) => (i.kcal === undefined && i.protein === undefined ? (i.per100 ? 'type the grams' : 'no numbers') : numbers(i));

/**
 * §6.3 the meal builder: scan or search each ingredient and type the grams (the camera is ready
 * for the next scan straight away), or type numbers. A pot gets servings or its weight, and
 * each time I log my share. Usual meals and saved meals are built the same way.
 */
export function MealScreen({ nav, id, usual, template }: { nav: Nav; id: string; usual?: string; template?: string }) {
  const [anchor, weekendFlag] = (usual ?? '').split(':');
  const stored = useLiveQuery(async () => {
    if (id === 'new') return null;
    return ((usual ? await db.usualMeals.get(id) : await db.meals.get(id)) as unknown as UsualMeal | SavedMeal | undefined) ?? null;
  }, [id]);
  const anchorsList = useLiveQuery(getAnchors, []);
  const fresh = useLiveQuery(async () => (template !== undefined ? fromTemplate(Number(template)) : null), [template]);
  const [draft, setDraft] = useDraft(draftKey(id, usual, template));
  const [restored] = useState(() => !!readDraft(draftKey(id, usual, template)));
  const [flow, setFlow] = useState<null | { start: 'search' | 'scan'; swap?: number }>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [scale, setScale] = useState(false);
  const [potLog, setPotLog] = useState<SavedMeal | null>(null);
  const [scaleTotal, setScaleTotal] = useState<number | undefined>(undefined);
  if (stored === undefined || !anchorsList || fresh === undefined) return <Screen title="Meal" onBack={nav.back}><Skeleton /></Screen>;
  const a = anchorsList.find((x) => x.id === anchor);
  const saved = stored && !usual ? (stored as SavedMeal) : null;
  const base: Draft = stored ? { name: stored.name, items: stored.items, pot: saved?.pot } : (fresh ?? { name: usual ? `Usual ${a?.name.toLowerCase() ?? 'meal'}` : '', items: [] });
  const cur = draft ?? base;
  const change = (p: Partial<Draft>) => setDraft({ ...cur, ...p });
  const items = cur.items.filter((i) => i.name.trim() || i.kcal !== undefined);
  const total = mealNumbers(items);
  const unfinished = items.some((i) => i.kcal === undefined && i.protein === undefined);
  const leave = () => {
    setDraft(null);
    nav.back();
  };

  const save = async (): Promise<SavedMeal | undefined> => {
    const clean = items.map((i) => ({ ...i, name: i.name.trim() || 'Item' }));
    if (usual) {
      const u: UsualMeal = { id: stored?.id ?? newId(), anchor, weekend: weekendFlag === 'weekend', name: cur.name.trim() || 'Usual', items: clean };
      await saveUsual(u);
      await setMeta('usualAsked', true);
      return undefined;
    }
    const m: SavedMeal = { id: saved?.id ?? newId(), name: cur.name.trim() || 'My meal', items: clean, uses: saved?.uses ?? {}, lastUsed: saved?.lastUsed, ...(cur.pot ? { pot: cur.pot } : {}), ...(unfinished ? { template: true } : {}) };
    await saveMeal(m);
    return m;
  };

  const itemTarget = (swap?: number): FoodTarget => ({
    kind: 'item',
    scanNext: swap === undefined,
    presetG: swap !== undefined ? cur.items[swap].grams : undefined,
    scaleTotal,
    onScaleTotal: setScaleTotal,
    onItem: (it) => {
      // Read the latest draft: several items can arrive while the sheet stays open.
      const now = readDraft(draftKey(id, usual, template)) ?? cur;
      if (swap !== undefined) setDraft({ ...now, items: now.items.map((x, j) => (j === swap ? it : x)) });
      else setDraft({ ...now, items: [...now.items, it] });
    },
  });

  return (
    <Screen title={cur.name || (usual ? 'Usual meal' : 'New meal')} meta={usual ? `${a?.name ?? ''}${weekendFlag ? ', Saturday and Sunday' : ''}` : cur.pot ? 'Cooking a pot' : 'Saved meal'} onBack={nav.back}>
      {draft && (restored || stored) && (
        <Section>
          <Box>
            {restored && !stored ? 'Your unsaved meal from before.' : 'Changes not saved yet.'}{' '}
            <button className="font-semibold underline underline-offset-4" onClick={() => setDraft(null)}>
              Throw them away
            </button>
          </Box>
        </Section>
      )}
      <Section>
        <TextField label="Name" placeholder={usual ? 'Oats with berries' : 'Salmon rice'} value={cur.name} onChange={(name) => change({ name })} />
      </Section>
      <Section label="What’s in it" right={cur.items.length ? `${cur.items.length} ${cur.items.length === 1 ? 'item' : 'items'}` : undefined}>
        {!cur.items.length && <p className="text-[15px] leading-snug text-ink-soft">Scan each pack as it goes in and type the grams. The camera is ready for the next one straight away. Loose things come from search.</p>}
        <div>
          {cur.items.map((it, k) => (
            <button key={k} onClick={() => setEditing(k)} className="block min-h-12 w-full border-t border-rule py-2 text-left first:border-t-0 active:bg-fill">
              <span className="block text-[16.5px] leading-snug">
                {it.name || 'Item'}
                <PrepTag prep={it.prep} />
              </span>
              <span className={`block font-mono text-[13px] ${it.kcal === undefined && it.protein === undefined ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
                {it.grams !== undefined ? `${fmtNum(it.grams)} g · ` : ''}
                {itemLine(it)}
              </span>
            </button>
          ))}
        </div>
        {(total.kcal !== undefined || total.protein !== undefined) && (
          <p className="border-t-[1.5px] border-ink pt-2 font-mono text-[14.5px] font-medium">
            {cur.pot ? 'Whole pot' : 'Together'}: {numbers(total)}
            {unfinished ? ' so far' : ''}
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Button kind="solid" onClick={() => setFlow({ start: 'scan' })}>
            <ScanLine size={18} strokeWidth={1.8} aria-hidden /> Scan
          </Button>
          <Button kind="outline" onClick={() => setFlow({ start: 'search' })}>
            Search
          </Button>
          <Button
            kind="outline"
            onClick={() => {
              change({ items: [...cur.items, { name: '' }] });
              setEditing(cur.items.length);
            }}
          >
            Type
          </Button>
        </div>
        {scaleTotal !== undefined && <p className="font-mono text-[13px] text-ink-soft">Kitchen scale last showed {fmtNum(scaleTotal)} g</p>}
      </Section>
      {!usual && (
        <Section label="Who eats it">
          <Seg
            options={[
              { value: 0, label: 'Just me' },
              { value: 1, label: 'A pot I share' },
            ]}
            value={cur.pot ? 1 : 0}
            onChange={(v) => change({ pot: v ? { servings: cur.pot?.servings ?? 2, potG: cur.pot?.potG, usualShare: cur.pot?.usualShare } : undefined })}
          />
          {cur.pot && (
            <>
              <div className="flex gap-4">
                <NumberField stack className="flex-1" label="Servings" unit="in the pot" decimal={false} value={cur.pot.servings} onChange={(servings) => change({ pot: { ...cur.pot, servings } })} />
                <NumberField stack className="flex-1" label="Finished pot" unit="g, if weighed" decimal={false} value={cur.pot.potG} onChange={(potG) => change({ pot: { ...cur.pot, potG } })} />
              </div>
              <p className="text-[14px] leading-snug text-ink-soft">
                The items are the whole pot. Each time, you log your portion: a share, servings, or the grams on your plate. {cur.pot.servings && total.kcal !== undefined ? `One serving is ${numbers(portionOf(total, 1 / cur.pot.servings))}.` : ''}
              </p>
            </>
          )}
        </Section>
      )}
      {saved && !draft && (
        <Section label="Change it">
          <div className="grid grid-cols-3 gap-2">
            <Button
              kind="outline"
              onClick={async () => {
                const copy: SavedMeal = { ...saved, id: newId(), name: `${saved.name} (copy)`, uses: {}, lastUsed: undefined };
                await saveMeal(copy);
                toast('Copied. This is the copy.');
                nav.replace('meal', { id: copy.id });
              }}
            >
              Duplicate
            </Button>
            <Button kind="outline" onClick={() => setScale(true)}>
              Scale
            </Button>
            <Button
              kind="outline"
              onClick={async () => {
                if (!(await ask({ title: `Delete ${saved.name}?`, text: 'Meals already logged keep their numbers.', action: 'Delete', danger: true }))) return;
                await db.meals.delete(saved.id);
                leave();
              }}
            >
              Delete
            </Button>
          </div>
          <p className="text-[14px] text-ink-soft">To swap one ingredient, tap it.</p>
        </Section>
      )}
      <div className="flex gap-2 pt-3">
        {usual && stored && (
          <Button
            kind="outline"
            className="flex-1"
            onClick={async () => {
              if (!(await ask({ title: `Delete ${stored.name}?`, text: 'Meals already logged keep their numbers.', action: 'Delete', danger: true }))) return;
              await db.usualMeals.delete(stored.id);
              leave();
            }}
          >
            Delete
          </Button>
        )}
        <Button
          big
          kind={!draft && stored ? 'outline' : 'primary'}
          className="flex-[2]"
          disabled={!items.length || (!draft && !!stored)}
          onClick={async () => {
            const m = await save();
            setDraft(null);
            toast(unfinished ? 'Saved. Fill in the rest when you know the amounts.' : stored ? 'Saved. Already logged meals keep their numbers.' : 'Saved to your meals.', 2500);
            if (m?.pot && !unfinished && !stored) setPotLog(m);
            else nav.back();
          }}
        >
          {!draft && stored ? 'Saved' : 'Save'}
        </Button>
      </div>

      {flow && (
        <FoodFlow
          start={flow.start}
          target={itemTarget(flow.swap)}
          onClose={() => setFlow(null)}
        />
      )}
      {editing !== null && cur.items[editing] && (
        <ItemSheet
          item={cur.items[editing]}
          onChange={(it) => change({ items: cur.items.map((x, j) => (j === editing ? it : x)) })}
          onRemove={() => {
            change({ items: cur.items.filter((_, j) => j !== editing) });
            setEditing(null);
          }}
          onSwap={() => {
            setFlow({ start: 'search', swap: editing });
            setEditing(null);
          }}
          onClose={() => {
            if (!cur.items[editing].name.trim() && cur.items[editing].kcal === undefined) change({ items: cur.items.filter((_, j) => j !== editing) });
            setEditing(null);
          }}
        />
      )}
      {scale && (
        <ScaleSheet
          onScale={(k) => {
            change({ items: scaleItems(cur.items, k), pot: cur.pot?.potG ? { ...cur.pot, potG: Math.round(cur.pot.potG * k) } : cur.pot });
            setScale(false);
            toast(`Everything × ${fmtNum(k, 2)}. Save to keep it.`);
          }}
          onClose={() => setScale(false)}
        />
      )}
      {potLog && (
        <PotSheet
          m={potLog}
          onClose={() => nav.back()}
          onLog={async (share) => {
            const meal = mealAt(anchorsList, new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
            const e = await logSaved(potLog, meal, dayKey(), { share });
            lightTap();
            toast(`${e.name} logged.`, { undo: () => deleteEntry(e.id) });
            nav.back();
          }}
        />
      )}
    </Screen>
  );
}

function readDraft(key: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Draft | null;
  } catch {
    return null;
  }
}

/** One ingredient: grams (numbers follow), or typed numbers. Swap keeps the grams. */
function ItemSheet({ item, onChange, onRemove, onSwap, onClose }: { item: MealItem; onChange: (i: MealItem) => void; onRemove: () => void; onSwap: () => void; onClose: () => void }) {
  const fromFood = !!item.per100;
  return (
    <Sheet title={item.name || 'Item'} onClose={onClose}>
      {fromFood ? (
        <>
          <p className="-mt-2 text-[14px] text-ink-soft">
            {item.prep && <PrepTag prep={item.prep} />} {per100Line(item.per100 as Per100)}
          </p>
          <NumberField label="Amount" unit="g" decimal={false} autoFocus={item.grams === undefined} value={item.grams} onChange={(g) => onChange(g ? regram(item, g) : { ...item, grams: undefined, kcal: undefined, protein: undefined, carbs: undefined, fat: undefined })} />
          <p className="font-mono text-[14px]">{item.grams ? numbers(item) : 'Type the grams.'}</p>
        </>
      ) : (
        <>
          <TextField label="Name" placeholder="Kimchi" value={item.name} onChange={(name) => onChange({ ...item, name })} />
          <div className="flex gap-4">
            <NumberField stack className="flex-1" label="Calories" decimal={false} unit="kcal" value={item.kcal} onChange={(kcal) => onChange({ ...item, kcal })} />
            <NumberField stack className="flex-1" label="Protein" unit="g" value={item.protein} onChange={(protein) => onChange({ ...item, protein })} />
          </div>
          <NumberField label="Amount, optional" unit="g" decimal={false} value={item.grams} onChange={(grams) => onChange({ ...item, grams })} />
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button kind="outline" onClick={onSwap}>
          Swap
        </Button>
        <Button kind="outline" onClick={onRemove}>
          Remove
        </Button>
      </div>
      <Button kind="solid" className="w-full" onClick={onClose}>
        Done
      </Button>
    </Sheet>
  );
}

/** §6.3 scale a meal up or down: every amount and number follows. */
function ScaleSheet({ onScale, onClose }: { onScale: (k: number) => void; onClose: () => void }) {
  const [k, setK] = useState<number | undefined>(undefined);
  return (
    <Sheet title="Scale it" onClose={onClose}>
      <div className="grid grid-cols-4 gap-2">
        {[0.5, 0.75, 1.5, 2].map((x) => (
          <Button key={x} kind="outline" onClick={() => onScale(x)}>
            × {fmtNum(x, 2)}
          </Button>
        ))}
      </div>
      <NumberField label="Or by" unit="×" value={k} onChange={setK} />
      <Button kind="solid" className="w-full" disabled={!k || k <= 0} onClick={() => k && onScale(k)}>
        Scale
      </Button>
    </Sheet>
  );
}
