import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { BoardHeading } from '../heading/board-heading';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/**
 * S-42's **loading — initial** (§8.1, UX-90), S-06's shape: the whole body waits on one read, so the real heading and
 * a status line. No `activateRequestLocale` — a `loading.tsx` receives no props, and `[locale]` is dynamic.
 */
export async function BoardLoading() {
  const t = await getTranslations(BOARD_MESSAGES);
  return (
    <div className={styles.screen}>
      <BoardHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
