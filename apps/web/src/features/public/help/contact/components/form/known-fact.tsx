import type { ReactNode } from 'react';

/** One of S-34's known facts, as a term and its value in their `<dl>`. */
export function KnownFact({ term, children }: { readonly term: string; readonly children: ReactNode }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
