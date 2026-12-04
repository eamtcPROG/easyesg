import { Breadcrumb, Callout, CALLOUT_INTENT, PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { readRoster } from '@/server/data/advisor-workspace';
import { isFirm, mayAdminister, readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { ClientCounter } from '../../shared/client-counter';
import { RequestAccessForm } from './request-access-form';
import { REQUEST_ACCESS_MESSAGES } from './request-access-messages';
import styles from './request-access.module.css';
import { ROSTER_MESSAGES } from '../../shared/roster-messages';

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
 * **Since task 118.1 its way back is S-40** (`design_spec.md` S-41): *Client roster / Request access* above the title,
 * the arrow and the form's *cancel*, all three to the roster. **The client counter stands above the form** so the quota
 * is seen before it is met — read from `GET /advisor/roster` for the Administrator alone, and left out where that read
 * fails, the form being usable without it. `loading.tsx` beside the route draws this heading while it is read
 * (`request-access-loading.tsx` says why it must be its own).
 */
export async function RequestAccessSection() {
  const [membership, t, tRoster, tChrome] = await Promise.all([
    readActiveMembership(),
    getTranslations(REQUEST_ACCESS_MESSAGES),
    getTranslations(ROSTER_MESSAGES),
    getTranslations('chrome.breadcrumb'),
  ]);
  const administrator = isFirm(membership) && mayAdminister(membership);
  const roster = administrator ? await readRoster() : null;

  return (
    <div className={styles.column}>
      <PageHeading
        breadcrumb={
          <Breadcrumb
            label={tChrome('label')}
            trail={[{ href: ROUTES.CLIENTS, label: tRoster('title') }]}
            current={t('title')}
            linkComponent={Link}
          />
        }
        back={{ href: ROUTES.CLIENTS, label: t('back') }}
        linkComponent={Link}
        title={t('title')}
        summary={t('lede')}
      />
      {roster?.status === TENANT_READ.READY ? <ClientCounter quota={roster.roster.quota} /> : null}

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
