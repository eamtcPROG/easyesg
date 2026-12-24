import { keepFocus } from '@easyesg/ui';
import { RotateCcw } from 'lucide-react';

/**
 * Puts a row taken out back: a square like the ⋯ it stands in for, so the column keeps its width (task 295). In
 * `shared/` beside the row that draws it, which all three families' tables are made of.
 */
export function RestoreButton({ label, onRestore }: { readonly label: string; readonly onRestore: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={keepFocus}
      onClick={onRestore}
      className="inline-flex size-[var(--list-row-control-size)] cursor-pointer items-center justify-center rounded-[var(--radius-1)] text-[var(--accent)] hover:bg-[var(--state-neutral-tint)]"
    >
      <RotateCcw aria-hidden="true" className="size-[16px]" />
    </button>
  );
}
