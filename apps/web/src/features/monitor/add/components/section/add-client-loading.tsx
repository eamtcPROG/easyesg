import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { AddClientHeading } from '../heading/add-client-heading';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';
import styles from '../shared/add-client.module.css';

/**
 * S-45's **loading — initial** (§8.1). **Its own because S-44's would draw otherwise**: `monitor/clients/loading.tsx`
 * wraps every route beneath it, and the roster's heading over this form is the trap `apps/web/CLAUDE.md` names for a
 * route under an index. The heading is the real one, so nothing moves.
 */
export async function AddClientLoading() {
  const t = await getTranslations(ADD_CLIENT_MESSAGES);
  return (
    <div className={styles.column}>
      <AddClientHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
