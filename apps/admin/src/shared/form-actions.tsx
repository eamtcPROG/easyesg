import type { ReactNode } from 'react';

/**
 * The row a console form ends on (task 294): its commit first, then whatever leaves it, under a rule that sets the row
 * apart from the last field. The fields above it are the form's own; this is one row so that no form decides again where
 * its buttons stand.
 *
 * **In `shared/` on that folder's admission test**: both contexts' forms end on it, and it imports nothing from
 * `features/`.
 */
export function FormActions({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-[var(--space-4)] border-t border-[var(--border-default)] pt-[var(--space-6)]">{children}</div>
  );
}
