import { RadioGroup, RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { CREATION_QUESTION } from '../../tools/unanswered-question';
import type { OfferedEntity } from '../../tools/report-creation';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { NewReportNoEntity } from '../states/new-report-no-entity';
import { headingOf, QUESTION_ID } from './question-ids';

const ID = QUESTION_ID[CREATION_QUESTION.ENTITY];

/** S-39's first question — which company the report is for, or the way to add one where there is none to choose. */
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

  return (
    <RecordSection id={ID} heading={t('title')} description={t('hint')}>
      {entities.length === 0 ? (
        <NewReportNoEntity />
      ) : (
        <RadioGroup
          className={styles.answers}
          labelledBy={headingOf(ID)}
          required
          value={entityId}
          onValueChange={onChooseAction}
          error={missing ? t('missing') : undefined}
          options={entities.map((entity) => ({ value: entity.id, label: entity.name }))}
        />
      )}
    </RecordSection>
  );
}
