import type { RuleRevision } from '@easyesg/contracts';
import { DateField, TextField } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { FACTOR_FIELD, factorFieldId, type FactorFault, type FactorField } from '../../../tools/factors/factor-faults';
import { WINDOW_EFFECT, windowEffect } from '../../../tools/factors/factor-revision';
import type { FactorHeader } from '../../../tools/factors/factor-sources';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorFault } from '../shared/use-factor-fault';

/**
 * A drafted revision's own three fields (task 295.2; `A-05-rules`): the label a report prints beside its figures, and
 * the reporting periods it applies to by the day they start.
 *
 * **A window that cannot be published says so as it is chosen**, not once the publication is refused: it is a choice
 * between revisions already on the page.
 */
export function RevisionFields({
  scope,
  header,
  faults,
  revisions,
  asked,
  onChange,
}: {
  readonly scope: string;
  readonly header: FactorHeader;
  readonly faults: readonly FactorFault[];
  readonly revisions: readonly RuleRevision[];
  readonly asked: boolean;
  readonly onChange: (header: FactorHeader) => void;
}) {
  const t = useTranslations(`${FACTOR_MESSAGES}.fields`);
  const word = useFactorFault();
  const effect = windowEffect({ revisions, window: header });
  const overlapped = effect.kind === WINDOW_EFFECT.JOINS ? undefined : effect.revision;
  const errorOf = (field: FactorField, said: boolean) => {
    const fault = faults.find((each) => each.source === null && each.field === field);
    return said && fault !== undefined ? word({ ...fault, overlapped }) : undefined;
  };

  return (
    <div className="flex flex-wrap gap-[20px] [&>*]:w-full">
      <div className="sm:max-w-[220px]">
        <TextField
          id={factorFieldId({ scope, field: FACTOR_FIELD.LABEL })}
          label={t('label')}
          help={t('labelHelp')}
          autoComplete="off"
          value={header.label}
          error={errorOf(FACTOR_FIELD.LABEL, asked)}
          onChange={(event) => onChange({ ...header, label: event.currentTarget.value })}
        />
      </div>
      <div className="sm:max-w-[260px]">
        <DateField
          id={factorFieldId({ scope, field: FACTOR_FIELD.VALID_FROM })}
          label={t('validFrom')}
          help={t('validFromHelp')}
          value={header.validFrom}
          error={errorOf(FACTOR_FIELD.VALID_FROM, true)}
          onChange={(event) => onChange({ ...header, validFrom: event.currentTarget.value })}
        />
      </div>
      <div className="sm:max-w-[260px]">
        <DateField
          id={factorFieldId({ scope, field: FACTOR_FIELD.VALID_TO })}
          label={t('validTo')}
          help={t('validToHelp')}
          value={header.validTo}
          error={errorOf(FACTOR_FIELD.VALID_TO, true)}
          onChange={(event) => onChange({ ...header, validTo: event.currentTarget.value })}
        />
      </div>
    </div>
  );
}
