import { RadioGroup, RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { CREATION_QUESTION } from '../../tools/unanswered-question';
import type { OfferedEntity } from '../../tools/report-creation';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { NewReportNoEntity } from '../states/new-report-no-entity';
import { headingOf, QUESTION_ID } from './question-ids';

const ID = QUESTION_ID[CREATION_QUESTION.ENTITY];

/**
 * Which company the report is for — **asked only where there is a choice** (task 312). One company is a fact, stated; a
 * question with one answer would be a step a new company takes for nothing. With none, the way to add one stands here.
 */
export function EntityQuestion({
  entities,
  entityId,
  missing,
  onChooseAction,
}: {
  readonly entities: readonly OfferedEntity[];
  readonly entityId?: string;
  /** *Create the report* was pressed with this unanswered. */
  readonly missing: boolean;
  readonly onChooseAction: (entityId: string) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.entity`);

  if (entities.length === 0) {
    return (
      <RecordSection id={ID} heading={t('title')}>
        <NewReportNoEntity />
      </RecordSection>
    );
  }

  if (entities.length === 1) {
    return (
      <RecordSection id={ID} heading={t('title')}>
        <p className={styles.soleEntity}>{entities[0].name}</p>
      </RecordSection>
    );
  }

  return (
    <RecordSection id={ID} heading={t('title')} description={t('hint')}>
      <RadioGroup
        className={styles.companies}
        labelledBy={headingOf(ID)}
        required
        value={entityId}
        onValueChange={onChooseAction}
        error={missing ? t('missing') : undefined}
        options={entities.map((entity) => ({ value: entity.id, label: entity.name }))}
      />
    </RecordSection>
  );
}
