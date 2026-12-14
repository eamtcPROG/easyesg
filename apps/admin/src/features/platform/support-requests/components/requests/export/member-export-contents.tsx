import { PERSONAL_DATA_CATEGORY } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/** What a member's export holds, in the record's order and words (§12.5.6's task-182 row (128)). */
const HELD = [
  PERSONAL_DATA_CATEGORY.PROFILE,
  PERSONAL_DATA_CATEGORY.MEMBERSHIPS,
  PERSONAL_DATA_CATEGORY.CHANGE_HISTORY,
] as const;

/**
 * What an operator reads before making the file (task 198): the categories it holds, that a change is in it without what
 * was typed — which the person is owed in the reply, or the gap reads as a fault — and that nothing here sends or keeps
 * it, so the reply carries it.
 */
export function MemberExportContents() {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.export`);
  const tRecords = useTranslations(DATA_REQUESTS_MESSAGES);
  return (
    <>
      <dl>
        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="t-label">{t('holds')}</dt>
          <dd className="t-body flex flex-col gap-[var(--space-1)]">
            <ul className="list-disc ps-[var(--space-5)]">
              {HELD.map((category) => (
                <li key={category}>{tRecords(`categories.${category}`)}</li>
              ))}
            </ul>
            <p className="t-caption text-[var(--text-muted)]">{t('withheld')}</p>
          </dd>
        </div>
      </dl>
      <p className="t-body">{t('reply')}</p>
    </>
  );
}
