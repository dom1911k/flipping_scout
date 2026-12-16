import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { ChartLine, Dumbbell, Sun, Utensils } from 'lucide-react';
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
import { startAutoBackup } from './lib/autoBackup';
import { useSystemTheme } from './lib/theme';

export type Tab = 'today' | 'train' | 'eat' | 'progress';
export type Page = 'settings' | 'data' | 'phoneTests';

type Params = Record<string, string>;
interface Entry {
  page: Page;
  params: Params;
}

export interface Nav {
  open: (p: Page, params?: Params) => void;
  back: () => void;
  tab: (t: Tab) => void;
}

const TABS: { id: Tab; label: string; Icon: typeof Sun }[] = [
  { id: 'today', label: 'Today', Icon: Sun },
  { id: 'train', label: 'Train', Icon: Dumbbell },
  { id: 'eat', label: 'Eat', Icon: Utensils },
  { id: 'progress', label: 'Progress', Icon: ChartLine },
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
    return startAutoBackup();
  }, []);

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

  let content;
  if (page === 'settings') content = <SettingsScreen nav={nav} />;
  else if (page === 'data') content = <DataScreen nav={nav} />;
  else if (page === 'phoneTests') content = <PhoneTestsScreen nav={nav} />;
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
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id && !page;
            return (
              <button
                key={id}
                onClick={() => nav.tab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] font-semibold ${
                  active ? 'text-accent' : 'text-ink-faint'
                }`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? 'bg-accent-soft' : ''}`}>
                  <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className="max-w-full truncate px-0.5">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
