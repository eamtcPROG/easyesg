import type { ReactNode } from 'react';

/**
 * The rows of A-02's record (task 294, as the design review draws it) — each entity and each person under a rule of its
 * own, the name first and in the strong face. **One shape for the two lists**, which a caller's question moves between:
 * which company, then who in it.
 */
export function RecordRows({ children }: { readonly children: ReactNode }) {
  return <ul className="flex flex-col border-t border-[var(--border-default)]">{children}</ul>;
}

export function RecordRow({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <li className="t-body flex flex-col gap-[var(--space-1)] border-b border-[var(--border-default)] py-[var(--space-4)]">
      <span className="t-body-strong">{name}</span>
      {children}
    </li>
  );
}
