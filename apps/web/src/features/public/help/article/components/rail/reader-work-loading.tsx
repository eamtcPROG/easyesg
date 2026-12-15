import { SKELETON_SHAPE, Skeleton } from '@easyesg/ui';
import pageStyles from '../../../shared/help-page.module.css';

/**
 * `ReaderWork`'s §8.1 `loading — initial` (task 275.3): the card's own head and body, the bars where the draft and the
 * way to the field will stand. **The save toggle is not drawn here**, though it is ready: which of two cards holds it is
 * what the read decides, and a button that moves to another card is one that moves as it is pressed. Nothing is
 * announced — the article the reader came for is already there, and the card arrives beside it.
 */
export function ReaderWorkLoading() {
  return (
    <div className={pageStyles.card}>
      <div className={pageStyles.cardHead}>
        <Skeleton />
        <Skeleton />
      </div>
      <div className={pageStyles.cardBody}>
        <Skeleton shape={SKELETON_SHAPE.BLOCK} />
      </div>
    </div>
  );
}
