import { Panel } from '@easyesg/ui';
import type { ReactNode } from 'react';

/**
 * How large a card's heading is — both are an `h2`. A card as wide as the page is a **section**; one of several short
 * cards in a narrower column, beside another or in A-19's stack, is **minor**, a step down, as the boards draw them.
 */
export const SCREEN_CARD_HEADING = { SECTION: 'section', MINOR: 'minor' } as const;

export type ScreenCardHeading = (typeof SCREEN_CARD_HEADING)[keyof typeof SCREEN_CARD_HEADING];

/**
 * A section of a console screen as a white card (task 294; `design_spec.md` §5.2's *one page frame*): its heading, what
 * it is for, the state it is in and its one act at the heading's end, over whatever it holds.
 *
 * **What it holds says how it stands in the card**: a `ScreenCardTable` runs to the card's edges, as a list card's does,
 * and a `ScreenCardBody` is inset — so a card of a table and the form that adds to it is one surface, with no box inside
 * a box. A list on its own is a `ListCard`, which this is not: that one is named by its table's caption, where this has a
 * heading, and may hold no table at all.
 *
 * **The heading is an `h2`**, the screen having one `h1`, and names the section for a screen reader.
 *
 * **In `shared/` on that folder's admission test**: both contexts' screens are made of such cards, and it imports
 * nothing from `features/`.
 */
export function ScreenCard({
  id,
  title,
  heading = SCREEN_CARD_HEADING.SECTION,
  description,
  state,
  action,
  children,
}: {
  /** The heading's id, which names the section. */
  readonly id: string;
  readonly title: ReactNode;
  readonly heading?: ScreenCardHeading;
  readonly description?: ReactNode;
  /** A `StatusChip` beside the heading. */
  readonly state?: ReactNode;
  /** The section's one act, at the heading's end. */
  readonly action?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <Panel labelledBy={id} className="min-w-0 overflow-hidden [--panel-inset:0px]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-5)] p-[var(--console-card-inset)]">
        {/* A basis, so the words keep a readable width and the act wraps under them rather than squeezing them. */}
        <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-[var(--space-2)]">
          <div className="flex flex-wrap items-center gap-x-[var(--space-4)] gap-y-[var(--space-2)]">
            <h2 id={id} className={heading === SCREEN_CARD_HEADING.MINOR ? 't-heading-3' : 't-heading-2'}>
              {title}
            </h2>
            {state}
          </div>
          {description === undefined ? null : <p className="t-body text-[var(--text-muted)]">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Panel>
  );
}

/**
 * A card's inset content — a form, a sentence, a list of acts, or records each in a `Panel` of its own inset. Directly
 * under the heading it closes up to it; under a table it stands apart, the table's last rule between them.
 */
export function ScreenCardBody({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[var(--space-5)] [--filter-bar-edge:0] [--filter-bar-inset:0] [--panel-inset:initial] px-[var(--console-card-inset)] pb-[var(--console-card-inset)] peer-data-[flush=true]/table:border-t peer-data-[flush=true]/table:border-[var(--border-default)] peer-data-[flush=true]/table:pt-[var(--space-6)]">
      {children}
    </div>
  );
}

/**
 * A card's `DataTable` or `IndexView`, edge to edge under a rule, on the insets a list card gives its own. The heading
 * names it on screen, so a bare table passes its caption as `heard`.
 */
export function ScreenCardTable({ children }: { readonly children: ReactNode }) {
  return (
    <div
      data-flush="true"
      className="peer/table border-t border-[var(--border-default)] [--table-cell-block:var(--list-row-inset-block)] [--table-cell-inline:var(--list-row-inset-inline)] [--list-card-edge:0] [--list-card-radius:0] [--table-caption-color:var(--text-default)] [--table-caption-font:600_15px/22px_var(--font-text)] [--table-edge:0] [--table-radius:0]"
    >
      {children}
    </div>
  );
}
