import { ListCard } from '@easyesg/ui';
import type { ReactNode } from 'react';

/**
 * A console list the api answers whole (task 294; UX-141): its `DataTable` in a list card with no pager, and how many
 * rows there are in a quiet line beneath — the fact a pager's position would have given.
 *
 * **In `shared/` on that folder's admission test**: both contexts list things that are never many, and it imports
 * nothing from `features/`.
 */
export function WholeList({ count, children }: { readonly count: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      <ListCard>{children}</ListCard>
      <p className="t-caption text-[var(--text-muted)]">{count}</p>
    </div>
  );
}
