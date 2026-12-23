import { keepFocus } from '@easyesg/ui';
import { ChevronRight } from 'lucide-react';

/**
 * What opens a row or a group of A-05's tables (task 295): a chevron that points at what is closed and turns down over
 * what is open. A square of the row's own control size, so it is found by a finger and stands level with the ⋯ at the
 * row's other end.
 *
 * In `shared/` beside the row and the group it opens, which all three families' tables are made of.
 */
export function RowToggle({
  open,
  label,
  controls,
  onToggle,
}: {
  readonly open: boolean;
  /** What it opens, by the row's name — the same words open and closed, the state being said by the control. */
  readonly label: string;
  /** The opened row's id, while it is on the page. */
  readonly controls?: string;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      aria-label={label}
      // Closing may take the focused field with it, and then the focus belongs here.
      onMouseDown={open ? undefined : keepFocus}
      onClick={onToggle}
      className="-ms-[6px] inline-flex size-[var(--list-row-control-size)] shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-1)] text-[var(--text-muted)] hover:bg-[var(--state-neutral-tint)] hover:text-[var(--text-default)]"
    >
      <ChevronRight aria-hidden="true" className={`size-[16px] ${open ? 'rotate-90' : ''}`} />
    </button>
  );
}
