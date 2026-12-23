import type { ReactNode } from 'react';

/**
 * A `ScreenCard`'s inset content — a form, a sentence, a list of acts, or records each in a `Panel` of its own inset.
 * Directly under the heading it closes up to it; under a table it stands apart, the table's last rule between them.
 *
 * **In `shared/` on that folder's admission test**: both contexts' cards hold one, the realm's own A-19 too, and it
 * imports nothing from `features/`.
 */
export function ScreenCardBody({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[var(--space-5)] [--filter-bar-edge:0] [--filter-bar-inset:0] [--panel-inset:initial] px-[var(--console-card-inset)] pb-[var(--console-card-inset)] peer-data-[flush=true]/table:border-t peer-data-[flush=true]/table:border-[var(--border-default)] peer-data-[flush=true]/table:pt-[var(--space-6)]">
      {children}
    </div>
  );
}
