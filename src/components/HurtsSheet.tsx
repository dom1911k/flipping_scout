import { useState, type ReactNode } from 'react';
import { AREAS, type Area } from '../engine/pain';
import { dayKey } from '../lib/day';
import { db, newId } from '../lib/db';
import type { Injury } from '../lib/training';
import { Seg, TextField } from './inputs';
import { Sheet } from './Sheet';
import { toast } from './Toast';
import { Button } from './ui';

export interface InjuryDraft {
  area?: Area;
  now: boolean;
  trigger: string;
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="space-y-2 border-t border-rule py-3">
    <div className="label">{label}</div>
    {children}
  </div>
);

/** §4 step 4: body area, hurts now or an old injury, and what sets it off. */
export function InjuryFields({ value, onChange }: { value: InjuryDraft; onChange: (v: InjuryDraft) => void }) {
  return (
    <>
      <Row label="Where">
        <div className="grid grid-cols-2 gap-1.5">
          {AREAS.map((a) => (
            <button
              key={a.id}
              aria-pressed={value.area === a.id}
              onClick={() => onChange({ ...value, area: a.id })}
              className={`min-h-12 border-[1.5px] px-3 text-left text-[15px] ${value.area === a.id ? 'border-ink bg-ink text-bg' : 'border-rule active:bg-fill'}`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </Row>
      <Row label="Is it">
        <Seg
          options={[
            { value: 1, label: 'Hurts now' },
            { value: 0, label: 'Old injury' },
          ]}
          value={value.now ? 1 : 0}
          onChange={(v) => onChange({ ...value, now: !!v })}
        />
        <p className="text-[14px] text-ink-soft">
          {value.now ? 'Exercises that load it are left out where there’s another way, until you say it’s fine again.' : 'Where two exercises are close, the one easier on it comes first.'}
        </p>
      </Row>
      <Row label="What sets it off (optional)">
        <TextField placeholder="Pressing overhead, deep squats …" value={value.trigger} onChange={(trigger) => onChange({ ...value, trigger })} />
      </Row>
    </>
  );
}

export const toInjury = (d: InjuryDraft): Injury => ({ id: newId(), area: d.area!, now: d.now, trigger: d.trigger.trim(), since: dayKey() });

/** "Something hurts" on the start screen and in the training settings. */
export function HurtsSheet({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState<InjuryDraft>({ now: true, trigger: '' });
  return (
    <Sheet title="Something hurts" onClose={onClose}>
      <InjuryFields value={d} onChange={setD} />
      <Button
        big
        kind="solid"
        className="w-full"
        disabled={!d.area}
        onClick={async () => {
          await db.injuries.put(toInjury(d) as never);
          toast(d.now ? 'Noted. Today’s exercises spare it.' : 'Noted.');
          onClose();
        }}
      >
        Save
      </Button>
    </Sheet>
  );
}
