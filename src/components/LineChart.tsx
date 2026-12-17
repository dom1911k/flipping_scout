import { useState } from 'react';
import { daysBetween } from '../lib/day';

/**
 * A small chart of our own (§12: no chart library), in the log's ink. One line for the trend,
 * light dots for the raw values, an optional dashed reference line (an old best). Tapping or
 * dragging anywhere shows the nearest point's value above the chart (§10.2).
 */

export interface ChartPoint {
  day: string;
  /** The value the line goes through (trend, estimated max). */
  y: number;
  /** A raw value drawn as a light dot (today's weigh-in). */
  raw?: number;
  /** What the tap shows: "Tue 15 Dec · 83.4 kg, trend 83.7". */
  label: string;
}

const W = 340;
const PAD = { l: 34, r: 10, t: 10, b: 22 };

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const short = (day: string) => DAY.format(new Date(`${day}T12:00`));

export function LineChart({ points, height = 170, unit, reference, step = 1 }: {
  points: ChartPoint[];
  height?: number;
  unit: string;
  reference?: { y: number; label: string };
  /** Round the axis to this. */
  step?: number;
}) {
  const [sel, setSel] = useState<number | null>(null);
  if (!points.length) return null;
  const H = height;
  const first = points[0].day;
  const span = Math.max(1, daysBetween(first, points[points.length - 1].day));
  const ys = points.flatMap((p) => [p.y, p.raw ?? p.y]).concat(reference ? [reference.y] : []);
  let lo = Math.floor(Math.min(...ys) / step) * step;
  let hi = Math.ceil(Math.max(...ys) / step) * step;
  if (hi - lo < step * 2) (lo -= step), (hi += step);
  const x = (day: string) => PAD.l + (daysBetween(first, day) / span) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.day).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  // The middle line only when it lands on a round number: "122.5" reads as noise.
  const mid = (lo + hi) / 2;
  const ticks = Math.abs(mid / step - Math.round(mid / step)) < 1e-9 ? [lo, mid, hi] : [lo, hi];
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    let best = 0;
    points.forEach((p, i) => Math.abs(x(p.day) - px) < Math.abs(x(points[best].day) - px) && (best = i));
    setSel(best);
  };
  const shown = points[sel ?? points.length - 1];
  return (
    <figure className="space-y-1">
      <figcaption className="min-h-5 font-mono text-[13px] font-medium text-ink-soft" aria-live="polite">
        {shown.label}
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full touch-pan-y select-none text-ink"
        role="img"
        aria-label={`Chart in ${unit}, from ${short(first)} to ${short(points[points.length - 1].day)}`}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerMove={(e) => e.buttons && pick(e.clientX, e.currentTarget)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-rule)" strokeWidth={1} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="fill-ink-soft font-mono text-[10px]">
              {fmt(t)}
            </text>
          </g>
        ))}
        <text x={PAD.l} y={H - 5} className="fill-ink-soft font-mono text-[10px]">
          {short(first)}
        </text>
        <text x={W - PAD.r} y={H - 5} textAnchor="end" className="fill-ink-soft font-mono text-[10px]">
          {short(points[points.length - 1].day)}
        </text>
        {reference && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(reference.y)} y2={y(reference.y)} stroke="currentColor" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={W - PAD.r} y={y(reference.y) - PAD.t < 14 ? y(reference.y) + 13 : y(reference.y) - 5} textAnchor="end" className="fill-ink font-mono text-[10.5px] font-medium">
              {reference.label}
            </text>
          </g>
        )}
        {points.map((p) => p.raw !== undefined && <circle key={`r${p.day}`} cx={x(p.day)} cy={y(p.raw)} r={3} fill="var(--color-ink-soft)" opacity={0.55} />)}
        <path d={line} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
        {points.length === 1 && <circle cx={x(points[0].day)} cy={y(points[0].y)} r={4} fill="currentColor" />}
        {sel !== null && (
          <g>
            <line x1={x(shown.day)} x2={x(shown.day)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-ink-soft)" strokeWidth={1} />
            <circle cx={x(shown.day)} cy={y(shown.y)} r={5} fill="var(--color-bg)" stroke="currentColor" strokeWidth={2} />
          </g>
        )}
      </svg>
    </figure>
  );
}
