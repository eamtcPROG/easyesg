import { useId, type ReactNode } from 'react';

/** One part in its states, under its name — a region of the page, so a finding in it says which part it is. */
export function Specimen({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="specimen">
      <h2 id={headingId} className="t-heading-2">
        {name}
      </h2>
      {children}
    </section>
  );
}
