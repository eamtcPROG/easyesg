import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { isMonitor, mayAdminister, readActiveMembership } from '@/server/data/memberships';
import { AddClientForm } from './add-client-form';
import { AddClientHeading } from './add-client-heading';
import { ADD_CLIENT_MESSAGES } from './add-client-messages';
import styles from './add-client.module.css';

/**
 * S-45's section (task 245.3; UC-218; `design_spec.md` S-45): the heading, then the form — or the state that replaces it.
 *
 * **The arm is read from the membership the global tier already read** (`cache()`d, so no request of its own), and is
 * presentation only: `POST /monitor/clients` refuses anyone but a monitor's Administrator, 403, whatever this draws. Two
 * arms stand in for the form: **not a monitor**, for a company's or a firm's member who typed the address, and
 * **error — permission** for an officer, adding a client being the Administrator's (`architecture.md` §12.5.6's task-245
 * row (7)).
 */
export async function AddClientSection() {
  const [membership, t] = await Promise.all([readActiveMembership(), getTranslations(ADD_CLIENT_MESSAGES)]);

  return (
    <div className={styles.column}>
      <AddClientHeading />
      {!isMonitor(membership) ? (
        // The body says whose screen this is; there is no step here to offer.
        <Callout intent={CALLOUT_INTENT.WARNING} title={t('notMonitor.title')} action={null}>
          {t('notMonitor.body')}
        </Callout>
      ) : !mayAdminister(membership) ? (
        <Callout intent={CALLOUT_INTENT.WARNING} title={t('permission.title')} action={null}>
          {t('permission.body')}
        </Callout>
      ) : (
        <AddClientForm />
      )}
    </div>
  );
}
