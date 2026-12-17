import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { TodayScreen } from './screens/TodayScreen';
import { TrainScreen } from './screens/TrainScreen';
import { EatScreen } from './screens/EatScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { DataScreen } from './screens/DataScreen';
import { PhoneTestsScreen } from './screens/PhoneTestsScreen';
import { Toasts } from './components/Toast';
import { ConfirmHost } from './components/Confirm';
import { ErrorBoundary } from './components/ErrorBoundary';
import { closeTopSheet } from './components/Sheet';
import { useLiveQuery } from 'dexie-react-hooks';
import { startAutoBackup } from './lib/autoBackup';
import { getMeta } from './lib/db';
import { activeSession } from './lib/session';
import { STALE_MS } from './lib/overview';
import { useSystemTheme } from './lib/theme';
import { QuickStart } from './screens/QuickStart';
import { WorkoutScreen } from './screens/WorkoutScreen';
import { StartScreen } from './screens/StartScreen';
import { EndScreen } from './screens/EndScreen';
import { HistoryScreen, SessionScreen, LogPastScreen } from './screens/HistoryScreen';
import { ExerciseScreen, ExercisesScreen } from './screens/ExercisesScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { GymScreen, GymsScreen } from './screens/GymScreen';
import { MeScreen, TrainingSettingsScreen } from './screens/TrainingSettingsScreen';
import { MealTimesScreen, MealScreen, MealsScreen } from './screens/MealScreens';
import { WeightScreen } from './screens/WeightScreen';
import { EatingScreen, FoodDataScreen, FoodWeekScreen, RemindersScreen } from './screens/FoodScreens';
import { onOpenRequest } from './lib/navBus';
import { startReminders } from './lib/reminders';
import { startShortcuts } from './lib/shortcuts';

export type Tab = 'today' | 'train' | 'eat' | 'progress';
export type Page =
  | 'settings'
  | 'data'
  | 'phoneTests'
  | 'start'
  | 'workout'
  | 'end'
  | 'history'
  | 'session'
  | 'logPast'
  | 'exercises'
  | 'exercise'
  | 'records'
  | 'gyms'
  | 'gym'
  | 'trainingSettings'
  | 'me'
  | 'mealTimes'
  | 'meals'
  | 'meal'
  | 'weight'
  | 'foodWeek'
  | 'foodData'
  | 'eating'
  | 'reminders';

type Params = Record<string, string>;
interface Entry {
  page: Page;
  params: Params;
}

export interface Nav {
  open: (p: Page, params?: Params) => void;
  /** Opens a page in place of the current one (start → workout → end), so back skips it. */
  replace: (p: Page, params?: Params) => void;
  back: () => void;
  tab: (t: Tab) => void;
}

// Words only, like the tabs of a ring binder. The open one gets the orange marker.
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'train', label: 'Train' },
  { id: 'eat', label: 'Eat' },
  { id: 'progress', label: 'Progress' },
];

// Where each screen was scrolled to, so coming back from a page lands in the same spot.
const scrolls = new Map<string, number>();

export function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [stack, setStack] = useState<Entry[]>([]);
  // Bumped by "Back to Today" on a crashed screen, so even a crashed Today starts fresh.
  const [fresh, setFresh] = useState(0);
  useSystemTheme();
  useEffect(() => {
    // §11: ask Android to keep the app's storage, so the system never clears it on its own.
    void navigator.storage?.persist?.().catch(() => undefined);
    // §5.7: if Android closed the app mid-session, reopen exactly where I was.
    void activeSession().then((s) => s && !s.past && Date.now() - s.touchedAt < STALE_MS && setStack([{ page: 'workout', params: { id: s.id } }]));
    const stops = [startAutoBackup(), startReminders()];
    return () => stops.forEach((s) => s());
  }, []);

  // Pages opened from a sheet, a notification or an app icon shortcut (lib/navBus).
  useEffect(
    () =>
      onOpenRequest((r) => {
        if ('tab' in r) {
          setStack(r.then ? [{ page: r.then as Page, params: {} }] : []);
          setTab(r.tab);
        } else {
          scrolls.set(currentView.current, window.scrollY);
          setStack((s) => [...s, { page: r.page as Page, params: r.params ?? {} }]);
        }
      }),
    [],
  );
  useEffect(() => startShortcuts(), []);

  const top = stack[stack.length - 1];
  const page = top?.page;
  const viewKey = `${tab}/${stack.length}/${page ?? ''}`;
  const currentView = useRef(viewKey);
  currentView.current = viewKey;
  const restoring = useRef(false);
  const goBack = () => {
    restoring.current = true;
    setStack((s) => s.slice(0, -1));
  };

  const nav: Nav = {
    open: (p, params = {}) => {
      scrolls.set(currentView.current, window.scrollY);
      setStack((s) => [...s, { page: p, params }]);
    },
    replace: (p, params = {}) => setStack((s) => [...s.slice(0, -1), { page: p, params }]),
    back: goBack,
    tab: (t) => {
      setStack([]);
      setTab(t);
    },
  };

  // Forward: start at the top. Back: where you were.
  useLayoutEffect(() => {
    if (restoring.current) {
      restoring.current = false;
      window.scrollTo(0, scrolls.get(viewKey) ?? 0);
    } else window.scrollTo(0, 0);
  }, [viewKey]);

  // Android back: close a sheet, then the open page, then go to Today, then leave the app.
  const backState = useRef({ depth: 0, tab });
  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;
  backState.current = { depth: stack.length, tab };
  useEffect(() => {
    const sub = CapApp.addListener('backButton', () => {
      const { depth, tab: t } = backState.current;
      if (closeTopSheet()) return;
      if (depth > 0) goBackRef.current();
      else if (t !== 'today') setTab('today');
      else void CapApp.minimizeApp();
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, []);

  const setupDone = useLiveQuery(() => getMeta('setupDone', false), []);
  if (setupDone === undefined) return null;
  if (!setupDone)
    return (
      <div className="min-h-full">
        <ErrorBoundary screen="quickStart" onHome={() => setFresh((n) => n + 1)}>
          <QuickStart nav={{ ...nav, tab: (t) => (setStack([]), setTab(t)) }} />
        </ErrorBoundary>
        <Toasts />
        <ConfirmHost />
      </div>
    );

  const p = top?.params ?? {};
  let content;
  if (page === 'settings') content = <SettingsScreen nav={nav} />;
  else if (page === 'data') content = <DataScreen nav={nav} />;
  else if (page === 'phoneTests') content = <PhoneTestsScreen nav={nav} />;
  else if (page === 'start') content = <StartScreen nav={nav} t={p.t} />;
  else if (page === 'workout') content = <WorkoutScreen nav={nav} id={p.id} />;
  else if (page === 'end') content = <EndScreen nav={nav} id={p.id} />;
  else if (page === 'history') content = <HistoryScreen nav={nav} />;
  else if (page === 'session') content = <SessionScreen nav={nav} id={p.id} />;
  else if (page === 'logPast') content = <LogPastScreen nav={nav} />;
  else if (page === 'exercises') content = <ExercisesScreen nav={nav} week={p.week} />;
  else if (page === 'exercise') content = <ExerciseScreen nav={nav} id={p.id} />;
  else if (page === 'records') content = <RecordsScreen nav={nav} />;
  else if (page === 'gyms') content = <GymsScreen nav={nav} />;
  else if (page === 'gym') content = <GymScreen nav={nav} id={p.id} />;
  else if (page === 'trainingSettings') content = <TrainingSettingsScreen nav={nav} />;
  else if (page === 'me') content = <MeScreen nav={nav} />;
  else if (page === 'mealTimes') content = <MealTimesScreen nav={nav} />;
  else if (page === 'meals') content = <MealsScreen nav={nav} />;
  else if (page === 'meal') content = <MealScreen nav={nav} id={p.id} usual={p.usual} template={p.template} />;
  else if (page === 'weight') content = <WeightScreen nav={nav} />;
  else if (page === 'foodWeek') content = <FoodWeekScreen nav={nav} />;
  else if (page === 'foodData') content = <FoodDataScreen nav={nav} />;
  else if (page === 'eating') content = <EatingScreen nav={nav} />;
  else if (page === 'reminders') content = <RemindersScreen nav={nav} />;
  else if (tab === 'today') content = <TodayScreen nav={nav} />;
  else if (tab === 'train') content = <TrainScreen nav={nav} />;
  else if (tab === 'eat') content = <EatScreen nav={nav} />;
  else content = <ProgressScreen nav={nav} />;

  return (
    <div className="min-h-full">
      <main key={`${viewKey}/${fresh}`}>
        <ErrorBoundary
          screen={page ?? tab}
          onHome={() => {
            setStack([]);
            setTab('today');
            setFresh((n) => n + 1);
          }}
        >
          {content}
        </ErrorBoundary>
      </main>
      <Toasts />
      <ConfirmHost />
      {page !== 'workout' && <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-bg">
        <div className="mx-auto flex max-w-xl">
          {TABS.map(({ id, label }) => {
            const active = tab === id && !page;
            return (
              <button
                key={id}
                onClick={() => nav.tab(id)}
                aria-current={active ? 'page' : undefined}
                className={`label relative flex min-h-16 min-w-0 flex-1 items-center justify-center active:bg-fill ${active ? 'text-ink' : 'text-ink-soft'}`}
              >
                {active && <span className="absolute inset-x-[18%] -top-0.5 h-[5px] bg-accent" aria-hidden />}
                <span className="max-w-full truncate px-0.5">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>}
    </div>
  );
}
