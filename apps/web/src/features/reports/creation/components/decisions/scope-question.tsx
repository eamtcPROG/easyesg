import { isReportScope, REPORT_SCOPE, type ReportScope } from '@easyesg/contracts';
import { RadioGroup, RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { headingOf } from './question-ids';

const ID = 'report-scope';

/**
 * S-39's third question — how much of the standard the report covers (UX-9 as amended; task 78.4): the eleven Basic
 * modules, or those and C1 … C9. It always holds an answer, so it can never be the one that is missing.
 */
export function ScopeQuestion({
  scope,
  onChooseAction,
}: {
  readonly scope: ReportScope;
  readonly onChooseAction: (scope: ReportScope) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.scope`);

  return (
    <RecordSection id={ID} heading={t('title')} description={t('hint')}>
      <RadioGroup
        className={styles.answers}
        labelledBy={headingOf(ID)}
        value={scope}
        onValueChange={(value) => {
          if (isReportScope(value)) onChooseAction(value);
        }}
        options={[
          { value: REPORT_SCOPE.BASIC, label: t('basic.label'), description: t('basic.description') },
          {
            value: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE,
            label: t('comprehensive.label'),
            description: t('comprehensive.description'),
          },
        ]}
      />
    </RecordSection>
  );
}
