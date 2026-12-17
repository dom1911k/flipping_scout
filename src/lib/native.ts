import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * Rack's own Android code (RackPlugin.kt), seen from the app. In the browser (development,
 * screenshots) the plugin isn't there: check `isNative` before calling.
 */

export const isNative = Capacitor.isNativePlatform();

export interface BackupFile {
  name: string;
  uri: string;
  at: number;
  bytes: number;
}

export interface BackupInfo {
  /** "Documents/Rack/Backups" */
  folder: string;
  files: BackupFile[];
  lastAt: number;
  lastName: string | null;
  lastError: string | null;
  /** When a backup was last handed to another app (Drive, mail) through "Send backup". */
  lastSentAt: number;
  /** Set when this call wrote a file. */
  written?: string | null;
}

export interface TimerState {
  running: boolean;
  /** When the timer rings (epoch ms), while running. */
  endAt: number;
  startedAt: number;
  title: string;
  /** The last time a timer rang: for the phone test. */
  lastRing: RingReport | null;
}

export interface RingReport {
  /** When it should have rung. */
  dueAt: number;
  /** When it rang. */
  firedAt: number;
  /** The screen was on when it rang. */
  screenOn: boolean;
  /** Rack was on screen when it rang. */
  appVisible: boolean;
  /** Seconds the timer was set to, including any +30 s. */
  seconds: number;
  vibrated: boolean;
  sound: boolean;
}

export interface ScanResult {
  cancelled?: boolean;
  value?: string;
  /** "EAN_13", "UPC_A", … */
  format?: string;
  /** From the tap to the result. */
  ms?: number;
}

export interface OcrElement {
  text: string;
  /** left, top, right, bottom in image pixels */
  box: [number, number, number, number];
}
export interface OcrLine extends OcrElement {
  elements: OcrElement[];
}
export interface OcrResult {
  cancelled?: boolean;
  lines?: OcrLine[];
  width?: number;
  height?: number;
  /** Time spent reading the photo (not taking it). */
  ms?: number;
}

export interface RackPlugin {
  systemDark(): Promise<{ dark: boolean }>;
  /** Keeps the screen on while true (the workout screen). */
  keepAwake(o: { on: boolean }): Promise<void>;

  writeBackup(o: { text: string; kind: 'daily' | 'before-restore'; day: string; keep: number }): Promise<BackupInfo>;
  backups(): Promise<BackupInfo>;
  readFile(o: { uri: string }): Promise<{ text: string }>;
  pickFile(): Promise<{ text?: string; name?: string; cancelled?: boolean }>;
  shareBackup(o: { name: string; text: string }): Promise<void>;

  notificationsAllowed(): Promise<{ allowed: boolean }>;
  askNotifications(): Promise<{ allowed: boolean }>;
  startTimer(o: { seconds: number; title: string; text: string }): Promise<TimerState>;
  extendTimer(o: { seconds: number }): Promise<TimerState>;
  skipTimer(): Promise<TimerState>;
  timer(): Promise<TimerState>;

  scannerReady(): Promise<{ barcode: boolean; text: boolean }>;
  prepareScanner(): Promise<{ started: boolean }>;
  scanBarcode(): Promise<ScanResult>;
  readLabel(): Promise<OcrResult>;

  /** Meal reminders (§6.1): Android schedules them and keeps the answers until Rack opens. */
  setReminders(o: {
    meals: { id: string; name: string; time: string; main: boolean; usualWeekday: string; usualWeekend: string }[];
    delayMin: number;
    quietFrom: string;
    quietTo: string;
    maxPerDay: number;
  }): Promise<void>;
  setLogged(o: { day: string; meals: string[] }): Promise<void>;
  takeReminderAnswers(): Promise<{ answers: { day: string; meal: string; answer: 'usual' | 'skipped'; at: number }[] }>;
  /** A barcode scanned from the app icon's "Scan" shortcut before the app was ready. */
  takeShortcutScan(): Promise<ScanResult & { pending?: boolean }>;

  /** GET with Rack's own User-Agent, to Open Food Facts only. */
  httpGet(o: { url: string }): Promise<{ status: number; text: string }>;

  addListener(event: 'timer', cb: (s: TimerState) => void): Promise<PluginListenerHandle>;
  /** "Ate my usual" or "Skipped" was tapped in a notification while Rack is open. */
  addListener(event: 'reminderAnswer', cb: () => void): Promise<PluginListenerHandle>;
}

export const Rack = registerPlugin<RackPlugin>('Rack');
