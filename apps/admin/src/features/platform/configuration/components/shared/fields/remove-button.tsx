import { keepFocus } from '@easyesg/ui';
import { X } from 'lucide-react';

/**
 * Takes one entry of a list out: a square of the row's control size, named by what it takes out.
 *
 * In `shared/` because the lists of questions, a source's conversions and a rule's condition all lose an entry by it.
 */
export function RemoveButton({ label, onRemove }: { readonly label: string; readonly onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onMouseDown={keepFocus}
      onClick={onRemove}
      className="inline-flex size-[var(--list-row-control-size)] shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-1)] text-[var(--text-muted)] hover:bg-[var(--state-neutral-tint)] hover:text-[var(--text-default)]"
    >
      <X aria-hidden="true" className="size-[16px]" />
    </button>
  );
}
