import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import type { Nav } from '../App';
import { Box, Button, Num, Screen, Section } from '../components/ui';
import { toast } from '../components/Toast';
import { NAMES, readLabel, wordsOf, type LabelReading, type Nutrient } from '../engine/label';
import { PHONE_TEST_TIMER_S, REST_EXTEND_S } from '../engine/tuning';
import { demo } from '../lib/demo';
import { App as CapApp } from '@capacitor/app';
import { isNative, Rack, type OcrLine, type RingReport, type ScanResult, type TimerState } from '../lib/native';

/**
 * §13 Stage 0: proves three risky things on the real phone before anything is built on them.
 * Every result can be copied as text, to paste into a chat.
 */

type Results = { timer?: string; scan?: string; label?: string; storage?: string };

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const secs = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(1)} s`;

function Mark({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-[15px] leading-snug">
      {ok ? <Check size={18} strokeWidth={2.2} className="mt-0.5 shrink-0 text-ink" aria-label="good" /> : <TriangleAlert size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-warn" aria-label="look" />}
      <span>{children}</span>
    </li>
  );
}

function TestCard({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <Section n={n} label={title}>
      {children}
    </Section>
  );
}

const ONLY_PHONE = <p className="text-[14px] text-ink-soft">Only works on the phone, not in this browser preview.</p>;

// ---- 1. Rest timer ----

const DEMO_RING: RingReport = { dueAt: 0, firedAt: 420, screenOn: false, appVisible: false, seconds: 210, vibrated: true, sound: true };

export function ringVerdict(r: RingReport): { lines: [boolean, string][]; text: string } {
  const late = r.firedAt - r.dueAt;
  const lines: [boolean, string][] = [
    [Math.abs(late) < 2000, late >= 0 ? `Rang ${secs(late)} after the set time` : `Rang ${secs(late)} early`],
    [!r.screenOn, r.screenOn ? 'The screen was on (lock the phone for the real test)' : 'The screen was off'],
    [!r.appVisible, r.appVisible ? 'Rack was on screen' : 'Rack was in the background'],
    [r.vibrated, r.vibrated ? 'Vibrated' : 'Didn’t vibrate'],
    [r.sound, r.sound ? 'Played the chime' : 'No chime (is the phone on silent?)'],
  ];
  const passed = lines.slice(0, 2).every(([ok]) => ok) && r.vibrated;
  return { lines, text: `${passed ? 'Passed' : 'Needs a look'}: ${lines.map(([, t]) => t.toLowerCase()).join(', ')}. Timer was ${r.seconds} s.` };
}

function TimerTest({ report }: { report: (s: string) => void }) {
  const [t, setT] = useState<TimerState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!isNative) return;
    const load = () => void Rack.timer().then(setT);
    load();
    // Coming back after the timer rang with the screen off: fetch how it went.
    const subs = [Rack.addListener('timer', setT), CapApp.addListener('resume', load)];
    return () => subs.forEach((s) => void s.then((x) => x.remove()));
  }, []);
  useEffect(() => {
    if (!t?.running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [t?.running]);
  const ring = demo ? DEMO_RING : t?.lastRing;
  const verdict = ring ? ringVerdict(ring) : null;
  useEffect(() => {
    if (verdict) report(verdict.text);
  }, [verdict?.text]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (askFirst: boolean) => {
    setAsking(false);
    if (askFirst) await Rack.askNotifications();
    setT(await Rack.startTimer({ seconds: PHONE_TEST_TIMER_S, title: 'Rest', text: 'Next: Phone test, set 2' }));
  };
  const tapStart = async () => {
    const { allowed } = await Rack.notificationsAllowed();
    if (allowed) await start(false);
    else setAsking(true);
  };

  return (
    <TestCard n="01" title="Rest timer, screen off">
      <ol className="list-decimal space-y-1 pl-5 text-[16px] leading-relaxed marker:font-mono marker:text-ink-soft">
        <li>Play some music.</li>
        <li>Tap Start, then lock the phone and put it down.</li>
        <li>After 3 minutes it should vibrate and chime, and the music should only dip, not stop.</li>
        <li>On a second run, try +30 s and Skip in the notification.</li>
      </ol>
      {!isNative && !demo && ONLY_PHONE}
      {asking && (
        <Box>
          <p>Rack shows the rest timer as a notification, so you see it on the lock screen and can add 30 s or skip from there.</p>
          <div className="mt-3 flex gap-2">
            <Button kind="solid" className="flex-1" onClick={() => void start(true)}>
              Allow and start
            </Button>
            <Button kind="outline" className="flex-1" onClick={() => void start(false)}>
              Start without
            </Button>
          </div>
        </Box>
      )}
      {t?.running ? (
        <div className="border-y-2 border-ink py-4 text-center">
          <Num className="block text-[88px] leading-none font-medium tracking-[-0.05em]">{mmss(t.endAt - now)}</Num>
          <p className="mt-2 text-[15px] text-ink-soft">Lock the phone now and put it down.</p>
          <div className="mt-3 flex gap-2">
            <Button big kind="outline" className="flex-1 normal-case" onClick={() => void Rack.extendTimer({ seconds: REST_EXTEND_S }).then(setT)}>
              +{REST_EXTEND_S} s
            </Button>
            <Button big kind="outline" className="flex-1" onClick={() => void Rack.skipTimer().then(setT)}>
              Skip
            </Button>
          </div>
        </div>
      ) : (
        !asking && (
          <Button big kind="solid" className="w-full" disabled={!isNative && !demo} onClick={() => void tapStart()}>
            Start 3-minute timer
          </Button>
        )
      )}
      {verdict && !t?.running && (
        <div>
          <p className="label mb-2 text-ink-soft">Last time it rang{demo ? ' · example' : ''}</p>
          <ul className="space-y-1">
            {verdict.lines.map(([ok, text]) => (
              <Mark key={text} ok={ok}>
                {text}
              </Mark>
            ))}
          </ul>
        </div>
      )}
    </TestCard>
  );
}

// ---- 2. Barcode scanner ----

const DEMO_SCAN: ScanResult = { value: '4061458014178', format: 'EAN_13', ms: 2400 };

function ScanTest({ report }: { report: (s: string) => void }) {
  const [ready, setReady] = useState<boolean | null>(demo ? true : null);
  const [res, setRes] = useState<ScanResult | null>(demo ? DEMO_SCAN : null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (isNative) void Rack.scannerReady().then((r) => setReady(r.barcode && r.text)).catch(() => setReady(false));
  }, []);

  const scan = async () => {
    setErr(null);
    try {
      const r = await Rack.scanBarcode();
      if (r.cancelled) return;
      setRes(r);
      report(`Scanned ${r.value} (${r.format}), ${secs(r.ms ?? 0)} from tap to result.`);
    } catch (e) {
      setErr((e as Error).message);
      report(`Scanner failed: ${(e as Error).message}`);
    }
  };

  return (
    <TestCard n="02" title="Barcode scanner">
      <p className="text-[16px] leading-relaxed">Scan any pack in the kitchen. The camera should open straight away, without asking for permission.</p>
      {!isNative && !demo && ONLY_PHONE}
      {ready === false && (
        <Box warn>
          Google Play services is still fetching the scanner. It started when Rack was installed and usually takes a minute on Wi-Fi.
          <Button kind="quiet" className="mt-1 -ml-4" onClick={() => void Rack.prepareScanner().then(() => toast('Downloading. Try again in a minute.', 3000))}>
            Fetch it now
          </Button>
        </Box>
      )}
      <Button big kind="solid" className="w-full" disabled={!isNative && !demo} onClick={() => void scan()}>
        Scan a barcode
      </Button>
      {res?.value && (
        <ul className="space-y-1">
          <Mark ok>
            Read <b className="font-mono font-semibold">{res.value}</b> ({res.format?.replace('_', '-')})
          </Mark>
          <Mark ok={(res.ms ?? 0) < 6000}>{secs(res.ms ?? 0)} from tap to result, including aiming</Mark>
        </ul>
      )}
      {err && <p className="text-[15px] text-ink">{err}. Make sure Google Play services is up to date, then try again.</p>}
    </TestCard>
  );
}

// ---- 3. Nutrition label ----

const DEMO_LABEL: LabelReading = {
  values: { kcal: 377, fat: 6.2, satFat: 1.1, carbs: 62, sugar: 1, fibre: 9.8, protein: 13, salt: 0.01 },
  column: 'per 100 g',
  notes: ['Salt is printed as “less than 0.01”, so 0.01 is used.'],
  plausible: true,
};

const ORDER: Nutrient[] = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'satFat', 'fibre', 'salt'];

function LabelTest({ report }: { report: (s: string) => void }) {
  const [reading, setReading] = useState<LabelReading | null>(demo ? DEMO_LABEL : null);
  const [lines, setLines] = useState<OcrLine[]>([]);
  const [ms, setMs] = useState(demo ? 640 : 0);
  const [showRaw, setShowRaw] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const shoot = async () => {
    setErr(null);
    try {
      const r = await Rack.readLabel();
      if (r.cancelled || !r.lines) return;
      const l = readLabel(r.lines);
      setLines(r.lines);
      setReading(l);
      setMs(r.ms ?? 0);
      const v = ORDER.filter((k) => l.values[k] !== undefined).map((k) => `${k} ${l.values[k]}`);
      report(`Label (${l.column}, read in ${secs(r.ms ?? 0)}): ${v.join(', ') || 'nothing'}. ${l.notes.join(' ')} Words seen: ${wordsOf(r.lines).length}.`);
    } catch (e) {
      setErr((e as Error).message);
      report(`Label reading failed: ${(e as Error).message}`);
    }
  };

  return (
    <TestCard n="03" title="Read a nutrition label">
      <p className="text-[16px] leading-relaxed">
        Photograph the nutrition table on a German pack: hold the phone straight and let the table fill most of the photo. Then check
        the numbers below against the pack.
      </p>
      {!isNative && !demo && ONLY_PHONE}
      <Button big kind="solid" className="w-full" disabled={!isNative && !demo} onClick={() => void shoot()}>
        Photograph a label
      </Button>
      {err && <p className="text-[15px] text-ink">{err}. Try again with more light.</p>}
      {reading && (
        <div>
          <p className="label mb-2 text-ink-soft">
            Per 100 g{reading.column === 'first column' ? ' · first column, no heading found' : ''}
            {demo ? ' · example' : ''}
          </p>
          <dl className="grid grid-cols-2 gap-x-5 border-t-2 border-ink text-[15px]">
            {ORDER.map((k) => (
              <div key={k} className={`flex justify-between border-b border-rule py-1.5 ${k === 'kcal' || k === 'protein' ? 'font-semibold' : ''}`}>
                <dt>{NAMES[k]}</dt>
                <dd className="font-mono">{reading.values[k] === undefined ? '–' : `${reading.values[k]}${k === 'kcal' ? '' : ' g'}`}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-3 space-y-1">
            <Mark ok={reading.plausible}>{reading.plausible ? 'The numbers agree with each other' : 'Something is missing or doesn’t add up'}</Mark>
            {reading.notes.map((n) => (
              <Mark key={n} ok={!n.startsWith('Check:') && !n.startsWith('Couldn')}>
                {n.replace(/^Check: /, '')}
              </Mark>
            ))}
            <Mark ok={ms < 3000}>Read in {secs(ms)}, on the phone, offline</Mark>
          </ul>
          {lines.length > 0 && (
            <>
              <Button kind="quiet" className="-ml-4" onClick={() => setShowRaw((x) => !x)}>
                {showRaw ? 'Hide' : 'Show'} what the phone read
              </Button>
              {showRaw && <pre className="max-h-64 overflow-auto bg-fill p-3 font-mono text-[12px] leading-snug whitespace-pre-wrap">{lines.map((l) => l.text).join('\n')}</pre>}
            </>
          )}
        </div>
      )}
    </TestCard>
  );
}

// ---- Storage ----

function StorageCard({ report }: { report: (s: string) => void }) {
  const [kept, setKept] = useState<boolean | null>(demo ? true : null);
  useEffect(() => {
    if (demo) return;
    void (async () => {
      const kept = (await navigator.storage?.persist?.().catch(() => false)) ?? false;
      setKept(kept);
      report(`Storage: ${kept ? 'kept permanently' : 'normal app storage (the extra promise isn’t offered here)'}.`);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (kept === null) return null;
  return (
    <Section label="Storage">
      <div className="flex items-start gap-3">
        <p className="flex-1 text-[16px] leading-relaxed">
          {kept
            ? 'Android keeps Rack’s data permanently. It is only removed if you uninstall the app or clear its data.'
            : 'Rack’s data is in its own storage on the phone, which only goes if you uninstall Rack or clear its data. The extra “keep permanently” promise isn’t offered to apps like Rack, which is normal. The daily backup covers the rest. Nothing to do.'}
        </p>
      </div>
    </Section>
  );
}

export function PhoneTestsScreen({ nav }: { nav: Nav }) {
  const results = useRef<Results>({});
  const report = (k: keyof Results) => (s: string) => {
    results.current[k] = s;
  };
  const copy = async () => {
    const r = results.current;
    const text = ['Rack phone tests', `Timer: ${r.timer ?? 'not run'}`, `Scanner: ${r.scan ?? 'not run'}`, `Label: ${r.label ?? 'not run'}`, r.storage ?? ''].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied. Paste it into the chat.');
    } catch {
      toast('Couldn’t copy. Take a screenshot instead.');
    }
  };
  return (
    <Screen title="Phone tests" subtitle="Three things that have to work on your Pixel" onBack={nav.back}>
      <TimerTest report={report('timer')} />
      <ScanTest report={report('scan')} />
      <LabelTest report={report('label')} />
      <StorageCard report={report('storage')} />
      <Section>
        <Button kind="outline" className="w-full" onClick={() => void copy()}>
          <Copy size={18} strokeWidth={1.8} /> Copy all results
        </Button>
      </Section>
    </Screen>
  );
}
