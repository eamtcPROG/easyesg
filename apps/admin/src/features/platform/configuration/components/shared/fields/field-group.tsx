import type { ReactNode } from 'react';

/**
 * Several fields that are one thing, under the words that name it (task 295) — *only when*, a sum's total, a sector's
 * sections. **Undrawn, where the inventory's `Fieldset` is a box**: an opened row is already a ground of its own, and the
 * boards draw these as labels over their fields.
 *
 * **In `shared/` on that folder's admission test**: the thresholds' opened row and the verification rules' both have one.
 */
export function FieldGroup({ legend, children }: { readonly legend: string; readonly children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="t-label mb-[6px] p-0">{legend}</legend>
      <div className="flex min-w-0 flex-col gap-[var(--space-3)]">{children}</div>
    </fieldset>
  );
}
