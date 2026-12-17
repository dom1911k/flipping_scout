/** §5.1, §10.1: the week's sessions as squares that fill up. 4, more if I do more. Monday resets. */
export function WeekDots({ filled, total }: { filled: number; total: number }) {
  return (
    <span className="label flex shrink-0 items-center gap-[5px] font-medium whitespace-nowrap text-ink-soft" aria-label={`${filled} of ${total} sessions this week`}>
      <span className="max-[440px]:hidden">Sessions</span>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={`ml-0 h-[11px] w-[11px] border-[1.5px] border-ink first-of-type:ml-1 ${i < filled ? 'bg-ink' : ''}`} />
      ))}
      <b className="ml-[5px] font-semibold text-ink">
        {filled} of {total}
      </b>
    </span>
  );
}

/** The line at the top of Today and Train: the phase and the week's dots (§10.1). */
export function PhaseLine({ phase, filled, total }: { phase: string; filled: number; total: number }) {
  const [name, rest] = phase.split(' · ');
  return (
    <div className="label flex items-center justify-between gap-3 border-b border-rule py-[11px] font-medium">
      <span className="min-w-0 truncate">
        <b className="font-semibold">{name}</b>
        {rest && ` · ${rest}`}
      </span>
      <WeekDots filled={filled} total={total} />
    </div>
  );
}
