import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import { RosterHeading } from '../heading/roster-heading';
import styles from '../shared/roster.module.css';

/**
 * S-40's **loading — initial** (§8.1, UX-90), S-06's shape: the whole body waits on one read, so the real heading and
 * a status line. No `activateRequestLocale` — a `loading.tsx` receives no props, and `[locale]` is dynamic.
 */
export async function RosterLoading() {
  const t = await getTranslations(ROSTER_MESSAGES);
  return (
    <div className={styles.screen}>
      <RosterHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
