import { ListCard, ListCardMessage, SKELETON_SHAPE, Skeleton } from '@easyesg/ui';

/** Enough rows to hold a table's place without a shift when the first answer arrives (§8.1). */
const PLACEHOLDER_ROWS = 8;

/**
 * §8.1's *loading — initial* for a console list (task 294): the card its table will stand in, its rows a skeleton, under
 * the title the screen already draws. Announced once as a status, because the shapes are the visible half and a spinner
 * beside them would say the same thing twice.
 *
 * **In `shared/` on that folder's admission test**: every list of either context waits the same way, and it imports
 * nothing from `features/`.
 */
export function ListLoading({ label }: { /** What is being read, for assistive technology. */ readonly label: string }) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      <ListCard>
        <ListCardMessage>
          <div className="flex flex-col gap-[var(--space-3)]">
            {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
              <Skeleton key={index} shape={SKELETON_SHAPE.BLOCK} className="w-full" />
            ))}
          </div>
        </ListCardMessage>
      </ListCard>
    </div>
  );
}
