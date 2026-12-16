import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { isNative } from './native';

/** One short tap: confirms a logged set or meal (§10.6). Nothing else vibrates. */
export function lightTap() {
  if (isNative) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
}
