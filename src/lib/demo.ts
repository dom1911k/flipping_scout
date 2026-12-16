import { isNative } from './native';

/**
 * Made-up data for the screenshot tool (scripts/screens.mjs), which runs the app in a
 * browser where the phone's own parts don't exist. Never on the phone.
 */
export const demo = !isNative && typeof localStorage !== 'undefined' && localStorage.getItem('rack.demo') === '1';
