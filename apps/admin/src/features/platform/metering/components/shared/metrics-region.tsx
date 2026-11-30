import type { ReactNode } from 'react';

/**
 * One of A-06's regions — a titled section with its lede. Admitted to `shared/` because the figures, the funnel and the
 * rule firings are each one.
 */
export function MetricsRegion({
  id,
  title,
  lede,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly lede?: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-[var(--space-3)]">
      <h2 id={id} className="t-heading-3">
        {title}
      </h2>
      {lede === undefined ? null : <p className="t-body text-[var(--text-muted)]">{lede}</p>}
      {children}
    </section>
  );
}
