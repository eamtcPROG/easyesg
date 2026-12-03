import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { isFirm, mayAdminister, readActiveMembership } from '@/server/data/memberships';
import { RequestAccessForm } from './request-access-form';
import { REQUEST_ACCESS_MESSAGES } from './request-access-messages';
import styles from './request-access.module.css';

/**
 * S-41's section (task 116.7; `design_spec.md` S-41): the heading, then the form — or the state that replaces it.
 *
 * **The arm is read from the membership the global tier already read** (`readActiveMembership` is `cache()`d, so no
 * request of its own), and like every such mark it is presentation only: `POST /advisor/clients` refuses anyone but the
 * firm's Administrator with 403 `insufficient-role`, whatever this draws. Two arms stand in for the form:
 *
 * - **error — permission**, for a staff member of the firm: the request is the Administrator's (UC-198), and the
 *   statement names them, as S-41 asks;
 * - **not a firm**, for an organization that reports for itself: a company asks nobody for access, and the address is
 *   reachable by typing it, so it answers rather than drawing a form the api would refuse.
 *
 * No `loading.tsx` beside the route: nothing here reads over the wire that the `(app)` layout has not already awaited.
 */
export async function RequestAccessSection() {
  const [membership, t] = await Promise.all([readActiveMembership(), getTranslations(REQUEST_ACCESS_MESSAGES)]);

  return (
    <div className={styles.column}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>

      {!isFirm(membership) ? (
        // The body says where a company's work is; there is no step on this screen to offer.
        <Callout intent={CALLOUT_INTENT.WARNING} title={t('notFirm.title')} action={null}>
          {t('notFirm.body')}
        </Callout>
      ) : !mayAdminister(membership) ? (
        <Callout intent={CALLOUT_INTENT.WARNING} title={t('permission.title')} action={null}>
          {t('permission.body')}
        </Callout>
      ) : (
        <RequestAccessForm />
      )}
    </div>
  );
}
