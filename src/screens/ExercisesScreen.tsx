import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { Seg, TextField } from '../components/inputs';
import { Sheet } from '../components/Sheet';
import { toast } from '../components/Toast';
import { Button, Empty, KV, Screen, Section, Skeleton } from '../components/ui';
import { canDo } from '../engine/gym';
import { PATTERN_NAMES, videoSearchUrl } from '../engine/library';
import { fill, programme } from '../engine/programme';
import { bests } from '../engine/records';
import type { Exercise, LoadType, Need, Pattern, Pref } from '../engine/types';
import { db, setMeta } from '../lib/db';
import { fmtKg } from '../lib/num';
import { setsLine } from '../lib/session';
import { activeGym, addCustomExercise, allExercises, exerciseById, fillContext, getSettings, historyFor, pastRecords, prefs, saveSetupNote, setPref, setupNote } from '../lib/training';
import { dayName } from './HistoryScreen';

export const PREFS: { value: Pref; label: string }[] = [
  { value: 'like', label: 'Like it' },
  { value: 'fine', label: 'Fine' },
  { value: 'dont', label: 'Don’t want to' },
  { value: 'cant', label: 'Can’t now' },
];

const NEEDS: Record<Need, string> = { barbell: 'barbell', rack: 'cage', dumbbells: 'dumbbells', bands: 'bands', bench: 'bench', incline: 'adjustable bench', pullup: 'pull-up bar' };
const equipment = (e: Exercise) => (e.needs.length ? e.needs.map((n) => NEEDS[n]).join(', ') : 'bodyweight');

/** §5.2 the exercise library, and §4 "the exercises of my first week" with how I feel about them. */
export function ExercisesScreen({ nav, week }: { nav: Nav; week?: string }) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const data = useLiveQuery(async () => {
    const [list, p, gym, s] = await Promise.all([allExercises(), prefs(), activeGym(), getSettings()]);
    let firstWeek: Exercise[] = [];
    if (week && s) {
      const ctx = { ...(await fillContext(gym)), prefs: {} };
      // Fill with everything "Fine" so a "Don't want to" here doesn't make the exercise vanish from the list.
      const seen = new Map<string, Exercise>();
      for (const t of programme(s.programmeId).sessions) for (const b of fill(t, ctx)) for (const f of b) seen.set(f.exercise.id, f.exercise);
      firstWeek = [...seen.values()];
    }
    return { list, p, gym, firstWeek };
  }, [week]);
  if (!data) return <Screen title="Exercises" onBack={nav.back}><Skeleton /></Screen>;
  const { list, p, gym, firstWeek } = data;

  if (week)
    return (
      <Screen title="Your first week" subtitle="Everything is “Fine” until you say otherwise. Only “Like it” and “Fine” are ever suggested." onBack={nav.back}>
        {firstWeek.map((e) => (
          <section key={e.id} className="space-y-2 border-b border-rule py-3">
            <button onClick={() => nav.open('exercise', { id: e.id })} className="text-left text-[18px] font-medium underline decoration-rule decoration-[1.5px] underline-offset-4">
              {e.name}
            </button>
            <Seg options={PREFS} value={p[e.id] ?? 'fine'} onChange={(v) => void setPref(e.id, v)} />
          </section>
        ))}
        <p className="pt-3 text-[14px] text-ink-soft">A “Don’t want to” or “Can’t now” swaps it for the next best one in that slot.</p>
        <div className="pt-3">
          <Button
            big
            className="w-full"
            onClick={async () => {
              await setMeta('prefsCardDone', true);
              nav.back();
            }}
          >
            Done
          </Button>
        </div>
      </Screen>
    );

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = list.filter((e) => words.every((w) => `${e.name} ${PATTERN_NAMES[e.pattern]} ${e.muscles.join(' ')}`.toLowerCase().includes(w)));
  const patterns = [...new Set(shown.map((e) => e.pattern))];
  return (
    <Screen title="Exercises" onBack={nav.back}>
      <div className="flex gap-2 pt-3">
        <div className="flex-1">
          <TextField placeholder="Search: row, chest, band …" value={q} onChange={setQ} />
        </div>
        <Button kind="outline" onClick={() => setAdding(true)}>
          + Own
        </Button>
      </div>
      {!shown.length && (
        <Empty label="No match" title="Nothing found">
          <p>Try a shorter word, or add it as your own exercise.</p>
        </Empty>
      )}
      {patterns.map((pt) => (
        <Section key={pt} label={PATTERN_NAMES[pt]}>
          <div>
            {shown
              .filter((e) => e.pattern === pt)
              .map((e) => {
                const can = canDo(gym, e);
                const pref = p[e.id];
                return (
                  <button key={e.id} onClick={() => nav.open('exercise', { id: e.id })} className="flex min-h-12 w-full items-baseline gap-3 border-t border-rule py-2 text-left first:border-t-0 active:bg-fill">
                    <span className={`min-w-0 flex-1 text-[16.5px] ${can ? '' : 'text-ink-soft'}`}>
                      {e.name}
                      {e.custom && <span className="label ml-2 text-[10px] text-ink-soft">own</span>}
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] text-ink-soft">
                      {!can ? 'not with this gym' : pref && pref !== 'fine' ? PREFS.find((x) => x.value === pref)!.label.toLowerCase() : ''}
                    </span>
                  </button>
                );
              })}
          </div>
        </Section>
      ))}
      {adding && (
        <AddExerciseSheet
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            nav.open('exercise', { id });
          }}
        />
      )}
    </Screen>
  );
}

const LOADS: { value: LoadType; label: string; needs: Need[] }[] = [
  { value: 'barbell', label: 'Barbell', needs: ['barbell'] },
  { value: 'dumbbell', label: 'Dumbbells', needs: ['dumbbells'] },
  { value: 'band', label: 'Band', needs: ['bands'] },
  { value: 'bodyweight', label: 'Body', needs: [] },
];

function AddExerciseSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState<Pattern>('hpush');
  const [load, setLoad] = useState<LoadType>('dumbbell');
  const [bench, setBench] = useState(false);
  return (
    <Sheet title="Your own exercise" onClose={onClose}>
      <TextField label="Name" placeholder="Landmine press" value={name} onChange={setName} />
      <div className="space-y-2">
        <div className="label">Movement (decides what it can swap with)</div>
        <select value={pattern} onChange={(e) => setPattern(e.target.value as Pattern)} className="min-h-12 w-full border-[1.5px] border-ink bg-bg px-2 text-[16px]">
          {Object.entries(PATTERN_NAMES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <div className="label">With</div>
        <Seg options={LOADS} value={load} onChange={setLoad} />
        <button aria-pressed={bench} onClick={() => setBench(!bench)} className="flex min-h-12 w-full items-center gap-3 text-left text-[16px] active:bg-fill">
          <i className={`h-6 w-6 border-[1.5px] border-ink ${bench ? 'bg-ink' : ''}`} aria-hidden />
          Needs a bench
        </button>
      </div>
      <Button
        big
        kind="solid"
        className="w-full"
        disabled={!name.trim()}
        onClick={async () => {
          const e = await addCustomExercise({
            name: name.trim(),
            pattern,
            needs: [...LOADS.find((l) => l.value === load)!.needs, ...(bench ? (['bench'] as Need[]) : [])],
            load,
            muscles: [],
            secondary: [],
            reps: [8, 12],
            cues: [],
            joints: [],
          });
          toast('Added. It’s offered as a swap for its movement.');
          onAdded(e.id);
        }}
      >
        Add
      </Button>
    </Sheet>
  );
}

/** One exercise: how I feel about it, cues, a video search, my set-up note, bests and recent sets. */
export function ExerciseScreen({ nav, id }: { nav: Nav; id: string }) {
  const data = useLiveQuery(async () => {
    const e = await exerciseById(id);
    if (!e) return null;
    const [p, note, history, old] = await Promise.all([prefs(), setupNote(id), historyFor(id), pastRecords(id)]);
    return { e, pref: p[id] ?? 'fine', note, history: history.sort((a, b) => (a.day < b.day ? 1 : -1)), b: bests(history, old) };
  }, [id]);
  const [note, setNote] = useState<string | null>(null);
  if (data === undefined) return <Screen title="" onBack={nav.back}><Skeleton /></Screen>;
  if (data === null) return <Screen title="Not found" onBack={nav.back}><p className="py-6">This exercise no longer exists.</p></Screen>;
  const { e, pref, history, b } = data;
  return (
    <Screen title={e.name} meta={PATTERN_NAMES[e.pattern]} onBack={nav.back}>
      <Section n="01" label="How do you feel about it?">
        <Seg options={PREFS} value={pref} onChange={(v) => void setPref(id, v)} />
      </Section>
      <Section n="02" label="Set-up note" right="shown every time">
        <TextField multiline placeholder="Pins at hole 7, bench on 3, narrow grip" value={note ?? data.note} onChange={setNote} />
        {note !== null && note !== data.note && (
          <Button
            kind="solid"
            className="w-full"
            onClick={async () => {
              await saveSetupNote(id, note);
              setNote(null);
            }}
          >
            Save note
          </Button>
        )}
      </Section>
      {e.cues.length > 0 && (
        <Section n="03" label="How">
          <ul className="space-y-1.5 text-[16px] leading-snug">
            {e.cues.map((c) => (
              <li key={c} className="flex gap-2">
                <span aria-hidden>–</span>
                {c}
              </li>
            ))}
          </ul>
          <a href={videoSearchUrl(e)} target="_blank" rel="noreferrer" className="label inline-flex min-h-12 items-center underline decoration-[1.5px] underline-offset-4">
            Search for a video ↗
          </a>
        </Section>
      )}
      <Section label="About">
        <div>
          {e.muscles.length > 0 && <KV k="Works">{[...e.muscles, ...e.secondary].join(', ')}</KV>}
          <KV k="Needs">{equipment(e)}</KV>
          <KV k="Reps">
            {e.reps[0]}–{e.reps[1]}
            {e.seconds ? ' seconds' : ''}
            {e.perSide ? ' each side' : ''}
          </KV>
          {e.joints.length > 0 && <KV k="Loads">{e.joints.join(', ')}</KV>}
        </div>
      </Section>
      {(b.sinceReturn || b.allTime) && (
        <Section label="Bests" right="estimated max">
          <div>
            {b.sinceReturn && (
              <KV k="Since return">
                {fmtKg(b.sinceReturn.weight)} kg × {b.sinceReturn.reps} <span className="text-ink-soft">· {fmtKg(Math.round(b.sinceReturn.max))} kg</span>
              </KV>
            )}
            {b.allTime && b.allTime !== b.sinceReturn && (
              <KV k="All-time">
                {fmtKg(b.allTime.weight)} kg × {b.allTime.reps} <span className="text-ink-soft">· {fmtKg(Math.round(b.allTime.max))} kg{b.allTime.old ? `, ${b.allTime.old.when}` : ''}</span>
              </KV>
            )}
          </div>
        </Section>
      )}
      {history.length > 0 && (
        <Section label="Recent">
          <div>
            {history.slice(0, 6).map((h, i) => (
              <KV key={i} k={dayName(h.day)}>
                <span className="font-mono text-[14px]">{setsLine(e, h.sets)}</span>
                {h.role !== 'accessory' && <span className="text-ink-soft"> · {h.role === 'heavy' ? 'heavy' : 'lighter'}</span>}
              </KV>
            ))}
          </div>
        </Section>
      )}
      {e.custom && (
        <div className="pt-4">
          <Button
            kind="outline"
            className="w-full"
            onClick={async () => {
              if (await ask({ title: `Delete ${e.name}?`, text: 'Sessions where you did it keep their sets.', action: 'Delete', danger: true })) {
                await db.exercises.delete(id);
                nav.back();
              }
            }}
          >
            Delete this exercise
          </Button>
        </div>
      )}
    </Screen>
  );
}
