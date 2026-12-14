import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { RequestAccessHeading } from '../heading/request-access-heading';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';
import styles from '../shared/request-access.module.css';

/**
 * S-41's **loading — initial** (§8.1; task 118.1), while the client counter is read. **Its own because S-40's would draw
 * otherwise**: `clients/loading.tsx` wraps every route beneath it, and the roster's heading over this form is the trap
 * `apps/web/CLAUDE.md` names for a route under an index. The heading is the real one, so nothing moves.
 */
export async function RequestAccessLoading() {
  const t = await getTranslations(REQUEST_ACCESS_MESSAGES);
  return (
    <div className={styles.column}>
      <RequestAccessHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
