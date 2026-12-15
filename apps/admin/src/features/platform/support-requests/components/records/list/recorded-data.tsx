import type { DataSubjectRequestRecord } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { keepsData } from '../../../tools/data-request-fields';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/**
 * The data a request was carried out on, under the words its kind gives them (task 196), and beneath them what an
 * erasure kept. **An erasure may have erased nothing** — where the request itself was all the platform held — and says
 * so rather than leaving the line blank.
 */
export function RecordedData({ record }: { readonly record: DataSubjectRequestRecord }) {
  const t = useTranslations(DATA_REQUESTS_MESSAGES);
  const format = useFormatter();
  const worded = (categories: DataSubjectRequestRecord['categories']): string =>
    categories.length === 0
      ? t('nothing')
      : format.list(
          categories.map((category) => t(`categories.${category}`)),
          'enumeration',
        );

  return (
    <dl className="flex flex-col gap-[var(--space-2)]">
      <div>
        <dt className="t-caption text-[var(--text-muted)]">{t(`acted.${record.kind}`)}</dt>
        <dd>{worded(record.categories)}</dd>
      </div>
      {keepsData(record.kind) ? (
        <div>
          <dt className="t-caption text-[var(--text-muted)]">{t('kept')}</dt>
          <dd>{worded(record.retained)}</dd>
        </div>
      ) : null}
    </dl>
  );
}
