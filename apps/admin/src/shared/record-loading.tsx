import { Panel, SKELETON_SHAPE, Skeleton } from '@easyesg/ui';

/**
 * §8.1's *loading — initial* for a console record of one form (task 294): the card its fields will stand in, one block
 * for each group of them, under the title the screen already draws. Announced once as a status, `ListLoading`'s reason.
 *
 * **In `shared/` on that folder's admission test**: a record of either context waits the same way, and it imports
 * nothing from `features/`.
 */
export function RecordLoading({
  label,
  groups,
}: {
  /** What is being read, for assistive technology. */
  readonly label: string;
  /** How many fields or groups the form holds, so nothing shifts when they arrive. */
  readonly groups: number;
}) {
  return (
    <div className="max-w-[48rem]" aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      <Panel>
        <div className="flex flex-col gap-[var(--space-5)]">
          {Array.from({ length: groups }, (_, index) => (
            <Skeleton key={index} shape={SKELETON_SHAPE.BLOCK} className="w-full" />
          ))}
        </div>
      </Panel>
    </div>
  );
}
