import { API_OUTCOME, type ListedReport } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { TextLink } from '@easyesg/ui';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { contactStartsGranting } from '@/lib/help-contact-access';
import { helpOriginOf, originStepOf } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import { readHelpArticles } from '@/server/data/help-content';
import { readOwnSupportRequests, readReaderReports, readReportFactorSet } from '@/server/data/help-work';
import { readSupportChannel } from '@/server/data/support-channel';
import { type HelpSearchParams } from '../../../shared/help-address';
import pageStyles from '../../../shared/help-page.module.css';
import { HelpTrail } from '../../../shared/help-trail';
import { openDraftOf } from '../../../shared/open-draft';
import { browserSummaryOf } from '../../tools/browser-summary';
import { sectionsOf, type ContactReport } from '../../tools/contact-reports';
import type { KnownReader } from '../../tools/known-reader';
import { ContactForm } from '../form/contact-form';
import { EARLIER_REQUESTS_ID, EarlierRequests } from '../rail/earlier-requests';
import { ReplyExpectation } from '../rail/reply-expectation';
import { UrgentAdvice } from '../rail/urgent-advice';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/**
 * S-34 — write to support (tasks 77.4, 227; UC-182, FR-212; `design_spec.md` S-34, as `EasyESG Help Centre.dc.html`'s
 * artboard 04 draws it — `architecture.md` §12.5.6's task-227 row (1)): the trail bar, then the form as a card with
 * the right-hand column beside it; one primary action. **Its one read is the support channel**, read with no session
 * (row (4)): its mailbox, which the card's foot names, and since task 228 its promise, which the column leads with (row
 * (5)); the reader the route resolved, or `null`, is all else it needs, and the form does the one write.
 *
 * **Since task 236 it reads what travels** (§12.5.6's task-236 row): the library in the interface's language, which
 * *While you write* matches in the browser, and for a member the reports they may name, each with the factor set its
 * figures use, the form starting from the one the help was opened from, else the open report changed last — the
 * task-235 rule, the same function. The browser is summarised here from the User-Agent the route hands over, which goes
 * no further.
 *
 * **Since task 239 a signed-in reader's earlier requests** (§12.5.6's task-239 row (6)): the right-hand column's second
 * card, and *Your earlier requests (n)* at the bar's end leading to it, both drawn only where the reader has sent any — a
 * read that fails draws neither.
 *
 * **Its reads start together, and nothing waits for a read per report** (task 275; §12.5.6's task-275 rows (1), (2)): the
 * reader the route asked for is awaited beside the section's own reads, and each report's factor set reaches the form as
 * a promise, drawn when it answers.
 */
export async function ContactSupport({
  reader: signedIn,
  locale,
  searchParams,
}: {
  /** Who is signed in, on its way, or `null` for a visitor. */
  readonly reader: Promise<KnownReader> | null;
  readonly locale: Locale;
  /**
   * The address: where the help was opened from (`from`, UX-4) and whether S-32's *Grant temporary access* opened it
   * (`access`, task 238), which starts the support-access switch on.
   */
  readonly searchParams: HelpSearchParams;
}) {
  const [address, requestHeaders] = await Promise.all([searchParams, headers()]);
  const origin = helpOriginOf(address.from);
  const startsGranting = contactStartsGranting(address.access);
  const userAgent = requestHeaders.get('user-agent');
  const [reader, t, tArticle, channel, library, reportsRead, earlierRead] = await Promise.all([
    signedIn,
    getTranslations(CONTACT_MESSAGES),
    getTranslations('help.article'),
    readSupportChannel(),
    readHelpArticles(locale),
    signedIn === null ? null : readReaderReports(),
    signedIn === null ? null : readOwnSupportRequests(),
  ]);
  const earlier = earlierRead?.status === API_OUTCOME.Ok && earlierRead.value.total > 0 ? earlierRead.value : null;
  const published = channel.status === API_OUTCOME.Ok ? channel.value : null;
  const held = reportsRead?.status === API_OUTCOME.Ok ? reportsRead.value.items : [];
  const reports = held.map(contactReportOf);
  const draft = openDraftOf({ reports: held, origin: originStepOf(origin) });
  const section =
    draft?.module !== null && draft?.module !== undefined && sectionsOf(draft.report.scope).includes(draft.module)
      ? draft.module
      : '';

  return (
    <>
      <HelpTrail trail={[{ href: ROUTES.HELP_CENTRE, label: tArticle('breadcrumb') }]} current={t('title')}>
        {earlier === null ? undefined : (
          <TextLink href={`#${EARLIER_REQUESTS_ID}`}>{t('earlier.link', { count: earlier.total })}</TextLink>
        )}
      </HelpTrail>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={pageStyles.page}>
        <div className={`${pageStyles.columns} ${pageStyles.inner}`}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
              <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
            </div>
            <ContactForm
              reader={reader}
              locale={locale}
              address={published === null ? null : published.address}
              reports={reports}
              preselected={{ report: draft?.report.id ?? '', module: section }}
              browser={browserSummaryOf(userAgent)}
              articles={library.status === API_OUTCOME.Ok ? library.value.items : []}
              origin={origin}
              startsGranting={startsGranting}
            />
          </div>
          <div className={pageStyles.rail}>
            {published === null ? null : <ReplyExpectation channel={published} />}
            {earlier === null ? null : <EarlierRequests requests={earlier} />}
            <UrgentAdvice />
          </div>
        </div>
      </main>
    </>
  );
}

/** A report as S-34 names it, with its factor set asked for and not awaited (row (2)). */
const contactReportOf = (report: ListedReport): ContactReport => ({
  id: report.id,
  entityName: report.subject.entityName,
  fiscalYear: report.subject.fiscalYear,
  scope: report.scope,
  taxonomyVersion: report.taxonomyVersion,
  factorSet: factorSetLabelOf(report.id),
});

/**
 * The set's label, or `null` where none could be read. **It never rejects**: it crosses to the browser as a promise,
 * where a rejection would take the form down for one fact it can do without.
 */
const factorSetLabelOf = (reportId: string): Promise<string | null> =>
  readReportFactorSet(reportId).then(
    (read) => (read.status === API_OUTCOME.Ok ? read.value.label : null),
    () => null,
  );
