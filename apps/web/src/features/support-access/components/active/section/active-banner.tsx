import { SUPPORT_ACCESS_ORIGIN, type AccountMembership, type SupportAccessRequest } from '@easyesg/contracts';
import { Banner, CALLOUT_INTENT } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { mayAdminister } from '@/lib/membership';
import { RequestDetails } from '../../shared/request-details';
import { SUPPORT_ACCESS_MESSAGES } from '../../shared/support-access-messages';
import { EndControl } from '../controls/end-control';

/**
 * Access running now (task 67.9; UX-124) — shown to **every member**: who at EasyESG is reading, against which
 * ticket and for what reason, and when it ends by itself. An Organization Administrator is offered *End access*;
 * everyone else is told who can end it, which is the banner's third part for them.
 *
 * **The time left is written when the page renders**, from the request's clock rather than the reader's browser,
 * so a screen held open reads *in 42 minutes* until its next navigation — the expiry instant beside it is what
 * stays true, and access ends on the server at that instant whatever the screen says.
 *
 * **A grant given with a request to support** (task 238) is named by the report it opens rather than by an operator:
 * any support operator may read under it, so the banner says *support*, and the reference is the request's.
 */
export async function ActiveBanner({
  request,
  now,
  membership,
}: {
  readonly request: SupportAccessRequest;
  readonly now: Date;
  /** The reader's standing: ending is the administrator's (FR-78). */
  readonly membership: AccountMembership | null;
}) {
  // Only a granted request is running, and the API sends a granted request's expiry; a running request without
  // one is not a state this banner can describe honestly, so it says nothing rather than guessing a time.
  if (request.expiresAt === null) return null;

  const [t, format] = await Promise.all([getTranslations(SUPPORT_ACCESS_MESSAGES), getFormatter()]);
  const report = request.report;
  const ends = mayAdminister(membership);
  const title =
    request.origin === SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST
      ? report === null || report.entityName === null || report.fiscalYear === null
        ? t('withRequest.titleUnnamed')
        : t('withRequest.title', { report: t('withRequest.report', { entity: report.entityName, year: String(report.fiscalYear) }) })
      : t('active.title', { operator: request.requesterEmail ?? t('unknownOperator') });

  return (
    <Banner
      intent={CALLOUT_INTENT.WARNING}
      title={title}
      action={ends ? <EndControl requestId={request.id} /> : null}
    >
      <p>
        {t('active.body', {
          time: format.dateTime(request.expiresAt, 'stamp'),
          left: format.relativeTime(request.expiresAt, now),
        })}
      </p>
      <RequestDetails request={request} labels={{ ticket: t('ticket'), reason: t('reason') }} />
      {ends ? null : <p>{t('active.endNote')}</p>}
    </Banner>
  );
}
