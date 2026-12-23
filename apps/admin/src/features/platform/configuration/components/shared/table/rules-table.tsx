import type { ReactNode } from 'react';

export interface RulesColumn {
  readonly key: string;
  readonly heading: ReactNode;
  /** The column's share of the table, as CSS. One is left out, and takes what the others leave. */
  readonly width?: string;
  /** The heading over a column of numbers, which are read down their last digit. */
  readonly end?: boolean;
  /** Heard and not drawn: a column of buttons says what it is by them. */
  readonly heard?: boolean;
}

/**
 * The table A-05's three families are edited in (task 295; `A-05-rules`, `A-05-thresholds`, `A-05-validation`): groups
 * under headings of their own, a row that opens to the rest of its fields, and fields typed in place.
 *
 * **Not the inventory's `DataTable`** (UX-89, as amended): that one is a list — columns over rows of one kind, sorted
 * and paged — and what differs here is the anatomy, its group headings and its opened rows, not its content. It is the
 * console's because the tenant application edits nothing this way; it moves to `packages/ui` the day it does. Its insets
 * and its heading are `DataTable`'s, by the same tokens, so the two read as one kind of thing.
 *
 * **Its columns are laid out by their stated widths**, never by what is in them: a row opened or a long name must not
 * move the numbers under the reader's eye, and the table keeps to its card at the console's narrowest width.
 *
 * **In `shared/` on that folder's admission test**: all three families' tables are this one.
 */
export function RulesTable({
  caption,
  columns,
  children,
}: {
  /** The table's name, for a screen reader: the heading over it says it to the eye. */
  readonly caption: string;
  readonly columns: readonly RulesColumn[];
  /** Its groups, each a `RulesTableGroup`. */
  readonly children: ReactNode;
}) {
  return (
    // `relative`, for what is only heard inside it: placed against the page, it would widen that instead.
    <div className="relative overflow-x-auto border-t border-[var(--border-default)]">
      <table className="w-full min-w-[44rem] table-fixed border-collapse text-start">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr className="bg-[var(--surface-sunken)]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`t-label border-b border-[var(--border-default)] px-[var(--list-row-inset-inline)] py-[10px] text-[var(--text-body)] ${column.end === true ? 'text-end' : 'text-start'}`}
              >
                {column.heard === true ? <span className="sr-only">{column.heading}</span> : column.heading}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}
