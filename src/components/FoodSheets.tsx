import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BETWEEN, dayStatus, mealNumbers, reallyFood, roughGuess, sortSaved, usualFor, type Anchor, type Entry, type MealItem, type PlateSize, type ProteinLevel, type SavedMeal, type UsualMeal } from '../engine/food';
import { REALLY_KCAL, REALLY_PROTEIN_G } from '../engine/tuning';
import { addEntry, anchors as getAnchors, deleteEntry, entriesOn, logSaved, logUsual, mark, saveEntry, saveMeal, savedMeals, usualMeals } from '../lib/food';
import { lightTap } from '../lib/haptics';
import { dayKey } from '../lib/day';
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

/**
 * §6.2 the + sheet: the meal is picked from the time of day and one tap changes it. My meals
 * (sorted by what I usually eat at this meal), a rough guess in one tap, or plain numbers.
 */
export function AddSheet({ day, meal: start, onClose }: { day: string; meal: string; onClose: () => void }) {
  const f = useFoodDay(day);
  const [meal, setMeal] = useState(start);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [n, setN] = useState<{ name: string; kcal?: number; protein?: number }>({ name: '' });
  if (!f) return null;
  const usual = usualFor(f.usuals, meal, day);
  const saved = sortSaved(f.saved, meal);
  const p: Panel = panel ?? (saved.length ? 'mine' : 'rough');
  const isMain = f.anchors.find((a) => a.id === meal)?.main;
  const logged = f.entries.some((e) => e.meal === meal && e.kind === 'food');
  const done = (text: string) => {
    lightTap();
    toast(text);
    onClose();
  };

  return (
    <Sheet title={`Add to ${mealName(f.anchors, meal).toLowerCase()}`} onClose={onClose}>
      <div className="-mx-[18px] overflow-x-auto px-[18px]">
        <Seg
          fit
          options={[...f.anchors.map((a) => ({ value: a.id, label: a.name })), { value: BETWEEN, label: 'Between' }]}
          value={meal}
          onChange={setMeal}
        />
      </div>
      {day !== dayKey() && <p className="label text-ink-soft">For {day}</p>}
      {usual && (
        <div className="flex items-center gap-3 border-y border-rule py-2">
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-medium">{usual.name}</span>
            <span className="font-mono text-[13px] text-ink-soft">your usual · {numbers(mealNumbers(usual.items))}</span>
          </span>
          <Button kind="solid" onClick={async () => (await logUsual(usual, day), done(`${usual.name} logged.`))}>
            Ate it
          </Button>
        </div>
      )}
      <Seg
        options={[
          { value: 'mine', label: 'My meals' },
          { value: 'rough', label: 'Rough guess' },
          { value: 'numbers', label: 'Numbers' },
        ]}
        value={p}
        onChange={setPanel}
      />
      {p === 'mine' &&
        (saved.length ? (
          <div>
            {saved.map((m) => (
              <button key={m.id} onClick={async () => (await logSaved(m, meal, day), done(`${m.name} logged.`))} className="flex min-h-14 w-full items-center gap-3 border-b border-rule py-2 text-left active:bg-fill">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px]">{m.name}</span>
                  <span className="font-mono text-[13px] text-ink-soft">{numbers(mealNumbers(m.items))}</span>
                </span>
                <span className="label text-[11px]">Log</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[15px] text-ink-soft">No saved meals yet. Any logged meal can be saved from its entry, or build one under Settings, My meals.</p>
        ))}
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
            {ROUGH_SIZES.map((s) => (
              <RoughRow
                key={s.value}
                size={s}
                onPick={async (protein) => {
                  const g = roughGuess(s.value, protein);
                  await addEntry({ day, meal, kind: 'food', name: `${s.label} plate, ${protein} protein`, ...g, estimate: true, source: 'rough' });
                  done(`~${g.kcal} kcal logged.`);
                }}
              />
            ))}
          </div>
        </div>
      )}
      {p === 'numbers' && (
        <div className="space-y-2">
          <TextField label="What (optional)" placeholder="Kebab, coffee with milk …" value={n.name} onChange={(name) => setN({ ...n, name })} />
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
              await addEntry({ day, meal, kind: 'food', name: n.name.trim() || undefined, kcal: n.kcal, protein: n.protein, source: 'numbers' });
              done('Logged.');
            }}
          >
            Log
          </Button>
        </div>
      )}
      {isMain && !logged && (
        <Button kind="quiet" className="w-full" onClick={async () => (await mark(day, meal, 'skipped'), done(`${mealName(f.anchors, meal)} marked as skipped.`))}>
          Skipped {mealName(f.anchors, meal).toLowerCase()}
        </Button>
      )}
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
  return (
    <Sheet title={entry.kind === 'food' ? (entry.name ?? 'Entry') : entry.kind === 'skipped' ? 'Skipped' : 'Don’t know'} onClose={onClose}>
      {entry.kind === 'food' && (
        <>
          <TextField label="What" value={e.name ?? ''} onChange={(name) => setE({ ...e, name })} />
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
          {e.items && e.items.length > 1 && <p className="text-[14px] text-ink-soft">{e.items.map((i) => i.name).join(', ')}</p>}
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
