import type { ReactNode } from 'react';
import { ConfidenceMark } from '../shared/confidence-mark';

/**
 * One of FR-83's four figures as the artboard draws a headline number: the figure large, what it is beneath, what it
 * counts in a caption, and its confidence mark — never the number alone (FR-83 behaviour 4). This app's, not the
 * inventory's (UX-89 as amended): A-06 is the one screen that draws it until A-16's revenue view needs it, which moves
 * it to `packages/ui`.
 */
export function MetricFigure({
  title,
  value,
  caption,
  contributing,
  lowConfidence,
}: {
  readonly title: string;
  readonly value: ReactNode;
  readonly caption: string;
  readonly contributing: number;
  readonly lowConfidence: boolean;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-2)] border border-[var(--border-default)] bg-[var(--surface-default)] p-[var(--space-6)]">
      <p className="t-heading-2 t-numeric" data-low-confidence={lowConfidence ? 'true' : undefined}>
        {value}
      </p>
      <h3 className="t-body-strong">{title}</h3>
      <p className="t-caption text-[var(--text-muted)]">{caption}</p>
      <ConfidenceMark contributing={contributing} lowConfidence={lowConfidence} />
    </div>
  );
}
