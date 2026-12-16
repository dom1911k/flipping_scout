import { useEffect, useRef, useState } from 'react';
import { FileUp, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { toast } from '../components/Toast';
import { Button, Card, Screen, SectionTitle } from '../components/ui';
import { backupNow, outsideCopyText, whenText } from '../lib/autoBackup';
import { backupFileName, exportAll, importAll, parseBackup, rowCount } from '../lib/backup';
import { db, TABLES } from '../lib/db';
import { dayKey } from '../lib/day';
import { isNative, Rack, type BackupInfo } from '../lib/native';
import { currentVersion } from '../lib/update';

const kb = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

async function hasData() {
  for (const t of TABLES) if ((await db.table(t).count()) > 0) return true;
  return false;
}

/** §11: daily backups, a copy outside the phone, and restoring (also on a new phone). */
export function DataScreen({ nav }: { nav: Nav }) {
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = () => {
    if (isNative) void Rack.backups().then(setInfo).catch(() => undefined);
  };
  useEffect(refresh, []);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await work();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const backUp = () =>
    run(async () => {
      await backupNow('daily', true);
      toast('Backed up.');
    });

  const send = () =>
    run(async () => {
      const text = JSON.stringify(await exportAll(db, await currentVersion()));
      const name = backupFileName(dayKey());
      if (isNative) await Rack.shareBackup({ name, text });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        a.download = name;
        a.click();
        URL.revokeObjectURL(a.href);
      }
    });

  const restore = (text: string) =>
    run(async () => {
      const b = parseBackup(text);
      const from = new Date(b.exportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      const ok = await ask({
        title: 'Restore this backup?',
        text: (
          <>
            It holds {rowCount(b)} entries, from {from}. Everything in Rack now is replaced by it.
            {isNative && ' What you have now is saved first, as a before-restore file in the same folder.'}
          </>
        ),
        action: 'Restore',
        danger: true,
      });
      if (!ok) return;
      if (isNative && (await hasData())) await backupNow('before-restore');
      await importAll(db, b);
      toast('Restored.', 3000);
    });

  const pick = () => {
    if (!isNative) return fileInput.current?.click();
    void run(async () => {
      const r = await Rack.pickFile();
      if (r.cancelled || r.text === undefined) return;
      await restore(r.text);
    });
  };

  const files = info?.files ?? [];
  return (
    <Screen title="Data and backup" onBack={nav.back}>
      {msg && (
        <Card className="border-warn/40 bg-warn-soft" >
          <p role="alert" className="text-[15px] leading-relaxed text-ink">
            {msg}
          </p>
        </Card>
      )}

      <Card>
        <div className="flex items-start gap-3">
          <ShieldCheck size={22} className="mt-0.5 text-accent" />
          <div className="flex-1">
            <h2 className="text-[19px]">Daily backup</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
              {isNative ? (
                <>Every day to {info?.folder ?? 'Documents/Rack/Backups'}. The last 7 days are kept.</>
              ) : (
                <>On the phone, Rack backs up every day to Documents/Rack/Backups. Not in this browser preview.</>
              )}
            </p>
            {isNative && (
              <p className="mt-2 text-[15px]">
                Last backup: <b>{info?.lastAt ? whenText(info.lastAt) : 'not yet'}</b>
              </p>
            )}
            {info?.lastError && (
              <p className="mt-2 text-[14px] leading-snug text-ink">
                The last backup didn’t work ({info.lastError}). Tap Back up now to try again.
              </p>
            )}
          </div>
        </div>
        {isNative && (
          <Button kind="outline" className="mt-3 w-full" onClick={() => void backUp()} disabled={busy}>
            Back up now
          </Button>
        )}
      </Card>

      <Card>
        <div className="flex items-start gap-3">
          <Send size={22} className="mt-0.5 text-accent" />
          <div className="flex-1">
            <h2 className="text-[19px]">A copy outside this phone</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">A backup that only exists on the phone is lost with the phone. Send one to Drive or by mail now and then.</p>
            {isNative && (
              <p className="mt-2 text-[15px]">
                Last copy outside this phone: <b>{outsideCopyText(info?.lastSentAt ?? 0)}</b>
              </p>
            )}
          </div>
        </div>
        <Button className="mt-3 w-full" onClick={() => void send()} disabled={busy}>
          <Send size={18} /> Send backup
        </Button>
      </Card>

      <SectionTitle>Restore</SectionTitle>
      <p className="px-1 text-[15px] leading-relaxed text-ink-soft">
        Replaces everything in Rack with a backup. On a new phone, choose the file from Documents/Rack/Backups or from where you sent
        it.
      </p>
      {files.map((f) => (
        <button
          key={f.uri}
          disabled={busy}
          onClick={() => void run(async () => restore((await Rack.readFile({ uri: f.uri })).text))}
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left active:bg-line/40"
        >
          <RotateCcw size={20} className="text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold">{f.name}</span>
            <span className="block text-[14px] text-ink-soft">
              {whenText(f.at)} · {kb(f.bytes)}
            </span>
          </span>
        </button>
      ))}
      <Button kind="outline" className="w-full" onClick={pick} disabled={busy}>
        <FileUp size={18} /> Choose a backup file…
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void f.text().then(restore);
        }}
      />
    </Screen>
  );
}
