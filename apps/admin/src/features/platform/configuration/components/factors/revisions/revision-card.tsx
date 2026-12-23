import { RadioMark } from '@easyesg/ui';
import { useId, type ReactNode } from 'react';

/** One revision of a factor set as a choice (task 295.2): its name and standing, the periods it applies to, and what it is. */
export function RevisionCard({
  group,
  title,
  chip,
  periods,
  chosen,
  onChoose,
  children,
}: {
  readonly group: string;
  readonly title: string;
  readonly chip: ReactNode;
  readonly periods: ReactNode;
  readonly chosen: boolean;
  readonly onChoose: () => void;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    // The chosen card's edge is a pixel more, taken from its inset, so choosing one moves nothing.
    <label
      htmlFor={`${id}-choice`}
      className={`flex min-w-0 cursor-pointer items-start gap-[var(--space-4)] rounded-[var(--radius-2)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--border-focus)] ${
        chosen
          ? 'border-2 border-[var(--accent)] bg-[var(--accent-tint)] px-[17px] py-[15px]'
          : 'border border-[var(--border-default)] bg-[var(--surface-default)] px-[18px] py-[16px]'
      }`}
    >
      <RadioMark
        id={`${id}-choice`}
        name={group}
        checked={chosen}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-about`}
        onChange={onChoose}
      />
      <span className="flex min-w-0 flex-col gap-[var(--space-2)]">
        <span id={`${id}-title`} className="flex flex-wrap items-center gap-[var(--space-3)]">
          <span className="[font:600_15px/22px_var(--font-text)]">{title}</span>
          {chip}
        </span>
        <span id={`${id}-about`} className="t-caption flex flex-col gap-[var(--space-2)] text-[var(--text-body)]">
          <span>{periods}</span>
          <span>{children}</span>
        </span>
      </span>
    </label>
  );
}
