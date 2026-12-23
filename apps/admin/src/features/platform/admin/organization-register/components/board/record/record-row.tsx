import type { ReactNode } from 'react';

/** One entity or one person of A-02's record, in `RecordRows`: the name, and under it what the list says of it. */
export function RecordRow({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <li className="t-body flex flex-col gap-[var(--space-1)] border-b border-[var(--border-default)] py-[var(--space-4)]">
      <span className="t-body-strong">{name}</span>
      {children}
    </li>
  );
}
