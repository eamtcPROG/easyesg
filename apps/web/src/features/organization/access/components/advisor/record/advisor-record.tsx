import type { ClientAccessEntry } from '@easyesg/contracts';
import { RecordCard } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { ACCESS_TAB } from '../../../tools/access-tabs';
import { AccessBackBar } from '../../shared/access-back-bar';
import { RelationshipChip } from '../../shared/relationship-chip';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { AdvisorEnterers } from './advisor-enterers';
import { AdvisorOpens } from './advisor-opens';
import { AdvisorRecordAside } from './advisor-record-aside';

/** A firm's running grant (task 289): what it opens and until when, who can enter today, and beside them what ends it. */
export async function AdvisorRecord({
  entry,
  answer,
}: {
  readonly entry: ClientAccessEntry;
  /** What the last act on this page came to, above the card. */
  readonly answer: ReactNode;
}) {
  const [t, format] = await Promise.all([getTranslations(`${ADVISOR_ACCESS_MESSAGES}.record`), getFormatter()]);
  const date = format.dateTime(entry.requestedAt, 'long');

  return (
    <RecordCard
      bar={<AccessBackBar tab={ACCESS_TAB.ADVISORS} current={entry.firmName} />}
      title={entry.firmName}
      state={<RelationshipChip state={entry.state} />}
      summary={
        entry.requester === null
          ? t('summaryUnknown', { date })
          : t('summary', { person: entry.requester.displayName, date })
      }
      notice={answer}
      aside={<AdvisorRecordAside />}
    >
      <AdvisorOpens entry={entry} />
      <AdvisorEnterers entry={entry} />
    </RecordCard>
  );
}
