import { OverflowMenu, type OverflowMenuItem } from '@easyesg/ui';
import { Fragment, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ROW_CHANGE, type RowChange } from '../../../tools/editing/edited-rows';
import { RestoreButton } from './restore-button';
import { RowToggle } from './row-toggle';
import { RULES_CELL } from './rules-cell-class';
import { RULES_TABLE_MESSAGES } from './rules-table-messages';

/** Where a row's cells stand: level with its one field, or from its first line where a cell holds several. */
export const ROW_ALIGNED = { MIDDLE: 'middle', TOP: 'top' } as const;

export type RowAligned = (typeof ROW_ALIGNED)[keyof typeof ROW_ALIGNED];

const ALIGNED: Readonly<Record<RowAligned, string>> = {
  [ROW_ALIGNED.MIDDLE]: 'align-middle',
  [ROW_ALIGNED.TOP]: 'align-top',
};

/**
 * How a row stands on the page: opened, changed by the draft, taken out by it, or as it is in force. **On the changed
 * ground the quiet words are the body's**: the muted ink is 4.49:1 there, under what 14 px text needs — said once on the
 * row, so a caption in a cell or in the opened fields cannot forget it.
 */
const ground = ({ open, change }: { readonly open: boolean; readonly change: RowChange }): string => {
  if (change === ROW_CHANGE.CHANGED || change === ROW_CHANGE.ADDED) return 'bg-[var(--accent-tint)] [--text-muted:var(--text-body)]';
  return open || change === ROW_CHANGE.REMOVED ? 'bg-[var(--surface-sunken)]' : '';
};

/**
 * A row of A-05's tables (task 295): its name with what opens it, its cells, its ⋯, and — opened — the rest of its
 * fields in a row beneath. **What the draft did to it is said in words under its name** and drawn at its edge, never by
 * the tint alone (UX-101); one taken out keeps its place and offers itself back, its cells no longer fields.
 *
 * In `shared/` because all three families' rows are this one, a published revision's included.
 */
export function RulesTableRow({
  id,
  heading,
  name,
  under,
  change,
  aligned = ROW_ALIGNED.MIDDLE,
  toggle,
  actions,
  details,
  columns,
  children,
}: {
  /** Unique on the page; the opened row's id is made from it. */
  readonly id: string;
  /** The row's heading, where it is not its name — a question's name with how many more come with it. */
  readonly heading?: ReactNode;
  /** The row's name, read into its controls'. */
  readonly name: string;
  /** Said beneath the name. */
  readonly under?: ReactNode;
  readonly change: RowChange;
  readonly aligned?: RowAligned;
  /** Left out where the row has nothing further to show that its ⋯ does not open. */
  readonly toggle?: { readonly open: boolean; readonly onToggle: () => void; readonly shown: boolean };
  /** What ⋯ holds, and what puts a row taken out back. Left out where the row is only read: a published revision's. */
  readonly actions?: { readonly menu: readonly OverflowMenuItem[]; readonly onRestore: () => void };
  readonly details?: ReactNode;
  readonly columns: number;
  /** The cells between the name and the ⋯, each a `RulesCell`. */
  readonly children: ReactNode;
}) {
  const t = useTranslations(RULES_TABLE_MESSAGES);
  const removed = change === ROW_CHANGE.REMOVED;
  const open = toggle?.open === true && !removed;
  const detailsId = `${id}-details`;
  const tone = ground({ open, change });
  const changed = change !== ROW_CHANGE.NONE;

  return (
    <Fragment>
      <tr className={`${tone} ${ALIGNED[aligned]} ${changed ? '[&>th]:shadow-[inset_3px_0_0_var(--accent)]' : ''}`}>
        {/* Named by its words alone: with the control inside it, every cell would be read after *Details for X, X*. */}
        <th scope="row" aria-labelledby={`${id}-name`} className={`${RULES_CELL} text-start font-normal`}>
          <span className="flex items-start gap-[var(--space-3)]">
            {/* The slot stays where a row has nothing to open, so every name begins on one line. */}
            <span className="inline-flex size-[var(--list-row-control-size)] shrink-0 items-center">
              {toggle?.shown === true && !removed ? (
                <RowToggle open={open} label={t('details', { name })} controls={detailsId} onToggle={toggle.onToggle} />
              ) : null}
            </span>
            <span id={`${id}-name`} className="flex min-w-0 flex-col gap-[var(--space-1)] py-[6px] [font:600_15px/20px_var(--font-text)]">
              <span className={removed ? 'text-[var(--text-muted)] line-through' : ''}>
                {heading ?? name}
              </span>
              {under}
              {changed ? <span className="[font:600_13px/19px_var(--font-text)] text-[var(--accent)]">{t(`change.${change}`)}</span> : null}
            </span>
          </span>
        </th>
        {children}
        {actions === undefined ? null : (
          <td className={`${RULES_CELL} text-end`}>
            {removed ? (
              <RestoreButton label={t('restoreNamed', { name })} onRestore={actions.onRestore} />
            ) : (
              <OverflowMenu label={t('more', { name })} items={actions.menu} />
            )}
          </td>
        )}
      </tr>
      {open ? (
        <tr id={detailsId} className={tone}>
          <td colSpan={columns} className="border-b border-[var(--border-default)] px-[var(--list-row-inset-inline)] pt-[var(--space-2)] pb-[20px] lg:ps-[56px]">
            {details}
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}
