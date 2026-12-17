import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ScanLine, Search } from 'lucide-react';
import { BETWEEN, dayStatus, mealNumbers, reallyFood, roughGuess, sortSaved, totals, usualFor, type Anchor, type Entry, type MealItem, type PlateSize, type ProteinLevel, type SavedMeal, type UsualMeal } from '../engine/food';
import { forAmount, portionOf, portionShare, regram } from '../engine/foods';
import { PLAN_AHEAD_MIN, REALLY_KCAL, REALLY_PROTEIN_G } from '../engine/tuning';
import { addEntry, anchors as getAnchors, confirmPlanned, copyEntries, deleteEntry, entriesOn, getFood, logSaved, logUsual, mark, saveEntry, saveMeal, savedMeals, usualMeals } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { addDays, dayKey } from '../lib/day';
import { FoodFlow } from './FoodFlow';
import { newId } from '../lib/db';
import { ask } from './Confirm';
import { NumberField, Seg, TextField } from './inputs';
import { fmtNum } from '../lib/num';
import { Sheet } from './Sheet';
import { toast } from './Toast';
import { Button } from './ui';

/** Everything about one day's food, live. */
export function useFoodDay(day: string) {
  return useLiveQuery(async () => {
    const [a, entries, usuals, saved] = await Promise.all([getAnchors(), entriesOn(day), usualMeals(), savedMeals()]);
    const sorted = [...a].sort((x, y) => (x.time < y.time ? -1 : 1));
    return { anchors: sorted, entries, usuals, saved, ...dayStatus(sorted, entries) };
  }, [day]);
}

export const mealName = (anchors: Anchor[], id: string) => (id === BETWEEN ? 'Between meals' : (anchors.find((a) => a.id === id)?.name ?? id));

/** "~650 kcal · 30 g protein", "520 kcal", or "no numbers". The "~" marks an estimate (§6.2). */
export function numbers(n: { kcal?: number; protein?: number; estimate?: boolean }) {
  const parts = [n.kcal !== undefined ? `${fmtNum(n.kcal)} kcal` : '', n.protein !== undefined ? `${fmtNum(n.protein)} g protein` : ''].filter(Boolean);
  return parts.length ? `${n.estimate ? '~' : ''}${parts.join(' · ')}` : 'no numbers';
}

const checkReally = async (kcal?: number, protein?: number) =>
  !reallyFood(kcal, protein, { kcal: REALLY_KCAL, protein: REALLY_PROTEIN_G }) ||
  ask({ title: 'Really?', text: `${numbers({ kcal, protein })} for one entry. Typo?`, action: 'Yes, save it', cancel: 'Change it' });

const ROUGH_SIZES: { value: PlateSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'normal', label: 'Normal' },
  { value: 'big', label: 'Big' },
];
const ROUGH_PROTEIN: { value: ProteinLevel; label: string }[] = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
];

type Panel = 'mine' | 'rough' | 'numbers';

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const nowMins = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

/**
 * §6.2 the + sheet: the meal is picked from the time of day and one tap changes it. Scan and
 * search first, then my meals (sorted by what I usually eat at this meal, with "same as
 * yesterday"), a rough guess in one tap, or plain numbers. A meal later today is planned
 * (confirmed with one tap after eating), unless I say it's eaten.
 */
export function AddSheet({ day, meal: start, onClose, scan }: { day: string; meal: string; onClose: () => void; scan?: boolean }) {
  const f = useFoodDay(day);
  const [meal, setMeal] = useState(start);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [flow, setFlow] = useState<'search' | 'scan' | null>(scan ? 'scan' : null);
  const [potFor, setPotFor] = useState<SavedMeal | null>(null);
  const [planned, setPlanned] = useState<boolean | null>(null);
  const [n, setN] = useState<{ name: string; kcal?: number; protein?: number }>({ name: '' });
  const same = useLiveQuery(async () => {
    const out: { label: string; entries: Entry[] }[] = [];
    for (const [back, label] of [
      [1, 'Same as yesterday'],
      [7, `Same as last ${WEEKDAY.format(new Date(`${addDays(day, -7)}T12:00`))}`],
    ] as const) {
      const es = (await entriesOn(addDays(day, -back))).filter((e) => e.meal === meal && e.kind === 'food' && !e.planned);
      if (es.length && !out.some((o) => o.entries.map((e) => e.name).join() === es.map((e) => e.name).join())) out.push({ label, entries: es });
    }
    return out;
  }, [day, meal]);
  if (!f) return null;
  const usual = usualFor(f.usuals, meal, day);
  const saved = sortSaved(f.saved, meal);
  const p: Panel = panel ?? (saved.length || same?.length ? 'mine' : 'rough');
  const anchor = f.anchors.find((a) => a.id === meal);
  const isMain = anchor?.main;
  const logged = f.entries.some((e) => e.meal === meal && e.kind === 'food' && !e.planned);
  const later = day === dayKey() && !!anchor && mins(anchor.time) - nowMins() > PLAN_AHEAD_MIN;
  const plan = planned ?? later;
  const name = mealName(f.anchors, meal);
  const done = (text: string, undo?: () => void) => {
    lightTap();
    toast(text, undo ? { undo } : undefined);
    onClose();
  };
  const logMeal = async (m: SavedMeal) => {
    if (m.pot) return setPotFor(m);
    const e = await logSaved(m, meal, day, { planned: plan });
    done(`${m.name} ${plan ? 'planned' : 'logged'}.`, () => void deleteEntry(e.id));
  };

  if (flow)
    return <FoodFlow start={flow} target={{ kind: 'log', day, meal, mealName: name, planned: plan }} onClose={() => setFlow(null)} onFinished={onClose} onMeal={(m) => (setFlow(null), void logMeal(m))} />;
  if (potFor) return <PotSheet m={potFor} onClose={() => setPotFor(null)} onLog={async (share) => {
    const e = await logSaved(potFor, meal, day, { share, planned: plan });
    done(`${e.name} ${plan ? 'planned' : 'logged'}.`, () => void deleteEntry(e.id));
  }} />;

  return (
    <Sheet title={`${plan ? 'Plan' : 'Add to'} ${name.toLowerCase()}`} onClose={onClose}>
      <div className="-mx-[18px] overflow-x-auto px-[18px]">
        <Seg fit options={[...f.anchors.map((a) => ({ value: a.id, label: a.name })), { value: BETWEEN, label: 'Between' }]} value={meal} onChange={setMeal} />
      </div>
      {day !== dayKey() && <p className="label text-ink-soft">For {day}</p>}
      {day === dayKey() && meal !== BETWEEN && (later || planned !== null) && (
        <Seg
          options={[
            { value: 0, label: 'Eaten' },
            { value: 1, label: 'Plan it for later' },
          ]}
          value={plan ? 1 : 0}
          onChange={(v) => setPlanned(!!v)}
        />
      )}
      {usual && (
        <div className="flex items-center gap-3 border-y border-rule py-2">
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-medium">{usual.name}</span>
            <span className="font-mono text-[13px] text-ink-soft">your usual · {numbers(mealNumbers(usual.items))}</span>
          </span>
          <Button kind="solid" onClick={async () => (await logUsual(usual, day, usual.items, plan), done(`${usual.name} ${plan ? 'planned' : 'logged'}.`))}>
            {plan ? 'Plan it' : 'Ate it'}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button kind="outline" onClick={() => setFlow('scan')}>
          <ScanLine size={18} strokeWidth={1.8} /> Scan
        </Button>
        <Button kind="outline" onClick={() => setFlow('search')}>
          <Search size={18} strokeWidth={1.8} /> Search
        </Button>
      </div>
      <Seg
        options={[
          { value: 'mine', label: 'My meals' },
          { value: 'rough', label: 'Rough guess' },
          { value: 'numbers', label: 'Numbers' },
        ]}
        value={p}
        onChange={setPanel}
      />
      {p === 'mine' && (
        <div>
          {same?.map((o) => (
            <button
              key={o.label}
              onClick={async () => {
                const copies = await copyEntries(o.entries, day, meal);
                if (plan) for (const c of copies) await saveEntry({ ...c, planned: true });
                done(`${o.label.replace('Same as', 'Copied from')}.`, () => void Promise.all(copies.map((c) => deleteEntry(c.id))));
              }}
              className="flex min-h-14 w-full items-center gap-3 border-b border-rule py-2 text-left active:bg-fill"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[17px]">{o.label}</span>
                <span className="block truncate font-mono text-[13px] text-ink-soft">
                  {o.entries.map((e) => e.name ?? 'food').join(', ')} · {numbers(totals(o.entries))}
                </span>
              </span>
              <span className="label text-[11px]">Copy</span>
            </button>
          ))}
          {saved.map((m) => (
            <button key={m.id} onClick={() => void logMeal(m)} className="flex min-h-14 w-full items-center gap-3 border-b border-rule py-2 text-left active:bg-fill">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px]">{m.name}</span>
                <span className="font-mono text-[13px] text-ink-soft">{m.pot ? `pot · your share ${Math.round((m.pot.usualShare ?? 1) * 100)} % · ${numbers(portionOf(mealNumbers(m.items), m.pot.usualShare ?? 1))}` : numbers(mealNumbers(m.items))}</span>
              </span>
              <span className="label text-[11px]">{plan ? 'Plan' : 'Log'}</span>
            </button>
          ))}
          {!saved.length && !same?.length && <p className="text-[15px] text-ink-soft">No saved meals yet. Any logged meal can be saved from its entry, or build one under My meals.</p>}
        </div>
      )}
      {p === 'rough' && (
        <div className="space-y-1.5">
          <p className="text-[14px] text-ink-soft">How big was the plate, and how much protein? Marked as an estimate.</p>
          <div className="grid grid-cols-[64px_1fr_1fr_1fr] gap-1">
            <span />
            {ROUGH_PROTEIN.map((pr) => (
              <span key={pr.value} className="label text-center text-[10.5px] text-ink-soft">
                {pr.label} protein
              </span>
            ))}
            {ROUGH_SIZES.map((sz) => (
              <RoughRow
                key={sz.value}
                size={sz}
                onPick={async (protein) => {
                  const g = roughGuess(sz.value, protein);
                  const e = await addEntry({ day, meal, kind: 'food', name: `${sz.label} plate, ${protein} protein`, ...g, estimate: true, source: 'rough', ...(plan ? { planned: true } : {}) });
                  done(`~${g.kcal} kcal ${plan ? 'planned' : 'logged'}.`, () => void deleteEntry(e.id));
                }}
              />
            ))}
          </div>
        </div>
      )}
      {p === 'numbers' && (
        <div className="space-y-2">
          <TextField label="What (optional)" placeholder="Kebab, coffee with milk …" value={n.name} onChange={(nm) => setN({ ...n, name: nm })} />
          <div className="flex gap-4">
            <NumberField stack className="flex-1" label="kcal" decimal={false} value={n.kcal} onChange={(kcal) => setN({ ...n, kcal })} />
            <NumberField stack className="flex-1" label="Protein" unit="g" value={n.protein} onChange={(protein) => setN({ ...n, protein })} />
          </div>
          <Button
            kind="solid"
            className="w-full"
            disabled={n.kcal === undefined && n.protein === undefined}
            onClick={async () => {
              if (!(await checkReally(n.kcal, n.protein))) return;
              const e = await addEntry({ day, meal, kind: 'food', name: n.name.trim() || undefined, kcal: n.kcal, protein: n.protein, source: 'numbers', ...(plan ? { planned: true } : {}) });
              done(plan ? 'Planned.' : 'Logged.', () => void deleteEntry(e.id));
            }}
          >
            {plan ? 'Plan' : 'Log'}
          </Button>
        </div>
      )}
      {isMain && !logged && !plan && (
        <Button kind="quiet" className="w-full" onClick={async () => (await mark(day, meal, 'skipped'), done(`${name} marked as skipped.`))}>
          Skipped {name.toLowerCase()}
        </Button>
      )}
    </Sheet>
  );
}

/** §6.3 my portion of a pot: the usual share first (one tap), or servings, or pot and plate weight. */
/** "694 kcal · 34 g", for buttons. */
const short = (n: { kcal?: number; protein?: number }) => [n.kcal !== undefined ? `${fmtNum(n.kcal)} kcal` : '', n.protein !== undefined ? `${Math.round(n.protein)} g` : ''].filter(Boolean).join(' · ');

export function PotSheet({ m, onClose, onLog }: { m: SavedMeal; onClose: () => void; onLog: (share: number) => void }) {
  const whole = mealNumbers(m.items);
  const usual = m.pot?.usualShare;
  const [kind, setKind] = useState<'share' | 'servings' | 'plate'>('share');
  const [pct, setPct] = useState<number | undefined>(usual ? Math.round(usual * 100) : undefined);
  const [servings, setServings] = useState<number | undefined>(m.pot?.servings);
  const [potG, setPotG] = useState<number | undefined>(m.pot?.potG);
  const [plateG, setPlateG] = useState<number | undefined>(undefined);
  const share =
    kind === 'share' ? (pct ? portionShare({ kind: 'share', share: pct / 100 }) : undefined) : kind === 'servings' ? (servings ? portionShare({ kind: 'servings', servings }) : undefined) : potG && plateG ? portionShare({ kind: 'plate', potG, plateG }) : undefined;
  return (
    <Sheet title={m.name} onClose={onClose}>
      <p className="-mt-2 font-mono text-[13.5px] text-ink-soft">whole pot · {numbers(whole)}</p>
      {usual && (
        <Button big kind="solid" className="w-full !justify-between" onClick={() => onLog(usual)}>
          <span className="whitespace-nowrap">Your usual {Math.round(usual * 100)}{'\u00a0'}%</span>
          <span className="font-normal whitespace-nowrap normal-case">{short(portionOf(whole, usual))}</span>
        </Button>
      )}
      <Seg
        options={[
          { value: 'share', label: 'Share' },
          { value: 'servings', label: 'Servings' },
          { value: 'plate', label: 'Weigh plate' },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'share' && <NumberField label="My share" unit="% of the pot" decimal={false} value={pct} onChange={setPct} />}
      {kind === 'servings' && <NumberField label="Servings" unit="in the pot" decimal={false} value={servings} onChange={setServings} />}
      {kind === 'plate' && (
        <div className="space-y-1">
          <NumberField label="Whole pot" unit="g" decimal={false} value={potG} onChange={setPotG} />
          <NumberField label="My plate" unit="g" decimal={false} value={plateG} onChange={setPlateG} />
        </div>
      )}
      <Button kind={usual ? 'outline' : 'solid'} className="w-full" disabled={!share} onClick={() => share && onLog(share)}>
        Log {share ? `${Math.round(share * 100)} % · ${numbers(portionOf(whole, share))}` : ''}
      </Button>
    </Sheet>
  );
}

function RoughRow({ size, onPick }: { size: { value: PlateSize; label: string }; onPick: (p: ProteinLevel) => void }) {
  return (
    <>
      <span className="label self-center text-[11px]">{size.label}</span>
      {ROUGH_PROTEIN.map((pr) => {
        const g = roughGuess(size.value, pr.value);
        return (
          <button key={pr.value} onClick={() => onPick(pr.value)} className="flex min-h-14 flex-col items-center justify-center border-[1.5px] border-ink font-mono active:bg-fill">
            <span className="text-[16px] font-medium">~{g.kcal}</span>
            <span className="text-[11px] text-ink-soft">{g.protein} g</span>
          </button>
        );
      })}
    </>
  );
}

/** §6.2: every entry can be edited, moved, copied or deleted, always with Undo. */
export function EntrySheet({ entry, anchors, onClose }: { entry: Entry; anchors: Anchor[]; onClose: () => void }) {
  const [e, setE] = useState(entry);
  const today = dayKey();
  const food = useLiveQuery(async () => (entry.foodId ? ((await getFood(entry.foodId)) ?? null) : null), [entry.foodId]);
  const regramTo = (g: number | undefined) => {
    if (!g) return setE({ ...e, grams: g });
    if (food) return setE({ ...e, grams: g, ...forAmount(food.per100, g) });
    const item = regram({ name: e.name ?? '', grams: e.grams, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat }, g);
    setE({ ...e, grams: g, kcal: item.kcal, protein: item.protein, carbs: item.carbs, fat: item.fat });
  };
  return (
    <Sheet title={entry.kind === 'food' ? (entry.name ?? 'Entry') : entry.kind === 'skipped' ? 'Skipped' : 'Don’t know'} onClose={onClose}>
      {entry.planned && (
        <Button
          big
          kind="solid"
          className="w-full"
          onClick={async () => {
            await confirmPlanned({ ...e, planned: true });
            lightTap();
            toast(`${e.name ?? 'Meal'} logged.`, { undo: () => void saveEntry(entry) });
            onClose();
          }}
        >
          Ate it
        </Button>
      )}
      {entry.kind === 'food' && (
        <>
          <TextField label="What" value={e.name ?? ''} onChange={(name) => setE({ ...e, name })} />
          {e.grams !== undefined && <NumberField label="Amount" unit={food?.unit ?? 'g'} decimal={false} value={e.grams} onChange={regramTo} />}
          <div className="flex gap-4">
            <NumberField stack className="flex-1" label="kcal" decimal={false} value={e.kcal} onChange={(kcal) => setE({ ...e, kcal })} />
            <NumberField stack className="flex-1" label="Protein" unit="g" value={e.protein} onChange={(protein) => setE({ ...e, protein })} />
          </div>
          <Seg
            options={[
              { value: 0, label: 'Exact' },
              { value: 1, label: '~ Estimate' },
            ]}
            value={e.estimate ? 1 : 0}
            onChange={(v) => setE({ ...e, estimate: !!v })}
          />
          {(e.carbs !== undefined || e.fat !== undefined) && (
            <p className="font-mono text-[13.5px] text-ink-soft">
              {[e.carbs !== undefined && `carbs ${fmtNum(e.carbs, 1)} g`, e.fat !== undefined && `fat ${fmtNum(e.fat, 1)} g`].filter(Boolean).join(' · ')}
            </p>
          )}
          {e.items && e.items.length > 1 && <p className="text-[14px] text-ink-soft">{e.items.map((i) => (i.grams ? `${i.name} ${i.grams} g` : i.name)).join(', ')}</p>}
        </>
      )}
      <div className="space-y-2">
        <div className="label">Meal</div>
        <div className="-mx-[18px] overflow-x-auto px-[18px]">
          <Seg fit options={[...anchors.map((a) => ({ value: a.id, label: a.name })), { value: BETWEEN, label: 'Between' }]} value={e.meal} onChange={(meal) => setE({ ...e, meal })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          kind="outline"
          onClick={async () => {
            await deleteEntry(entry.id);
            toast('Deleted.', { undo: () => void saveEntry(entry) });
            onClose();
          }}
        >
          Delete
        </Button>
        {entry.kind === 'food' && (
          <Button
            kind="outline"
            onClick={async () => {
              const copy = await addEntry({ ...e, id: undefined, at: undefined, day: today, source: 'copy' } as never);
              toast(entry.day === today ? 'Copied.' : 'Copied to today.', { undo: () => void deleteEntry(copy.id) });
              onClose();
            }}
          >
            {entry.day === today ? 'Copy' : 'Copy to today'}
          </Button>
        )}
        {entry.kind === 'food' && !entry.mealId && (
          <Button
            kind="outline"
            onClick={async () => {
              const m: SavedMeal = { id: newId(), name: e.name?.trim() || 'My meal', items: e.items ?? [{ name: e.name?.trim() || 'My meal', kcal: e.kcal, protein: e.protein }], uses: { [e.meal]: 1 }, lastUsed: Date.now() };
              await saveMeal(m);
              await saveEntry({ ...e, mealId: m.id });
              toast(`Saved as “${m.name}” in My meals.`);
              onClose();
            }}
          >
            Save as my meal
          </Button>
        )}
        <Button
          kind="solid"
          className={entry.kind === 'food' && !entry.mealId ? '' : 'col-span-2'}
          onClick={async () => {
            if (!(await checkReally(e.kcal, e.protein))) return;
            const old = entry;
            await saveEntry(e);
            toast(e.meal !== old.meal ? `Moved to ${mealName(anchors, e.meal).toLowerCase()}.` : 'Saved.', { undo: () => void saveEntry(old) });
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * §6.2 the usual meal, filled in: one tap on "Ate it" logs it; "Change" opens today's copy
 * without changing the saved version; "Skipped" is real information.
 */
export function UsualRow({ u, day, main, big }: { u: UsualMeal; day: string; main: boolean; big?: boolean }) {
  const [change, setChange] = useState(false);
  return (
    <div className="space-y-2">
      <p className="text-[17px] leading-snug">
        <b className="font-semibold">{u.name}</b>
        <span className="block font-mono text-[13.5px] text-ink-soft">your usual · {numbers(mealNumbers(u.items))}</span>
      </p>
      <div className="flex gap-2">
        <Button big={big} kind={big ? 'primary' : 'solid'} className="flex-[2]" onClick={async () => (lightTap(), await logUsual(u, day), toast(`${u.name} logged.`, { undo: async () => { const e = (await entriesOn(day)).filter((x) => x.mealId === u.id).pop(); if (e) await deleteEntry(e.id); } }))}>
          Ate it
        </Button>
        <Button big={big} kind="outline" className="flex-1" onClick={() => setChange(true)}>
          Change
        </Button>
        {main && (
          <Button big={big} kind="quiet" className="flex-1 !px-1" onClick={() => void mark(day, u.anchor, 'skipped').then(() => toast('Marked as skipped.'))}>
            Skipped
          </Button>
        )}
      </div>
      {change && <ChangeSheet u={u} day={day} onClose={() => setChange(false)} />}
    </div>
  );
}

/** "No banana today": a copy for today only. */
function ChangeSheet({ u, day, onClose }: { u: UsualMeal; day: string; onClose: () => void }) {
  const [items, setItems] = useState<(MealItem & { on: boolean })[]>(u.items.map((i) => ({ ...i, on: true })));
  const chosen = items.filter((i) => i.on).map(({ on: _on, ...i }) => i);
  return (
    <Sheet title={`${u.name}, today`} onClose={onClose}>
      <p className="text-[14px] text-ink-soft">Only today changes. Your usual stays as it is.</p>
      <div>
        {items.map((it, k) => (
          <div key={k} className="flex items-center gap-2 border-b border-rule py-1">
            <button aria-pressed={it.on} onClick={() => setItems(items.map((x, j) => (j === k ? { ...x, on: !x.on } : x)))} className="flex min-h-12 flex-1 items-center gap-3 text-left text-[16px]">
              <i className={`h-6 w-6 shrink-0 border-[1.5px] border-ink ${it.on ? 'bg-ink' : ''}`} aria-hidden />
              <span className={it.on ? '' : 'text-ink-soft line-through'}>{it.name}</span>
            </button>
            <NumberField className="w-28" decimal={false} unit="kcal" value={it.kcal} onChange={(kcal) => setItems(items.map((x, j) => (j === k ? { ...x, kcal } : x)))} />
          </div>
        ))}
      </div>
      <Button
        kind="solid"
        className="w-full"
        disabled={!chosen.length}
        onClick={async () => {
          await logUsual(u, day, chosen);
          lightTap();
          toast('Logged.');
          onClose();
        }}
      >
        Log {numbers(mealNumbers(chosen))}
      </Button>
    </Sheet>
  );
}

/** §6.2: the next morning, one card for yesterday's missing main meals: Add, Skipped, Don't know. */
export function MissingCard({ day, missing }: { day: string; missing: Anchor[] }) {
  const [add, setAdd] = useState<string | null>(null);
  const a = missing[0];
  return (
    <div className="space-y-2">
      <p className="text-[17px] leading-snug">
        Yesterday’s {missing.map((m) => m.name.toLowerCase()).join(' and ')} {missing.length > 1 ? 'are' : 'is'} missing.
        {missing.length > 1 && <span className="text-ink-soft"> First: {a.name.toLowerCase()}.</span>}
      </p>
      <div className="flex gap-2">
        <Button kind="solid" className="flex-1" onClick={() => setAdd(a.id)}>
          Add
        </Button>
        <Button kind="outline" className="flex-1" onClick={() => void mark(day, a.id, 'skipped')}>
          Skipped
        </Button>
        <Button kind="outline" className="flex-1 !px-1" onClick={() => void mark(day, a.id, 'unknown')}>
          Don’t know
        </Button>
      </div>
      {add && <AddSheet day={day} meal={add} onClose={() => setAdd(null)} />}
    </div>
  );
}
