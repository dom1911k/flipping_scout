import { useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { isNative, Rack } from './native';

/**
 * Light or dark, following the phone. The browser's own signal is used when it works; on
 * the phone Android is also asked directly, whenever the app comes back to the front.
 */
export function useSystemTheme() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const set = (dark: boolean) => document.documentElement.classList.toggle('dark', dark);
    const check = () => {
      if (isNative) void Rack.systemDark().then((r) => set(r.dark)).catch(() => set(mq.matches));
      else set(mq.matches);
    };
    check();
    mq.addEventListener('change', check);
    const sub = CapApp.addListener('resume', check);
    return () => {
      mq.removeEventListener('change', check);
      void sub.then((s) => s.remove());
    };
  }, []);
}
