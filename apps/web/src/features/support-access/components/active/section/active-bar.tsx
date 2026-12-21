import { SUPPORT_ACCESS_ORIGIN, type AccountMembership, type SupportAccessRequest } from '@easyesg/contracts';
import { Eye } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { mayAdminister } from '@/lib/membership';
import { RequestDetails } from '../../shared/request-details';
import { SUPPORT_ACCESS_MESSAGES } from '../../shared/support-access-messages';
import styles from '../../styles/support-access.module.css';
import { EndControl } from '../controls/end-control';

/**
 * Access running now (tasks 67.9, 288; UX-124) — a slim bar under the band, one line at `wide`, shown to **every
 * member**: what support can read and until when, and against which ticket. An Organization Administrator is offered
 * *End access*; everyone else is told who can end it.
 *
 * **The ticket opens who at EasyESG asked, and why**: both can run to a paragraph, and the bar is one line, which a
 * control of their own beside the ticket would not fit on. A native disclosure, so it opens with no script and says for
 * itself whether it is open.
 *
 * **The time left is written when the page renders**, from the request's clock rather than the reader's browser,
 * so a screen held open reads *in 42 minutes* until its next navigation — the expiry instant beside it is what
 * stays true, and access ends on the server at that instant whatever the screen says.
 *
 * **A grant given with a request to support** (task 238) is named by the report it opens rather than by an operator:
 * any support operator may read under it, so there is no operator to name, the ticket opens nothing, and the reference
 * is the request's.
 */
export async function ActiveBar({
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
  // one is not a state this bar can describe honestly, so it says nothing rather than guessing a time.
  if (request.expiresAt === null) return null;

  const [t, format] = await Promise.all([getTranslations(SUPPORT_ACCESS_MESSAGES), getFormatter()]);
  const report = request.report;
  const ends = mayAdminister(membership);
  const givenWithRequest = request.origin === SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST;
  const title = !givenWithRequest
    ? t('active.title')
    : report === null || report.entityName === null || report.fiscalYear === null
      ? t('withRequest.titleUnnamed')
      : t('withRequest.title', { report: t('withRequest.report', { entity: report.entityName, year: String(report.fiscalYear) }) });
  const operator = givenWithRequest ? null : (request.requesterEmail ?? t('unknownOperator'));

  return (
    <div role="status" className={styles.bar}>
      <Eye aria-hidden="true" className={styles.barIcon} />
      <div className={styles.barSay}>
        <p className={styles.barTitle}>{title}</p>
        <p>
          {t('active.body', {
            time: format.dateTime(request.expiresAt, 'stamp'),
            left: format.relativeTime(request.expiresAt, now),
          })}
        </p>
        {operator === null ? (
          <RequestDetails entries={[{ term: t('ticket'), value: request.ticketReference }]} />
        ) : (
          <details className={styles.barTicket}>
            <summary>
              {t('ticket')} <span className={styles.barReference}>{request.ticketReference}</span>
            </summary>
            <RequestDetails
              entries={[
                { term: t('operator'), value: operator },
                { term: t('reason'), value: request.reason },
              ]}
            />
          </details>
        )}
      </div>
      <div className={styles.barEnd}>
        {ends ? <EndControl requestId={request.id} /> : <p>{t('active.endNote')}</p>}
      </div>
    </div>
  );
}
