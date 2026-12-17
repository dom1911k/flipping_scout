import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Open sheets, newest last, so Android back can close the top one (see App). */
const open: (() => void)[] = [];
export const closeTopSheet = (): boolean => {
  const close = open[open.length - 1];
  if (!close) return false;
  close();
  return true;
};

/** Lets Android back close an overlay while it's open. */
export function useBackClose(onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    open.push(onClose);
    return () => {
      const i = open.lastIndexOf(onClose);
      if (i >= 0) open.splice(i, 1);
    };
  }, [onClose, active]);
}

/** A bottom sheet over the screen. Tapping outside or Android back closes it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useBackClose(onClose);
  return (
    <div className="fade-in fixed inset-0 z-40 flex items-end bg-scrim/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="pb-safe mx-auto max-h-[88vh] w-full max-w-xl overflow-y-auto border-t-2 border-ink bg-bg px-[18px] pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 pb-2">
          <h2 className="flex-1 text-[24px] leading-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="-mr-3 flex h-12 w-12 items-center justify-center text-ink active:bg-fill">
            <X size={22} strokeWidth={1.6} />
          </button>
        </div>
        <div className="space-y-4 pb-5">{children}</div>
      </div>
    </div>
  );
}
