import type { ClientAccessEntry } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PeopleList } from '../../shared/people-list';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * The firm's people who can enter this organization today (task 119.2; FR-198) — the firm's administrators and the staff
 * its own scope sends here, read inside the firm's query. The firm decides who they are, which the section says.
 */
export async function AdvisorEnterers({ entry }: { readonly entry: ClientAccessEntry }) {
  const t = await getTranslations(`${ADVISOR_ACCESS_MESSAGES}.record.enterers`);
  return (
    <RecordSection id="advisor-enterers" heading={t('heading')} description={t('description')}>
      <PeopleList people={entry.enterers} organization={entry.firmName} none={t('none')} />
    </RecordSection>
  );
}
