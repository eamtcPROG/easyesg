import { PageHeading } from '@easyesg/ui';
import type { ReactNode } from 'react';

/**
 * A signed-in console screen on the one page frame (task 294; `design_spec.md` §5.2's preamble): the title and its
 * description, the screen's primary action at the title's end, its views' tabs, and its sections with one gap between
 * them. The ground and the insets are the chrome's, since every address has them; this is what stands inside.
 *
 * **The heading is `PageHeading`, the inventory's**, given the console's measure and colour for the description.
 *
 * **Its tables fit beside the navigation from 1024 px** (§5.2): a heading may break onto several lines, and below 1280 px
 * a sortable one's arrow stands beneath its word and the cells stand closer. On a phone a table scrolls in its own box
 * whatever is done, so its headings stay whole there.
 *
 * **A screen's states are drawn on it too**: a read that failed or is not permitted stands beneath the title, so the
 * operator can see which screen refused them and, where the screen has views, still open another.
 *
 * **In `shared/` on that folder's admission test**: both contexts' screens stand on it, and it imports nothing from
 * `features/`.
 */
export function ScreenPage({
  back,
  title,
  description,
  fact,
  starts,
  action,
  tabs,
  busy = false,
  children,
}: {
  /** The way back, above the title, for a page beneath another. */
  readonly back?: ReactNode;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  /** One quiet line about the collection beneath the description — a count, a period. */
  readonly fact?: ReactNode;
  /** What starts new work, in a row beneath the description, where a screen has several such acts. */
  readonly starts?: ReactNode;
  /** The screen's one primary action, at the title's end. */
  readonly action?: ReactNode;
  /** A `ScreenTabs`, for a screen of several views. */
  readonly tabs?: ReactNode;
  /** A refresh is in flight over what is still readable. */
  readonly busy?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      className="flex flex-col gap-[var(--console-frame-gap)] [--view-tabs-gap:var(--console-frame-gap)] max-xl:[--list-row-inset-inline:var(--space-3)] md:[--table-heading-white-space:normal] md:max-xl:[--table-heading-wrap:wrap]"
      aria-busy={busy}
    >
      <div className="flex flex-col gap-[var(--space-3)]">
        {back}
        <div className="flex flex-wrap items-start justify-between gap-x-[var(--space-7)] gap-y-[var(--space-5)]">
          {/* A basis, so the action keeps the title's end until the title has no room of its own. */}
          <div className="flex min-w-0 flex-[1_1_24rem] flex-col gap-[var(--space-3)] [--page-summary-color:var(--text-body)] [--page-summary-measure:760px]">
            <PageHeading title={title} summary={description} />
            {fact === undefined ? null : <p className="t-caption text-[var(--text-muted)]">{fact}</p>}
            {starts === undefined ? null : (
              <div className="flex flex-wrap gap-[var(--space-4)] pt-[var(--space-3)]">{starts}</div>
            )}
          </div>
          {action}
        </div>
      </div>
      {tabs}
      {children}
    </div>
  );
}
