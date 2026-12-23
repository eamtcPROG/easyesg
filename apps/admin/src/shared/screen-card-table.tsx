import type { ReactNode } from 'react';

/**
 * A `ScreenCard`'s `DataTable` or `IndexView`, edge to edge under a rule, on the insets a list card gives its own. The
 * heading names it on screen, so a bare table passes its caption as `heard`.
 *
 * **In `shared/` on that folder's admission test**: both contexts' cards of a list hold one, and it imports nothing
 * from `features/`.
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
