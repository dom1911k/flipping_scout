import { App as CapApp } from '@capacitor/app';
import { toast } from '../components/Toast';
import { usualFor } from '../engine/food';
import { dayKey } from './day';
import { lightTap } from './haptics';
import { isNative, Rack } from './native';
import { openFromAnywhere, requestAdd } from './navBus';

/**
 * §6.2 long-pressing the app icon: Scan, Usual breakfast, Start workout. And "Open" in a meal
 * reminder. They arrive as rack:// links.
 *
 * Scan opens the camera straight away from Android (MainActivity), before Rack has even
 * loaded, so there's no screen in between. The barcode waits there until Rack asks for it.
 */
export async function openLink(url: string): Promise<void> {
  const u = url.replace(/^rack:\/\//, '');
  if (u === 'scan') {
    const r = await Rack.takeShortcutScan().catch(() => ({ cancelled: true }) as { value?: string; cancelled?: boolean });
    if (!r.value) return;
    openFromAnywhere({ tab: 'eat' });
    requestAdd({ code: r.value });
  } else if (u === 'usual-breakfast') await usualBreakfast();
  else if (u === 'workout') openFromAnywhere({ tab: 'today', then: 'start' });
  else if (u.startsWith('add/')) {
    openFromAnywhere({ tab: 'eat' });
    requestAdd({ meal: decodeURIComponent(u.slice(4)) });
  }
}

/** One tap from the home screen. It only counts because I tapped it, and Undo is right there. */
async function usualBreakfast() {
  const food = await import('./food');
  const day = dayKey();
  const anchors = await food.anchors();
  const breakfast = anchors.find((a) => a.id === 'breakfast') ?? [...anchors].sort((a, b) => (a.time < b.time ? -1 : 1))[0];
  openFromAnywhere({ tab: 'today' });
  const already = (await food.entriesOn(day)).some((e) => e.meal === breakfast.id && !e.planned);
  if (already) return void toast(`${breakfast.name} is already logged today.`, 2500);
  const u = usualFor(await food.usualMeals(), breakfast.id, day);
  if (!u) return openFromAnywhere({ page: 'meal', params: { id: 'new', usual: breakfast.id } });
  const e = await food.logUsual(u, day);
  lightTap();
  toast(`${u.name} logged.`, { undo: () => food.deleteEntry(e.id) });
}

/** Listens for rack:// links: the one Rack was opened with, and any that come while it runs. */
export function startShortcuts(): () => void {
  if (!isNative) return () => undefined;
  void CapApp.getLaunchUrl().then((r) => {
    if (r?.url) void openLink(r.url);
  });
  const sub = CapApp.addListener('appUrlOpen', ({ url }) => void openLink(url));
  return () => void sub.then((s) => s.remove());
}
