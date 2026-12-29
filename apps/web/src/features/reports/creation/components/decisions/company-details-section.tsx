import { RecordFields, RecordSection, Select, TextField } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ActivityPicker } from '@/features/entities/components/sections/identity/activity-picker';
import { ENTITY_RECORD_MESSAGES } from '@/features/entities/components/shared/entity-messages';
import { IDENTIFIER_FAULT, type IdentifierFault } from '@/features/entities/tools/identifiers';
import { COMPANY_DETAIL, type CompanyDetail, type CompanyDetailOffers, type CompanyDetails } from '../../tools/company-details';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import { COMPANY_IDNO_ID } from './question-ids';

/**
 * What the company's record lacks, asked where its first report starts (task 314; §12.5.6's task-314 row) — so a reader
 * is not sent from inside the report to the company's page for a legal form.
 *
 * **Only what is missing is asked, and nothing is required**: what is given goes to the record with the report, and what
 * is not can be given later. The fields are S-13's in S-13's words, because they are the same three facts.
 */
export function CompanyDetailsSection({
  asked,
  details,
  offers,
  problem,
  onEditAction,
}: {
  readonly asked: readonly CompanyDetail[];
  readonly details: CompanyDetails;
  readonly offers: CompanyDetailOffers;
  /** What *Create the report* found wrong with the IDNO, `null` until it was pressed and once the number holds. */
  readonly problem: IdentifierFault | null;
  readonly onEditAction: (patch: Partial<CompanyDetails>) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.details`);
  const tEntity = useTranslations(`${ENTITY_RECORD_MESSAGES}.identity`);

  const asksIdno = asked.includes(COMPANY_DETAIL.IDNO);
  const asksLegalForm = asked.includes(COMPANY_DETAIL.LEGAL_FORM);

  const idnoError = (): string | undefined => {
    if (problem === null) return undefined;
    return problem === IDENTIFIER_FAULT.MALFORMED ? tEntity('idnoMalformed') : tEntity('idnoCheckDigits');
  };

  return (
    <RecordSection id="report-company-details" heading={t('title')} description={t('hint')}>
      {asksIdno || asksLegalForm ? (
        <RecordFields>
          {asksIdno ? (
            <TextField
              id={COMPANY_IDNO_ID}
              label={tEntity('idno')}
              help={tEntity('idnoHelp')}
              inputMode="numeric"
              value={details.idno}
              onChange={(event) => onEditAction({ idno: event.target.value })}
              error={idnoError()}
            />
          ) : null}
          {asksLegalForm ? (
            <Select
              label={tEntity('legalForm')}
              placeholder={tEntity('legalFormPlaceholder')}
              options={offers.legalForms}
              value={details.legalForm}
              onValueChange={(legalForm) => onEditAction({ legalForm })}
            />
          ) : null}
        </RecordFields>
      ) : null}
      {asked.includes(COMPANY_DETAIL.ACTIVITIES) ? (
        <ActivityPicker
          chosen={details.activities}
          suggestions={offers.suggestions}
          onChange={(activities) => onEditAction({ activities })}
        />
      ) : null}
    </RecordSection>
  );
}
