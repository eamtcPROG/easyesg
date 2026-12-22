import type { ReactNode } from 'react';

/**
 * A console list's filter row (task 170; `design_spec.md` §5.2's preamble: *"a filter row is
 * symmetric"*). Its fields share one width — the row between them at `wide`, half of it at `medium`, the whole
 * of it at `compact` — and its buttons follow the last field on its baseline, **at the field's own
 * height** (`--field-block-size`), so a text field, a select, a date and the button beside them draw
 * one line.
 *
 * **It stands on a white card of its own** (task 294), as the design review draws it above the list's: the fields are
 * white, and on the page's ground they would read as the only lit things on the screen. In a
 * card already — a log's, under its heading — the card's body takes the edge and the inset back.
 *
 * **A form with an `action`**, which is how both of today's filters submit: every submission is a
 * navigation (UX-4), and the React action owns the submit outright — task 96's rule that a `<form>`
 * carries `method="post"` or an `action`, taken the second way, since a POST to a static host that
 * beat hydration would answer 405 for nothing.
 *
 * **The fields fill the card** (task 294, as the design review draws it): one search takes the whole row and five
 * filters a fifth each, so the buttons close the row at the card's edge whatever stands before them. Until then every
 * field was 14rem, which left a card of its own mostly empty behind a single search.
 *
 * **In `shared/` on that folder's admission test**: both contexts filter lists — A-02 and A-08 now, the
 * billing queues next — and it imports nothing from `features/`.
 */
export function FilterBar({
  label,
  action,
  children,
  actions,
}: {
  /** The search landmark's name. */
  readonly label: string;
  readonly action: (data: FormData) => void;
  /** The fields, each one width. */
  readonly children: ReactNode;
  /** The buttons, at the row's end — below the fields, full width, at `compact`. */
  readonly actions: ReactNode;
}) {
  return (
    <form
      role="search"
      aria-label={label}
      action={action}
      className="grid grid-cols-1 gap-[var(--space-5)] rounded-[var(--radius-2)] bg-[var(--surface-default)] p-[var(--filter-bar-inset,var(--list-row-inset-inline))] [border:var(--filter-bar-edge,1px_solid_var(--border-default))] sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end"
    >
      {/* `contents`, so each field is the form's own grid item or flex item — the width rule reaches it. */}
      <div className="contents lg:[&>*]:min-w-0 lg:[&>*]:flex-[1_1_10rem]">{children}</div>
      <div className="flex flex-col gap-[var(--space-3)] sm:col-span-2 sm:flex-row [&>*]:h-[var(--field-block-size)]">
        {actions}
      </div>
    </form>
  );
}
