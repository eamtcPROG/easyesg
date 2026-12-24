import type { ReactNode } from 'react';

/**
 * A console form's fields in one column, 560px at most (task 294; `design_spec.md` §5.2's *one page frame*): the cards
 * they stand in run the width of the screen, and a field that did would read as asking for a paragraph.
 *
 * **In `shared/` on that folder's admission test**: both contexts' forms stand in it, and it imports nothing from
 * `features/`.
 */
export function FormFields({ children }: { readonly children: ReactNode }) {
  return <div className="flex max-w-[560px] flex-col gap-[var(--space-5)]">{children}</div>;
}
