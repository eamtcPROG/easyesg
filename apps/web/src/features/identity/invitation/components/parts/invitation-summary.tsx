import { getTranslations } from 'next-intl/server';
import type { UsableInvitation } from '../../tools/invitation';
import styles from '../../../shared/styles/identity-screens.module.css';

/**
 * S-03's "Content and data shown", verbatim: **the inviting organization; the role being granted;
 * the invited email address, to which the invitation is bound.**
 *
 * A Server Component and a composition of nothing — three lines of text — so it ships no client
 * JavaScript and adds no component to the §11.5 inventory. UX-89 governs *components*, and a
 * screen-local arrangement of the app's own type roles is not one; the moment this needed a state
 * set or a variant it would be, and it would move to `packages/ui`.
 *
 * **At the top of the offer's card, the organization first and largest** (task 287): it is the one fact a reader checks
 * before anything else — who is asking.
 *
 * The address is shown because the invitation is bound to it (FR-11) — it is what tells someone
 * with two mailboxes which one to sign in with, and it is the fact the permission state below
 * refers back to.
 */
export async function InvitationSummary({ invitation }: { invitation: UsableInvitation }) {
  const t = await getTranslations('identity.invitation');

  return (
    <dl className={styles.summary}>
      <div className={styles.summaryLead}>
        <dt className="t-caption">{t('summaryOrganization')}</dt>
        <dd className={styles.summaryName}>{invitation.organizationName}</dd>
      </div>
      <div>
        <dt className="t-caption">{t('summaryRole')}</dt>
        <dd>{t(`role.${invitation.role}`)}</dd>
      </div>
      <div>
        <dt className="t-caption">{t('summaryAddress')}</dt>
        <dd>{invitation.invitedEmail}</dd>
      </div>
    </dl>
  );
}
