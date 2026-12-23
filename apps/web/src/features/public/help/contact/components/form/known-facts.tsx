'use client';

import type { Locale } from '@easyesg/i18n';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import type { ContactReport } from '../../tools/contact-reports';
import type { ContactFields } from '../../tools/contact-request';
import type { KnownReader } from '../../tools/known-reader';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';
import { FactorSetFact } from './factor-set-fact';
import { KnownFact } from './known-fact';

/** Where a role is worded — S-16's own, so the request names a role as the users screen does. */
const ROLE_NAMES = 'organization.access.roles';

/**
 * What travels with a request instead of being asked (tasks 77, 227, 236; UX-109's Redundant Entry; artboard 04's *Sent
 * with your message, so you do not have to describe it*; `architecture.md` §12.5.6's task-236 row (2)) — set out as
 * facts, exactly what will be recorded. For a member the account's name and address, the organization and the role held
 * in it, and with the report chosen its entity and year, the taxonomy version it pins and the factor set its figures
 * use; for every sender the interface's language and the browser, where the route recognised one. **The factor set is the
 * one fact that may arrive after the rest** (task 275.2), so it has a boundary of its own and no fallback: whether there
 * is one to name is what the read says.
 */
export function KnownFacts({
  control,
  reader,
  reports,
  locale,
  browser,
}: {
  readonly control: Control<ContactFields>;
  readonly reader: KnownReader | null;
  readonly reports: readonly ContactReport[];
  /** The interface's language — the request's own, which the api records. */
  readonly locale: Locale;
  readonly browser: string | null;
}) {
  const t = useTranslations(CONTACT_MESSAGES);
  const tRoles = useTranslations(ROLE_NAMES);
  const reportId = useWatch({ control, name: 'report' });
  const report = reader === null ? null : (reports.find((entry) => entry.id === reportId) ?? null);

  return (
    <section aria-labelledby="contact-known" className={styles.known}>
      <h2 id="contact-known" className={styles.knownHeading}>
        {t('known.heading')}
      </h2>
      <dl className={styles.facts}>
        {reader === null ? null : (
          <>
            <KnownFact term={t('known.name')}>{reader.name}</KnownFact>
            <KnownFact term={t('known.email')}>{reader.email}</KnownFact>
            {reader.organizationName === null ? null : (
              <KnownFact term={t('known.organization')}>{reader.organizationName}</KnownFact>
            )}
            {reader.role === null ? null : <KnownFact term={t('known.role')}>{tRoles(reader.role)}</KnownFact>}
          </>
        )}
        {report === null ? null : (
          <>
            <KnownFact term={t('known.report')}>
              {t('report.option', { entity: report.entityName, year: String(report.fiscalYear) })}
            </KnownFact>
            <KnownFact term={t('known.taxonomy')}>{report.taxonomyVersion}</KnownFact>
            <Suspense fallback={null}>
              <FactorSetFact label={report.factorSet} />
            </Suspense>
          </>
        )}
        <KnownFact term={t('known.interface')}>{t(`replyLocale.options.${locale}`)}</KnownFact>
        {browser === null ? null : <KnownFact term={t('known.browser')}>{browser}</KnownFact>}
      </dl>
    </section>
  );
}
