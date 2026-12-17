import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, Clock, Minus, Plus } from 'lucide-react';
import { parseNum } from '../lib/num';
import { Num } from './ui';

/** A row of choices in one ruled box, the chosen one in solid ink. 48 dp, or 56 on the workout screen. */
export function Seg<T extends string | number>({ options, value, onChange, big, fit, className = '' }: {
  options: { value: T; label: ReactNode }[];
  value: T | undefined;
  onChange: (v: T) => void;
  big?: boolean;
  /** Never cut a label short: the row grows (and scrolls sideways) instead. */
  fit?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex border-[1.5px] border-ink ${fit ? 'min-w-full w-max' : ''} ${className}`} role="radiogroup">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`label ${fit ? 'flex-auto whitespace-nowrap px-2' : 'min-w-0 flex-1 px-1.5'} ${big ? 'min-h-14' : 'min-h-12'} ${i ? 'border-l-[1.5px] border-ink' : ''} ${on ? 'bg-ink text-bg' : 'active:bg-fill'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Several of a row can be on (weekdays). */
export function Toggles<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex border-[1.5px] border-ink">
      {options.map((o, i) => {
        const on = value.includes(o.value);
        return (
          <button
            key={String(o.value)}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
            className={`label min-h-12 min-w-0 flex-1 ${i ? 'border-l-[1.5px] border-ink' : ''} ${on ? 'bg-ink text-bg' : 'active:bg-fill'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** §5.4: "How many more could you have done?" 0–5+. The chosen one is filled, and named for screen readers. */
export function ReserveChips({ value, onChange, label = 'How many more could you have done?' }: { value: number | undefined; onChange: (n: number) => void; label?: string }) {
  return (
    <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
      {[0, 1, 2, 3, 4, 5].map((n) => {
        const on = value === n;
        return (
          <button
            key={n}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(n)}
            className={`flex min-h-14 flex-1 items-center justify-center border-[1.5px] font-mono text-[22px] font-medium ${on ? 'border-accent bg-accent text-on-accent' : 'border-ink active:bg-fill'}`}
          >
            {n === 5 ? '5+' : n}
          </button>
        );
      })}
    </div>
  );
}

/** A number field: comma or dot, the number keyboard, and nothing stored as 0 when it's left empty. */
export function NumberField({ value, onChange, unit, placeholder, decimal = true, label, autoFocus, stack, className = '' }: {
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  unit?: string;
  placeholder?: string;
  decimal?: boolean;
  label?: string;
  autoFocus?: boolean;
  /** Label above the number instead of beside it, for two fields side by side. */
  stack?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(value === undefined ? '' : String(value));
    }
  }, [value]);
  return (
    <label className={`flex min-h-12 min-w-0 border-b-[1.5px] border-ink focus-within:border-accent ${stack ? 'flex-col' : 'items-baseline gap-2'} ${className}`}>
      {label && <span className={`label shrink-0 text-ink-soft ${stack ? 'pt-1' : 'w-28'}`}>{label}</span>}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <input
        value={text}
        autoFocus={autoFocus}
        inputMode={decimal ? 'decimal' : 'numeric'}
        placeholder={placeholder}
        aria-label={label ?? unit}
        onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseNum(e.target.value);
          last.current = n;
          onChange(n);
        }}
        className="w-0 min-w-0 flex-1 bg-transparent py-2 font-mono text-[22px] font-medium outline-none placeholder:text-ink-faint"
      />
      {unit && <span className="shrink-0 font-mono text-[14px] text-ink-soft">{unit}</span>}
      </span>
    </label>
  );
}

/**
 * A time of day, always shown as 24-hour "18:30" whatever the phone's language. The phone's own
 * time picker sits invisibly on top, so a tap opens it.
 */
export function TimeField({ value, onChange, label, stack, className = '' }: {
  value: string | undefined;
  onChange: (hhmm: string) => void;
  label?: string;
  stack?: boolean;
  className?: string;
}) {
  return (
    <label className={`relative flex min-h-12 min-w-0 border-b-[1.5px] border-ink focus-within:border-accent ${stack ? 'flex-col' : 'items-center gap-2'} ${className}`}>
      {label && <span className={`label shrink-0 text-ink-soft ${stack ? 'pt-1' : 'w-28'}`}>{label}</span>}
      <span className="flex flex-1 items-center gap-2 py-2">
        <span className={`flex-1 font-mono text-[22px] font-medium ${value ? '' : 'text-ink-faint'}`}>{value || '--:--'}</span>
        <Clock size={20} strokeWidth={1.75} className="shrink-0 text-ink-soft" aria-hidden />
      </span>
      <input
        type="time"
        value={value ?? ''}
        aria-label={label ?? 'Time'}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {
            /* Some browsers only open it themselves. */
          }
        }}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}

/** Repeats while held: slow at first, then faster (§5.7 "holding them down goes faster"). */
function useHold(fn: () => void) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const f = useRef(fn);
  f.current = fn;
  const stop = () => {
    if (t.current) clearTimeout(t.current);
    t.current = null;
  };
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      f.current();
      let n = 0;
      const tick = () => {
        f.current();
        n++;
        t.current = setTimeout(tick, n > 8 ? 50 : 110);
      };
      t.current = setTimeout(tick, 420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

/**
 * A big number with − and + on either side. The buttons step (holding goes faster); tapping
 * the number lets you type it. `size` picks the workout screen's huge numbers or a smaller one.
 */
export function Stepper({ value, unit, onStep, onType, size = 'md', label, typeDecimal = true }: {
  value: string;
  unit?: ReactNode;
  onStep: (dir: 1 | -1) => void;
  onType?: (n: number) => void;
  size?: 'xl' | 'lg' | 'md';
  label: string;
  typeDecimal?: boolean;
}) {
  const [typing, setTyping] = useState(false);
  const minus = useHold(() => onStep(-1));
  const plus = useHold(() => onStep(1));
  const btn = size === 'md' ? 'h-14 w-14' : 'h-16 w-16';
  const num = size === 'xl' ? 'text-[92px] leading-[0.95] tracking-[-0.06em]' : size === 'lg' ? 'text-[72px] leading-[0.95] tracking-[-0.05em]' : 'text-[56px] leading-none tracking-[-0.04em]';
  return (
    <div className="flex items-center justify-between gap-2">
      <button aria-label={`Less ${label}`} {...minus} className={`${btn} flex shrink-0 touch-none select-none items-center justify-center border-[1.5px] border-ink active:bg-fill`}>
        <Minus size={size === 'md' ? 22 : 28} strokeWidth={1.8} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center">
        {typing && onType ? (
          <input
            autoFocus
            inputMode={typeDecimal ? 'decimal' : 'numeric'}
            defaultValue={value}
            aria-label={label}
            onBlur={(e) => {
              const n = parseNum(e.target.value);
              if (n !== undefined) onType(n);
              setTyping(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className={`w-full min-w-0 bg-fill text-center font-mono font-medium outline-none ${num}`}
          />
        ) : (
          <button onClick={() => onType && setTyping(true)} aria-label={`${label}: ${value}. Tap to type`} className={`max-w-full truncate font-medium ${num}`}>
            <Num>{value}</Num>
          </button>
        )}
        {unit && <span className="mt-1 font-mono text-[13.5px] font-medium text-ink-soft">{unit}</span>}
      </div>
      <button aria-label={`More ${label}`} {...plus} className={`${btn} flex shrink-0 touch-none select-none items-center justify-center border-[1.5px] border-ink active:bg-fill`}>
        <Plus size={size === 'md' ? 22 : 28} strokeWidth={1.8} />
      </button>
    </div>
  );
}

/** A text field on a rule. */
export function TextField({ value, onChange, placeholder, label, multiline }: { value: string; onChange: (s: string) => void; placeholder?: string; label?: string; multiline?: boolean }) {
  const cls = 'w-full min-w-0 bg-transparent py-2 text-[17px] outline-none placeholder:text-ink-faint';
  return (
    <label className="flex flex-col border-b-[1.5px] border-ink focus-within:border-accent">
      {label && <span className="label pt-1 text-ink-soft">{label}</span>}
      {multiline ? (
        <textarea value={value} rows={3} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${cls} resize-none`} />
      ) : (
        <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cls} />
      )}
    </label>
  );
}

const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** A day, shown as "Thu 17 Dec 2026" whatever the phone's language; the phone's date picker opens on a tap. */
export function DateField({ value, onChange, max, label }: { value: string; onChange: (day: string) => void; max?: string; label?: string }) {
  return (
    <label className="relative flex min-h-12 min-w-0 items-center gap-2 border-b-[1.5px] border-ink focus-within:border-accent">
      {label && <span className="label w-28 shrink-0 text-ink-soft">{label}</span>}
      <span className="flex-1 py-2 font-mono text-[20px] font-medium">{DATE.format(new Date(`${value}T12:00`)).replace(',', '')}</span>
      <CalendarDays size={20} strokeWidth={1.75} className="shrink-0 text-ink-soft" aria-hidden />
      <input
        type="date"
        value={value}
        max={max}
        aria-label={label ?? 'Day'}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {
            /* Some browsers only open it themselves. */
          }
        }}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
