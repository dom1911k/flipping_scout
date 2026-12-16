import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** A page: big Fraunces title, optional back arrow, optional button on the right. */
export function Screen({ title, subtitle, onBack, right, children }: {
  title: string;
  subtitle?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fade-in mx-auto max-w-xl px-4 pt-safe pb-28">
      <header className="flex items-start gap-2 pt-3 pb-4">
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Back"
            className="-ml-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-soft active:bg-line/60"
          >
            <ChevronLeft size={26} />
          </button>
        )}
        <div className="min-w-0 flex-1 pt-1.5">
          <h1 className="text-[28px] leading-tight">{title}</h1>
          {subtitle && <div className="mt-1 text-[15px] text-ink-soft">{subtitle}</div>}
        </div>
        {right}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</section>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="px-1 pt-2 text-[19px] text-ink">{children}</h2>;
}

type Kind = 'primary' | 'outline' | 'quiet';

/** 48 dp tall by default; `big` makes it 56 dp for the workout screen and main actions. */
export function Button({ children, onClick, kind = 'primary', big, disabled, className = '' }: {
  children: ReactNode;
  onClick?: () => void;
  kind?: Kind;
  big?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const styles = {
    primary: 'bg-accent text-on-accent active:opacity-85',
    outline: 'border border-accent/45 text-accent active:bg-accent-soft',
    quiet: 'text-accent active:bg-accent-soft',
  }[kind];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-40 ${
        big ? 'min-h-14 text-[17px]' : 'min-h-12 text-[15px]'
      } ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** A full-width tappable list row with a chevron. */
export function RowButton({ icon, title, detail, onClick }: { icon?: ReactNode; title: string; detail?: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left active:bg-line/40">
      {icon && <span className="text-accent">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        {detail && <span className="block text-[14px] text-ink-soft">{detail}</span>}
      </span>
      <ChevronRight size={20} className="text-ink-faint" />
    </button>
  );
}

/**
 * What a screen shows before there's anything in it: what will appear here, and the first
 * step if there is one. Never an empty chart.
 */
export function Empty({ icon, title, children, action }: { icon: ReactNode; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Card className="px-5 py-6">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">{icon}</div>
      <h2 className="text-[21px] leading-snug">{title}</h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-ink-soft">{children}</div>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

/** While the database loads: quiet blocks instead of a blank page or a spinner. */
export function Skeleton({ blocks = ['h-28', 'h-20', 'h-36'] }: { blocks?: string[] }) {
  return (
    <div className="space-y-4" aria-hidden>
      {blocks.map((h, i) => (
        <div key={i} className={`skeleton rounded-2xl border border-line bg-card ${h}`} />
      ))}
    </div>
  );
}
