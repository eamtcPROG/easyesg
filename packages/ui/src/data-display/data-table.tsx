'use client';

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import styles from './data-table.module.css';
import {
  COLUMN_ALIGN,
  COLUMN_SIZE,
  SORT_DIRECTION,
  TABLE_CAPTION,
  type ColumnAlign,
  type ColumnSize,
  type SortDirection,
  type TableCaption,
} from './data-table-vocabulary';

/**
 * Data table — §11.5's Data display entry, and the body of the Index archetype.
 *
 * **Sortable here; filtering belongs to the screen, and that split is deliberate.** The inventory
 * entry reads "sortable, filterable, selectable", which describes the capability an Index needs
 * rather than three props on one component. Sorting is a property of *columns*, which only the
 * table knows about. Filtering is a property of the *query* — S-16 filters one union assembled from
 * two API collections, and a table that owned the predicate would have to be told how to read every
 * consumer's row shape. So the screen filters and hands over rows, which also keeps the filter
 * control reusable (it is an ordinary `TextField`) and the empty-filtered state where it belongs,
 * beside the thing that emptied it.
 *
 * **Selection is not built**, and that is a recorded absence rather than an oversight: S-16 has no
 * bulk action, and the first consumer that does is the admin Exception queue (§4.6), whose own
 * fixed elements include "bulk action" and "per-item resolution with mandatory rationale". Building
 * a checkbox column with nothing to submit it to would be a state set nobody has designed.
 *
 * **Row actions are a column the caller supplies.** The alternative — an `actions` prop rendering a
 * menu — would put the product's actions inside a presentational package, where they could carry no
 * translation and no router (the standing rule for this package).
 *
 * States (§8.1): the table renders *ready*. Every other state is a different component by design —
 * `EmptyState` for both empty states, `Callout` for the error states, a skeleton for *loading —
 * initial* — because a table that rendered its own empty state would need the caller's copy, and a
 * table that rendered its own error would need the caller's retry.
 */

export interface DataTableSort<TColumnKey extends string> {
  readonly column: TColumnKey;
  readonly direction: SortDirection;
}

interface DataTableColumnShared<TRow, TColumnKey extends string> {
  readonly key: TColumnKey;
  readonly cell: (row: TRow) => ReactNode;
  /**
   * End-align a numeric column so digits line up; `t-numeric` carries tabular figures. Centre a
   * short value under a wider header.
   */
  readonly align?: ColumnAlign;
  /** `fill` to share the width equally with the other `fill` columns, `fit` to take the content's, `snug` for a moment. */
  readonly size?: ColumnSize;
}

/**
 * A column, in two shapes — and the split exists because of one defect.
 *
 * **A sortable column's `header` must be plain text, because it IS the sort control's accessible
 * name.** The first version took `sortBy(String(column.key))`, so a screen reader announced the
 * *column key*: "Sortați după activity" — a Romanian verb and an English enum member, which is
 * exactly what CLAUDE.md's "user-facing text carries no internal identifiers" forbids, on the one
 * surface nobody looks at. A sighted reader sees the localized header and never notices.
 *
 * Narrowing `header` rather than adding a `name` field keeps the common case honest: a header is
 * almost always a string, and asking for it twice invites the two copies to disagree. The cost is
 * real and small — a column with a rich header (an icon, a unit chip) cannot be sortable. That is
 * a reasonable thing to be unable to do: a control nobody can name is a control nobody can use.
 */
export type DataTableColumn<TRow, TColumnKey extends string> =
  | (DataTableColumnShared<TRow, TColumnKey> & {
      /** Any node. This column has no sort control, so nothing has to speak it. */
      readonly header: ReactNode;
      /**
       * Omit for a column that cannot be ordered — a row-action column, or one whose values have
       * no order a reader would recognise. A header with no sort is a plain header, not a dead
       * button.
       */
      readonly sortable?: false;
    })
  | (DataTableColumnShared<TRow, TColumnKey> & {
      /** Plain text, localized by the caller — it is also what the sort control is called. */
      readonly header: string;
      readonly sortable: true;
    });

export interface DataTableProps<TRow, TColumnKey extends string> {
  readonly caption: ReactNode;
  /** `heard` under a heading that already names the table to a reader who sees it. */
  readonly captionAs?: TableCaption;
  readonly columns: readonly DataTableColumn<TRow, TColumnKey>[];
  readonly rows: readonly TRow[];
  readonly rowKey: (row: TRow) => string;
  /** Present together, or the table renders as unsorted and its headers as plain. */
  readonly sort?: DataTableSort<TColumnKey>;
  readonly onSortChange?: (sort: DataTableSort<TColumnKey>) => void;
  /**
   * Accessible names for the sort control, localized by the caller.
   *
   * `sortBy` receives the column's **header**, not its key — see `DataTableColumn` for the defect
   * that distinction was written for.
   */
  readonly sortLabels?: {
    readonly sortBy: (columnHeader: string) => string;
    readonly ascending: string;
    readonly descending: string;
  };
}

export function DataTable<TRow, TColumnKey extends string>({
  caption,
  captionAs = TABLE_CAPTION.SHOWN,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  sortLabels,
}: DataTableProps<TRow, TColumnKey>) {
  const sortable = onSortChange !== undefined && sortLabels !== undefined;
  const fills = columns.filter((column) => column.size === COLUMN_SIZE.FILL).length;

  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        {/* A caption rather than an `aria-label`: it is the table's own name, it survives with the
            markup into a copy-paste or a print, and §11.6's roles style it like any other text. */}
        <caption className={captionAs === TABLE_CAPTION.HEARD ? styles.captionHeard : `t-caption ${styles.caption}`}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cellClass(column)}
                // The header row is where the table reads a column's width.
                style={headerWidth({ size: column.size, fills })}
                // The one attribute that makes a sortable table navigable: a screen reader
                // announces the current order on the header itself rather than leaving the reader
                // to infer it from an icon.
                aria-sort={ariaSort(sort, column.key)}
              >
                {sortable && column.sortable === true ? (
                  <button
                    type="button"
                    className={styles.sortButton}
                    onClick={() => onSortChange(nextSort(sort, column.key))}
                    aria-label={sortLabels.sortBy(column.header)}
                  >
                    {column.header}
                    <SortGlyph sort={sort} column={column.key} />
                  </button>
                ) : (
                  column.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key} className={cellClass(column)}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ALIGN_CLASS: Record<ColumnAlign, string | undefined> = {
  [COLUMN_ALIGN.START]: undefined,
  [COLUMN_ALIGN.CENTER]: styles.center,
  [COLUMN_ALIGN.END]: styles.end,
};

/** A cell's alignment, and what its column's size says of wrapping: a `fit` one refuses, a `snug` one while there is room. */
const cellClass = ({ align, size }: { readonly align?: ColumnAlign; readonly size?: ColumnSize }): string | undefined =>
  [
    align ? ALIGN_CLASS[align] : undefined,
    size === COLUMN_SIZE.FIT ? styles.fit : undefined,
    size === COLUMN_SIZE.WRAP ? styles.wrap : undefined,
    size === COLUMN_SIZE.SNUG ? styles.snug : undefined,
  ]
    .filter(Boolean)
    .join(' ') || undefined;

/**
 * A column's width, stated on its header cell. **A `fill` column asks for an equal share of the
 * whole and a `fit` or `snug` column for 1%**: under the automatic table layout a column is never narrower
 * than its content, so the 1% becomes the content's width and the `fill` columns divide the rest
 * between them in equal parts. A column given no size asks for nothing.
 */
const headerWidth = ({ size, fills }: { readonly size?: ColumnSize; readonly fills: number }): CSSProperties | undefined => {
  if (size === COLUMN_SIZE.FILL) return { inlineSize: `${100 / fills}%` };
  if (size === COLUMN_SIZE.FIT || size === COLUMN_SIZE.SNUG) return { inlineSize: '1%' };
  return undefined;
};

/**
 * The next sort a click produces: a new column starts ascending, the current one reverses.
 *
 * Exported because it is the rule rather than the rendering — a consumer holding sort in the URL
 * (UX-4 requires every addressable state to be there) applies it without re-deriving the toggle.
 */
export function nextSort<TColumnKey extends string>(
  current: DataTableSort<TColumnKey> | undefined,
  column: TColumnKey,
): DataTableSort<TColumnKey> {
  if (current?.column !== column) return { column, direction: SORT_DIRECTION.ASCENDING };
  return {
    column,
    direction:
      current.direction === SORT_DIRECTION.ASCENDING
        ? SORT_DIRECTION.DESCENDING
        : SORT_DIRECTION.ASCENDING,
  };
}

const ariaSort = <TColumnKey extends string>(
  sort: DataTableSort<TColumnKey> | undefined,
  column: TColumnKey,
): 'ascending' | 'descending' | 'none' | undefined => {
  if (sort?.column !== column) return undefined;
  return sort.direction === SORT_DIRECTION.ASCENDING ? 'ascending' : 'descending';
};

/** Decorative: `aria-sort` above is what carries the order to assistive technology (UX-102). */
function SortGlyph<TColumnKey extends string>({
  sort,
  column,
}: {
  sort: DataTableSort<TColumnKey> | undefined;
  column: TColumnKey;
}) {
  if (sort?.column !== column) {
    return <ArrowUpDown className={styles.sortGlyphIdle} aria-hidden="true" />;
  }
  const Glyph = sort.direction === SORT_DIRECTION.ASCENDING ? ArrowUp : ArrowDown;
  return <Glyph className={styles.sortGlyph} aria-hidden="true" />;
}
