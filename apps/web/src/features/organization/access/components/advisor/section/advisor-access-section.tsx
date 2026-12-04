import { getTranslations } from 'next-intl/server';
import { readClientAccess, readGrantableEntities } from '@/server/data/advisor-access';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { AdvisorAccessList } from '../list/advisor-access-list';
import { AdvisorDialogs } from '../dialogs/advisor-dialogs';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { GenerateCodeButton } from '../heading/generate-code-button';
import { AdvisorAccessUnavailable } from '../states/advisor-access-unavailable';
import { NoAdvisorAccess } from '../states/no-advisor-access';
import styles from '../../styles/access.module.css';

/**
 * S-16's *Advisor access* (task 119; FR-192, FR-195 … FR-198; `design_spec.md` S-16's client half) — every advisory
 * firm that asked the organization for access or holds it, beside the people: a waiting request to answer, a running
 * grant with what it opens, until when and who at the firm can enter today, and a decline with its reason. The access
 * code a firm may present instead of an address is generated here too.
 *
 * **A region of its own, under its own boundary**, as *Support access* is: the people above do not wait on it, and a
 * failed read is its partial state alone. **The organization's entities are read beside the entries**, once, for the
 * review's and the change's pickers; their failure leaves the region whole and says so in those two dialogues only.
 * **Its notice sits at its head** (`NOTICE_REGION.ADVISOR`), so an answer is reported where the entry it moved is.
 */
export async function AdvisorAccessSection() {
  const [entries, entities, t] = await Promise.all([
    readClientAccess(),
    readGrantableEntities(),
    getTranslations(ADVISOR_ACCESS_MESSAGES),
  ]);

  return (
    <section className={styles.support} aria-labelledby="advisor-access-heading">
      <div className={styles.regionHeader}>
        <hgroup>
          <h2 id="advisor-access-heading" className="t-heading-2">
            {t('heading')}
          </h2>
          <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
        </hgroup>
        {/* The first-use state carries it as its one action, so the head does not say it twice. */}
        {entries !== null && entries.length === 0 ? null : <GenerateCodeButton />}
      </div>
      <AccessNotice region={NOTICE_REGION.ADVISOR} />
      {entries === null ? (
        <AdvisorAccessUnavailable />
      ) : entries.length === 0 ? (
        <NoAdvisorAccess />
      ) : (
        <AdvisorAccessList entries={entries} />
      )}
      <AdvisorDialogs entries={entries ?? []} entities={entities} />
    </section>
  );
}
