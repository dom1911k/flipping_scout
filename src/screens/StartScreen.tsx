import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { Seg } from '../components/inputs';
import { HurtsSheet } from '../components/HurtsSheet';
import { OfferCards } from '../components/TrainCards';
import { Box, Button, Screen, Section, Skeleton } from '../components/ui';
import { template } from '../engine/programme';
import { lowDay, READY, type Level, type Readiness } from '../engine/queue';
import { SIZE_MINUTES } from '../engine/tuning';
import type { Size } from '../engine/types';
import { fmtKg } from '../lib/num';
import { trainOverview } from '../lib/overview';
import { planSession, startSession, type PlanItem, type SessionRow } from '../lib/session';
import { injuries } from '../lib/training';

const SIZES: { value: Size; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'short', label: 'Short' },
  { value: 'minimum', label: 'Minimum' },
];

/** The work sets in a few characters: "3 × 8 · 35 kg", "3 × 30 s", "finding the weight". */
function firstWork(i: PlanItem) {
  const w = i.sets.find((s) => s.kind !== 'warmup');
  const n = i.sets.filter((s) => s.kind !== 'warmup').length;
  if (!w) return '';
  if (i.mode === 'calibrate') return 'finding the weight';
  if (i.mode === 'find') return `find a weight for ${i.reps[0]}–${i.reps[1]}`;
  const load = w.weight !== undefined && (i.load === 'barbell' || i.load === 'dumbbell') ? ` · ${fmtKg(w.weight)} kg` : '';
  return `${n} × ${w.reps}${i.seconds ? ' s' : ''}${load}`;
}

/**
 * §5.6 the start screen: one readiness row, preset to "ok", so on a normal day I tap nothing and
 * just start. Two of three low → Short or one set fewer is offered, never forced.
 */
export function StartScreen({ nav, t: tId }: { nav: Nav; t?: string }) {
  const o = useLiveQuery(() => trainOverview(), []);
  const hurts = useLiveQuery(async () => (await injuries()).filter((i) => i.now).length, []);
  const t = template(tId ?? '') ?? o?.next;
  const [size, setSize] = useState<Size | undefined>();
  const [r, setR] = useState<Readiness>(READY);
  const [fewer, setFewer] = useState(false);
  const [plan, setPlan] = useState<SessionRow | null>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const chosen = size ?? o?.settings.size ?? 'full';

  useEffect(() => {
    if (!t || hurts === undefined) return;
    let live = true;
    void planSession(t, 'full', undefined, fewer).then((p) => live && setPlan(p));
    return () => {
      live = false;
    };
  }, [t?.id, fewer, hurts, o?.settings.reentryStart, o?.lighterWeek]);

  if (!o || !t) return <Screen title="" onBack={nav.back}><Skeleton /></Screen>;
  if (o.active) {
    nav.replace('workout', { id: o.active.id });
    return null;
  }

  const items = plan?.items.filter((i) => i.sizes.includes(chosen)) ?? [];
  const blocks = [...new Set(items.map((i) => i.block))];
  const low = lowDay(r);

  const start = async () => {
    if (!plan || busy) return;
    setBusy(true);
    const now = Date.now();
    const id = await startSession({ ...plan, size: chosen, readiness: r, startedAt: now, touchedAt: now });
    nav.replace('workout', { id });
  };

  const level = (k: keyof Readiness, label: string) => (
    <div className="flex items-center gap-3">
      <span className="label w-20 shrink-0 text-ink-soft">{label}</span>
      <Seg<Level>
        className="flex-1"
        options={[
          { value: 'low', label: 'Low' },
          { value: 'ok', label: 'Ok' },
          { value: 'good', label: 'Good' },
        ]}
        value={r[k]}
        onChange={(v) => setR({ ...r, [k]: v })}
      />
    </div>
  );

  return (
    <Screen title={t.name} meta={o.phase} onBack={nav.back}>
      <Section n="01" label="How are you today?" right="all ok? just start">
        {level('sleep', 'Sleep')}
        {level('energy', 'Energy')}
        {level('soreness', 'Soreness')}
        <Button kind="outline" className="w-full" onClick={() => setSheet(true)}>
          Something hurts
        </Button>
        {hurts ? <p className="text-[14px] text-ink-soft">Exercises that load what hurts are left out today.</p> : null}
        {low && (
          <Box className="space-y-2">
            <p>Two of three are low. A Short session or one set fewer is enough today, and still counts.</p>
            <div className="flex gap-2">
              <Button kind={chosen === 'short' ? 'solid' : 'outline'} className="flex-1" onClick={() => setSize('short')}>
                Short
              </Button>
              <Button kind={fewer ? 'solid' : 'outline'} className="flex-1" onClick={() => setFewer(!fewer)}>
                One set fewer
              </Button>
            </div>
          </Box>
        )}
        {o.sameMuscles.length > 0 && t.id === o.next.id && (
          <Box>Yesterday already worked your {o.sameMuscles.slice(0, 3).join(', ')}. A rest day or the Short version would spare them. Your call.</Box>
        )}
        <OfferCards o={o} />
      </Section>

      <Section n="02" label="Size" right={`about ${SIZE_MINUTES[chosen][0]}–${SIZE_MINUTES[chosen][1]} min`}>
        <Seg options={SIZES} value={chosen} onChange={setSize} />
        {!plan ? (
          <Skeleton blocks={['h-24']} />
        ) : (
          <ol>
            {blocks.map((b, n) => {
              const inBlock = items.filter((i) => i.block === b);
              return inBlock.map((i, k) => (
                <li key={i.key} className="flex items-baseline gap-2.5 border-t border-rule py-2 first:border-t-0">
                  <span className="label w-7 shrink-0 text-[11px] text-ink-soft">{inBlock.length > 1 ? `${String.fromCharCode(65 + blocks.slice(0, n).filter((x) => items.filter((i2) => i2.block === x).length > 1).length)}${k + 1}` : String(n + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1 text-[16px] leading-snug">{i.name}</span>
                  <span className="shrink-0 font-mono text-[13px] text-ink-soft">{firstWork(i)}</span>
                </li>
              ));
            })}
          </ol>
        )}
        <p className="text-[14px] text-ink-soft">First 3–5 minutes of bands and easy movement for today’s lifts. The warm-up sets then come by themselves.</p>
      </Section>

      <div className="h-20" aria-hidden />
      {/* The main button stays in reach at the bottom (§10.4), above the tabs. */}
      <div className="fixed inset-x-0 z-20 mx-auto max-w-xl bg-bg px-[18px] pt-2" style={{ bottom: 'calc(66px + env(safe-area-inset-bottom))' }}>
        <Button big className="w-full" disabled={!plan || busy} onClick={() => void start()}>
          Start {chosen === 'full' ? '' : chosen === 'short' ? 'short ' : 'minimum '}
          {t.name}
        </Button>
      </div>
      {sheet && <HurtsSheet onClose={() => setSheet(false)} />}
    </Screen>
  );
}
