import { GYM_PRESET } from './tuning';
import type { Exercise, Gym, Need } from './types';

/** The gym the quick start begins with (§4 step 2). */
export function presetGym(id = 'home'): Gym {
  return {
    id,
    name: 'Home',
    safetyBars: true,
    barbell: true,
    pullupBar: true,
    bench: 'adjustable',
    bar: GYM_PRESET.bar,
    plates: GYM_PRESET.plates.map((p) => ({ ...p })),
    dumbbells: { ...GYM_PRESET.dumbbells },
    bands: GYM_PRESET.bands.map((b) => ({ ...b })),
  };
}

/** A second profile for travel: bands and bodyweight only (§4). */
export function travelGym(id: string, bands: Gym['bands']): Gym {
  return {
    id,
    name: 'Travel',
    safetyBars: false,
    barbell: false,
    pullupBar: false,
    bench: 'none',
    bar: 0,
    plates: [],
    dumbbells: { kind: 'none' },
    bands: bands.map((b) => ({ ...b })),
  };
}

/** Does this gym have what the exercise needs? */
export function has(gym: Gym, need: Need): boolean {
  switch (need) {
    case 'barbell':
      return gym.barbell;
    case 'rack':
      return gym.barbell; // the barbell lives in the cage
    case 'dumbbells':
      return gym.dumbbells.kind !== 'none';
    case 'bands':
      return gym.bands.length > 0;
    case 'bench':
      return gym.bench !== 'none';
    case 'incline':
      return gym.bench === 'adjustable';
    case 'pullup':
      return gym.pullupBar;
  }
}

export const canDo = (gym: Gym, e: Exercise) => e.needs.every((n) => has(gym, n));

/** Bands from lightest to heaviest, in the order they were listed within a level. */
export function bandsByLevel(gym: Gym) {
  const rank = { light: 0, medium: 1, heavy: 2 } as const;
  return [...gym.bands].map((b, i) => ({ b, i })).sort((x, y) => rank[x.b.level] - rank[y.b.level] || x.i - y.i).map((x) => x.b);
}
