import { Skeleton } from '@easyesg/ui';
import styles from '../../styles/home.module.css';

/**
 * One attention item's skeleton — the round mark and the item's two lines, at the item's own insets. **Beside the
 * fallback, its one reader**, which draws it twice in the attention region's card; the mark is `aria-hidden` because
 * the fallback's one sentence carries the wait.
 */
export function AttentionItemLoading() {
  return (
    <div className={styles.loadingItem}>
      <span className={styles.loadingMark} aria-hidden="true" />
      <div className={styles.loadingLines}>
        <Skeleton className={styles.loadingShort} />
        <Skeleton className={styles.loadingLong} />
      </div>
    </div>
  );
}
