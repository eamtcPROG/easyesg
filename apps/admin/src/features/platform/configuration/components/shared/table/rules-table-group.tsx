import { useId, type ReactNode } from 'react';
import { RowToggle } from './row-toggle';

/**
 * A group of A-05's rows under its heading (task 295) — a body of the table with a heading of its own, which a screen
 * reader hears before each of its rows. One the reader can close is a long table's: sixty rules in thirteen modules are
 * found by their module before they are read.
 *
 * In `shared/` because all three families' tables are read in groups.
 */
export function RulesTableGroup({
  name,
  count,
  columns,
  fold,
  children,
}: {
  readonly name: string;
  /** How many rows it holds, in words. */
  readonly count: string;
  /** How many columns the heading spans. */
  readonly columns: number;
  /** Left out where the group is always open. */
  readonly fold?: { readonly open: boolean; readonly label: string; readonly onToggle: () => void };
  /** The rows. None are drawn while the group is closed. */
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <tbody>
      <tr>
        <th
          scope="rowgroup"
          aria-labelledby={id}
          colSpan={columns}
          className={`t-label border-b border-[var(--border-default)] px-[var(--list-row-inset-inline)] text-start ${fold === undefined ? 'py-[10px]' : 'py-[var(--space-2)]'}`}
        >
          <span className="flex items-center gap-[var(--space-3)]">
            {fold === undefined ? null : <RowToggle open={fold.open} label={fold.label} onToggle={fold.onToggle} />}
            <span id={id} className="flex flex-wrap gap-x-[var(--space-3)]">
              <span>{name}</span>
              {/* The space is for the heading read aloud. */} <span className="font-normal text-[var(--text-muted)]">{count}</span>
            </span>
          </span>
        </th>
      </tr>
      {fold?.open === false ? null : children}
    </tbody>
  );
}
