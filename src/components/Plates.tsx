import type { PlatePair } from '../engine/types';

/**
 * One sleeve of the bar from the collar outwards, drawn in the colours of my own plates (§10.6).
 * Plates that go on for this set have an orange mark under them, so the change is visible
 * without reading.
 */
const SIZE: Record<string, { h: number; w: number }> = {
  '25': { h: 62, w: 12 },
  '20': { h: 62, w: 12 },
  '15': { h: 62, w: 11 },
  '10': { h: 62, w: 9 },
  '5': { h: 46, w: 8 },
  '2.5': { h: 34, w: 6 },
  '1.25': { h: 26, w: 5 },
};
const sizeOf = (kg: number) => SIZE[String(kg)] ?? (kg >= 10 ? { h: 62, w: 9 } : kg >= 5 ? { h: 46, w: 8 } : kg >= 2 ? { h: 34, w: 6 } : { h: 26, w: 5 });

export function Sleeve({ plates, added = [], colors, className = '' }: { plates: number[]; added?: boolean[]; colors: PlatePair[]; className?: string }) {
  const color = (kg: number) => colors.find((p) => p.kg === kg)?.color ?? '#888';
  let x = 31;
  const parts = plates.map((kg, i) => {
    const s = sizeOf(kg);
    const el = (
      <g key={i}>
        <rect x={x} y={36 - s.h / 2} width={s.w} height={s.h} fill={color(kg)} stroke="var(--color-ink)" strokeWidth={1} />
        {added[i] && <rect x={x - 1} y={72} width={s.w + 2} height={4} fill="var(--color-accent)" />}
      </g>
    );
    x += s.w + 2.5;
    return el;
  });
  const width = Math.max(104, x + 4);
  return (
    <svg className={className} width={(150 * width) / 104} height={112} viewBox={`0 0 ${width} 78`} role="img" aria-label={plates.length ? `Plates on each side: ${plates.join(', ')} kg` : 'Empty bar'}>
      <rect x={0} y={34} width={22} height={4} fill="var(--color-ink)" />
      <rect x={22} y={27} width={6} height={18} fill="var(--color-ink)" />
      <rect x={28} y={32.5} width={width - 29} height={7} fill="var(--color-bg)" stroke="var(--color-ink)" strokeWidth={1.2} />
      {parts}
    </svg>
  );
}

/** The change, each side: Off, then On, in typewriter figures. */
export function PlateChangeText({ off, on, empty }: { off: number[]; on: number[]; empty?: boolean }) {
  const list = (p: number[]) => p.join(' + ');
  if (!off.length && !on.length) return <div className="label text-ink-soft">{empty ? 'Empty bar' : 'Same plates'}</div>;
  return (
    <div className="grid grid-cols-[auto_auto] items-baseline gap-x-2.5 gap-y-0.5 pr-0.5">
      {off.length > 0 && (
        <>
          <span className="label text-right text-[11px] text-ink-soft">Off</span>
          <b className="font-mono text-[18px] font-semibold">{list(off)}</b>
        </>
      )}
      {on.length > 0 && (
        <>
          <span className="label text-right text-[11px] text-ink-soft">On</span>
          <b className="font-mono text-[18px] font-semibold">{list(on)}</b>
        </>
      )}
      <small className="col-start-2 font-mono text-[12.5px] text-ink-soft">each side</small>
    </div>
  );
}

/** A small swatch of a band's colour, with its name next to it in the text. */
export const BandSwatch = ({ color }: { color: string }) => (
  <i className="inline-block h-[13px] w-[9px] border border-ink align-[-1px]" style={{ background: color }} aria-hidden />
);
