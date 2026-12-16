import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * A page of the log: a line of small print on top (the date, or where you are), a big title,
 * then a heavy rule. The sections below are separated by hairlines, not cards.
 */
export function Screen({ title, meta, subtitle, onBack, right, children }: {
  title: string;
  /** Small print above the title, e.g. the date. */
  meta?: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fade-in mx-auto max-w-xl px-[18px] pt-safe pb-28">
      <header className="pt-1">
        <div className="flex min-h-12 items-center gap-1">
          {onBack && (
            <button onClick={onBack} aria-label="Back" className="-ml-3 flex h-12 w-12 shrink-0 items-center justify-center text-ink active:bg-fill">
              <ChevronLeft size={26} strokeWidth={1.6} />
            </button>
          )}
          <div className="label min-w-0 flex-1 truncate font-medium text-ink-soft">{meta}</div>
          {right}
        </div>
        <h1 className="text-[44px] leading-none tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="mt-2 text-[16px] leading-snug text-ink-soft">{subtitle}</p>}
      </header>
      <div className="mt-4 border-t-2 border-ink">{children}</div>
    </div>
  );
}

/**
 * One ruled section of a page. `n` is the boxed number in front of the label (01, 02…), like on
 * a printed form, used where the sections have an order. `right` is small print at the end of
 * the label line, in normal case because it usually holds a value ("trend 82.7 kg", "09:00").
 */
export function Section({ n, label, right, children, className = '' }: {
  n?: string;
  label?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`space-y-3 border-b border-rule pt-4 pb-[18px] last:border-b-0 ${className}`}>
      {label && (
        <div className="label flex items-baseline gap-2.5">
          {n && <span className="self-center bg-ink px-[5px] pt-0.5 pb-px tracking-[0.04em] text-bg">{n}</span>}
          <span className="min-w-0 flex-1">{label}</span>
          {right && <span className="text-[13px] font-medium tracking-normal text-ink-soft normal-case">{right}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** A filled box inside a section: a question, a hint, raw text. `warn` for things to look at. */
export function Box({ children, warn, className = '' }: { children: ReactNode; warn?: boolean; className?: string }) {
  return <div className={`p-3 text-[15px] leading-relaxed ${warn ? 'bg-warn-soft' : 'bg-fill'} ${className}`}>{children}</div>;
}

/** A line of the log: small-print key on the left, the value on the right of it. */
export function KV({ k, children }: { k: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-rule py-2 text-[15px] leading-snug first:border-t-0">
      <span className="label w-24 shrink-0 pt-0.5 text-[11px] text-ink-soft">{k}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  );
}

type Kind = 'primary' | 'solid' | 'outline' | 'quiet';

/**
 * Square buttons with typewriter labels. 52 dp tall by default; `big` makes them 60 dp for the
 * workout screen and main actions. Primary is the orange fill with black text: only for the one
 * next thing on a screen. Other confirmations are `solid` (ink fill), the rest `outline`.
 */
export function Button({ children, onClick, kind = 'primary', big, disabled, className = '' }: {
  children: ReactNode;
  onClick?: () => void;
  kind?: Kind;
  big?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const styles = {
    primary: 'border-accent bg-accent text-on-accent active:brightness-95',
    solid: 'border-ink bg-ink text-bg active:opacity-85',
    outline: 'border-ink text-ink active:bg-fill',
    quiet: 'border-transparent text-ink underline decoration-[1.5px] underline-offset-[5px] active:bg-fill',
  }[kind];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 border-[1.5px] px-4 font-mono font-semibold tracking-[0.07em] uppercase disabled:opacity-35 ${
        big ? 'min-h-15 text-[14.5px]' : 'min-h-13 text-[13px]'
      } ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * A big typewriter number with the point, comma or colon pulled in, so "82.4" and "2:14" read
 * as one number instead of three evenly spaced characters.
 */
export function Num({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span className={`font-mono ${className}`}>
      {children.split(/([.,:])/).map((part, i) => (i % 2 ? <span key={i} className="-mx-[0.1em]">{part}</span> : part))}
    </span>
  );
}

/** A full-width ruled row that opens a page. */
export function RowButton({ title, detail, onClick }: { title: string; detail?: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-16 w-full items-center gap-3 border-b border-rule py-3 text-left active:bg-fill">
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-medium tracking-[-0.01em]">{title}</span>
        {detail && <span className="block text-[14px] text-ink-soft">{detail}</span>}
      </span>
      <ChevronRight size={22} strokeWidth={1.6} className="text-ink-soft" />
    </button>
  );
}

/**
 * What a screen shows before there's anything in it: what will appear here, and the first
 * step if there is one. Never an empty chart.
 */
export function Empty({ label, title, children, action }: { label: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Section label={label}>
      <h2 className="text-[24px] leading-tight">{title}</h2>
      <div className="space-y-2 text-[16px] leading-relaxed text-ink-soft">{children}</div>
      {action}
    </Section>
  );
}

/** While the database loads: quiet ruled blocks instead of a blank page or a spinner. */
export function Skeleton({ blocks = ['h-28', 'h-20', 'h-36'] }: { blocks?: string[] }) {
  return (
    <div aria-hidden>
      {blocks.map((h, i) => (
        <div key={i} className="border-b border-rule py-4">
          <div className={`skeleton bg-fill ${h}`} />
        </div>
      ))}
    </div>
  );
}
