import { useState } from 'react';
import { Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Band, BandLevel, Dumbbells, Gym, PlatePair } from '../engine/types';
import { fmtKg } from '../lib/num';
import { NumberField, Seg, TextField } from './inputs';
import { Sheet } from './Sheet';
import { Button } from './ui';

/** Colours a plate or band can take: the usual competition colours, plus grey and white. */
export const SWATCHES = ['#f2c200', '#2b9a52', '#d9312b', '#2a62d4', '#1d1d1c', '#8a8a84', '#f4f4f1', '#7a3fb8', '#e87a1e'];

const Q = ({ label, children, col }: { label: string; children: React.ReactNode; col?: boolean }) => (
  <div className={`flex gap-2 border-t border-rule py-2 ${col ? 'flex-col' : 'items-center justify-between'}`}>
    <span className="label">{label}</span>
    {children}
  </div>
);

const yesNo = [
  { value: 1, label: 'Yes' },
  { value: 0, label: 'No' },
];

/**
 * §4 step 2: my gym. Everything is preset to my home gym, so I only correct what's different.
 * Plates are counted in pairs; each plate has the colour the plate drawing uses.
 */
export function GymForm({ gym, onChange }: { gym: Gym; onChange: (g: Gym) => void }) {
  const [edit, setEdit] = useState<null | 'bar' | 'plate' | 'dumbbells' | { band: number }>(null);
  const set = (p: Partial<Gym>) => onChange({ ...gym, ...p });
  // A plate at 0 pairs stays in the list, so it can come back with one tap.
  const setPlate = (i: number, p: Partial<PlatePair>) => set({ plates: gym.plates.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const nextColor = (c: string) => SWATCHES[(SWATCHES.indexOf(c) + 1) % SWATCHES.length];

  const db = gym.dumbbells;
  const dbText = db.kind === 'adjustable' ? `Adjustable, ${fmtKg(db.min)}–${fmtKg(db.max)} kg` : db.kind === 'fixed' ? `Pairs of ${db.weights.map(fmtKg).join(', ')} kg` : 'None';

  return (
    <div>
      <Q label="Cage, safety bars">
        <Seg className="w-36" options={yesNo} value={gym.safetyBars ? 1 : 0} onChange={(v) => set({ safetyBars: !!v })} />
      </Q>
      <Q label="Pull-up bar">
        <Seg className="w-36" options={yesNo} value={gym.pullupBar ? 1 : 0} onChange={(v) => set({ pullupBar: !!v })} />
      </Q>
      <Q label="Bench" col>
        <Seg
          options={[
            { value: 'none', label: 'None' },
            { value: 'flat', label: 'Flat' },
            { value: 'adjustable', label: 'Adjustable' },
          ]}
          value={gym.bench}
          onChange={(v) => set({ bench: v })}
        />
      </Q>
      <Q label="Barbell">
        <button onClick={() => setEdit('bar')} className="flex min-h-12 items-center gap-2 text-[15px] active:bg-fill">
          <b className="font-mono font-semibold">{gym.barbell ? `${fmtKg(gym.bar)} kg` : 'None'}</b>
          <Pencil size={16} strokeWidth={1.6} />
        </button>
      </Q>
      {gym.barbell && (
        <Q label="Plates" col>
          <div className="label -mt-1 flex justify-end text-[12px] font-medium tracking-normal text-ink-soft normal-case">kg · pairs</div>
          <div className="grid grid-cols-2 gap-1.5">
            {gym.plates.map((p, i) => (
              <div key={i} className="flex min-h-12 items-center gap-2 border border-rule py-[3px] pr-[3px] pl-2">
                <button
                  aria-label={`Colour of the ${fmtKg(p.kg)} kg plate`}
                  onClick={() => setPlate(i, { color: nextColor(p.color) })}
                  className="flex h-11 w-5 shrink-0 items-center justify-center"
                >
                  <i className="w-2 border border-ink" style={{ background: p.color, height: Math.max(12, Math.min(31, p.kg * 2)) }} />
                </button>
                <b className="flex-1 font-mono text-[16px] font-semibold">{fmtKg(p.kg)}</b>
                <span className="flex items-center gap-1">
                  <button aria-label={`One pair fewer of ${fmtKg(p.kg)} kg`} onClick={() => setPlate(i, { pairs: Math.max(0, p.pairs - 1) })} className="flex h-10 w-10 items-center justify-center bg-fill active:brightness-95">
                    <Minus size={18} strokeWidth={1.8} />
                  </button>
                  <u className="min-w-4 text-center font-mono text-[16px] font-semibold no-underline">{p.pairs}</u>
                  <button aria-label={`One pair more of ${fmtKg(p.kg)} kg`} onClick={() => setPlate(i, { pairs: p.pairs + 1 })} className="flex h-10 w-10 items-center justify-center bg-fill active:brightness-95">
                    <Plus size={18} strokeWidth={1.8} />
                  </button>
                </span>
              </div>
            ))}
            <button onClick={() => setEdit('plate')} className="label min-h-12 border border-dashed border-ink-soft text-ink-soft active:bg-fill">
              + Other plate
            </button>
          </div>
          <p className="text-[14px] text-ink-soft">Tap a colour to change it. The plate drawing on the workout screen uses it.</p>
        </Q>
      )}
      <Q label="Dumbbells">
        <button onClick={() => setEdit('dumbbells')} className="flex min-h-12 items-center gap-2 text-right text-[15px] active:bg-fill">
          {dbText}
          <Pencil size={16} strokeWidth={1.6} className="shrink-0" />
        </button>
      </Q>
      <Q label="Bands" col>
        {gym.bands.map((b, i) => (
          <button key={b.id} onClick={() => setEdit({ band: i })} className="flex min-h-12 items-center gap-2.5 text-left text-[15px] active:bg-fill">
            <i className="h-[18px] w-2.5 border border-ink" style={{ background: b.color }} />
            <span className="flex-1">{b.name}</span>
            <span className="label text-ink-soft">{b.level}</span>
            <Pencil size={16} strokeWidth={1.6} />
          </button>
        ))}
        <button
          onClick={() => {
            const b: Band = { id: `band-${Date.now().toString(36)}`, name: 'New band', color: SWATCHES[5], level: 'medium' };
            set({ bands: [...gym.bands, b] });
            setEdit({ band: gym.bands.length });
          }}
          className="label min-h-12 border border-dashed border-ink-soft text-ink-soft active:bg-fill"
        >
          + Band
        </button>
      </Q>

      {edit === 'bar' && <BarSheet gym={gym} onDone={(p) => (set(p), setEdit(null))} onClose={() => setEdit(null)} />}
      {edit === 'plate' && <PlateSheet onDone={(kg) => (set({ plates: [...gym.plates, { kg, pairs: 1, color: SWATCHES[5] }].sort((a, b) => b.kg - a.kg) }), setEdit(null))} onClose={() => setEdit(null)} />}
      {edit === 'dumbbells' && <DumbbellSheet value={gym.dumbbells} onDone={(d) => (set({ dumbbells: d }), setEdit(null))} onClose={() => setEdit(null)} />}
      {edit && typeof edit === 'object' && gym.bands[edit.band] && (
        <BandSheet
          band={gym.bands[edit.band]}
          onDone={(b) => (set({ bands: gym.bands.map((x, i) => (i === edit.band ? b : x)) }), setEdit(null))}
          onRemove={() => (set({ bands: gym.bands.filter((_, i) => i !== edit.band) }), setEdit(null))}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

function BarSheet({ gym, onDone, onClose }: { gym: Gym; onDone: (p: Partial<Gym>) => void; onClose: () => void }) {
  const [has, setHas] = useState(gym.barbell);
  const [bar, setBar] = useState<number | undefined>(gym.bar || 12.5);
  return (
    <Sheet title="Barbell" onClose={onClose}>
      <Seg options={yesNo} value={has ? 1 : 0} onChange={(v) => setHas(!!v)} />
      {has && <NumberField label="Weight" unit="kg" value={bar} onChange={setBar} autoFocus />}
      <Button className="w-full" kind="solid" disabled={has && !bar} onClick={() => onDone({ barbell: has, bar: has ? bar! : gym.bar })}>
        Done
      </Button>
    </Sheet>
  );
}

function PlateSheet({ onDone, onClose }: { onDone: (kg: number) => void; onClose: () => void }) {
  const [kg, setKg] = useState<number | undefined>();
  return (
    <Sheet title="Other plate" onClose={onClose}>
      <NumberField label="Plate" unit="kg" value={kg} onChange={setKg} autoFocus />
      <Button className="w-full" kind="solid" disabled={!kg || kg <= 0} onClick={() => onDone(kg!)}>
        Add one pair
      </Button>
    </Sheet>
  );
}

function DumbbellSheet({ value, onDone, onClose }: { value: Dumbbells; onDone: (d: Dumbbells) => void; onClose: () => void }) {
  const [kind, setKind] = useState(value.kind);
  const [min, setMin] = useState<number | undefined>(value.kind === 'adjustable' ? value.min : 2);
  const [max, setMax] = useState<number | undefined>(value.kind === 'adjustable' ? value.max : 24);
  const [step, setStep] = useState<number | undefined>(value.kind === 'adjustable' ? value.step : 2);
  const [list, setList] = useState(value.kind === 'fixed' ? value.weights.map(fmtKg).join(', ') : '');
  // "5 7.5 10" or "5, 7,5, 10": spaces, semicolons or a comma with a space separate; a comma inside a number is a decimal.
  const weights = list
    .split(/[\s;]+|,\s+/)
    .map((t) => Number(t.replace(/,$/, '').replace(',', '.')))
    .filter((n) => n > 0);
  const ok = kind === 'none' || (kind === 'adjustable' ? !!min && !!max && !!step && max >= min : weights.length > 0);
  return (
    <Sheet title="Dumbbells" onClose={onClose}>
      <Seg
        options={[
          { value: 'adjustable', label: 'Adjustable' },
          { value: 'fixed', label: 'Fixed pairs' },
          { value: 'none', label: 'None' },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'adjustable' && (
        <>
          <NumberField label="Lightest" unit="kg" value={min} onChange={setMin} />
          <NumberField label="Heaviest" unit="kg" value={max} onChange={setMax} />
          <NumberField label="Step" unit="kg" value={step} onChange={setStep} />
        </>
      )}
      {kind === 'fixed' && <TextField label="Pairs you have, in kg" placeholder="5 7.5 10 12.5" value={list} onChange={setList} />}
      <Button
        className="w-full"
        kind="solid"
        disabled={!ok}
        onClick={() => onDone(kind === 'none' ? { kind } : kind === 'adjustable' ? { kind, min: min!, max: max!, step: step! } : { kind, weights })}
      >
        Done
      </Button>
    </Sheet>
  );
}

function BandSheet({ band, onDone, onRemove, onClose }: { band: Band; onDone: (b: Band) => void; onRemove: () => void; onClose: () => void }) {
  const [b, setB] = useState(band);
  return (
    <Sheet title="Band" onClose={onClose}>
      <TextField label="Name" value={b.name} onChange={(name) => setB({ ...b, name })} />
      <div className="space-y-2">
        <span className="label text-ink-soft">How heavy</span>
        <Seg<BandLevel>
          options={[
            { value: 'light', label: 'Light' },
            { value: 'medium', label: 'Medium' },
            { value: 'heavy', label: 'Heavy' },
          ]}
          value={b.level}
          onChange={(level) => setB({ ...b, level })}
        />
      </div>
      <div className="space-y-2">
        <span className="label text-ink-soft">Colour</span>
        <div className="flex flex-wrap gap-1.5">
          {SWATCHES.map((c) => (
            <button key={c} aria-label={`Colour ${c}`} aria-pressed={b.color === c} onClick={() => setB({ ...b, color: c })} className={`flex h-12 w-12 items-center justify-center border-[1.5px] ${b.color === c ? 'border-ink' : 'border-transparent'}`}>
              <i className="h-7 w-7 border border-ink" style={{ background: c }} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <Button kind="outline" onClick={onRemove} className="px-3">
          <Trash2 size={18} strokeWidth={1.6} /> Remove
        </Button>
        <Button kind="solid" className="flex-1" disabled={!b.name.trim()} onClick={() => onDone({ ...b, name: b.name.trim() })}>
          Done
        </Button>
      </div>
    </Sheet>
  );
}

