import { useEffect, useRef, useState } from 'react';
import { FileUp, RotateCcw, Send } from 'lucide-react';
import type { Nav } from '../App';
import { ask } from '../components/Confirm';
import { toast } from '../components/Toast';
import { Box, Button, KV, Screen, Section } from '../components/ui';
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
      {msg && (
        <Section>
          <Box warn>
            <p role="alert">{msg}</p>
          </Box>
        </Section>
      )}

      <Section n="01" label="Daily backup" right={isNative ? 'last 7 days kept' : undefined}>
        {isNative ? (
          <div>
            <KV k="Folder">{info?.folder ?? 'Documents/Rack/Backups'}</KV>
            <KV k="Last">{info?.lastAt ? whenText(info.lastAt) : 'not yet'}</KV>
          </div>
        ) : (
          <p className="text-[16px] leading-relaxed text-ink-soft">On the phone, Rack backs up every day to Documents/Rack/Backups. Not in this browser preview.</p>
        )}
        {info?.lastError && (
          <Box warn>The last backup didn’t work ({info.lastError}). Tap Back up now to try again.</Box>
        )}
        {isNative && (
          <Button kind="outline" className="w-full" onClick={() => void backUp()} disabled={busy}>
            Back up now
          </Button>
        )}
      </Section>

      <Section n="02" label="A copy outside this phone">
        <p className="text-[16px] leading-relaxed text-ink-soft">A backup that only exists on the phone is lost with the phone. Send one to Drive or by mail now and then.</p>
        {isNative && <KV k="Last copy">{outsideCopyText(info?.lastSentAt ?? 0)}</KV>}
        <Button className="w-full" onClick={() => void send()} disabled={busy}>
          <Send size={18} strokeWidth={1.8} /> Send backup
        </Button>
      </Section>

      <Section n="03" label="Restore">
        <p className="text-[16px] leading-relaxed text-ink-soft">
          Replaces everything in Rack with a backup. On a new phone, choose the file from Documents/Rack/Backups or from where you sent it.
        </p>
        {files.length > 0 && (
          <div className="border-t border-rule">
            {files.map((f) => (
              <button
                key={f.uri}
                disabled={busy}
                onClick={() => void run(async () => restore((await Rack.readFile({ uri: f.uri })).text))}
                className="flex min-h-14 w-full items-center gap-3 border-b border-rule py-2 text-left active:bg-fill"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[14px] font-medium">{f.name}</span>
                  <span className="block text-[14px] text-ink-soft">
                    {whenText(f.at)} · {kb(f.bytes)}
                  </span>
                </span>
                <RotateCcw size={20} strokeWidth={1.6} />
              </button>
            ))}
          </div>
        )}
        <Button kind="outline" className="w-full" onClick={pick} disabled={busy}>
          <FileUp size={18} strokeWidth={1.8} /> Choose a backup file…
        </Button>
      </Section>
    </Screen>
  );
}
