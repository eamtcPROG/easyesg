import { GHG_SCOPE, isGhgScope } from '@easyesg/contracts';
import { Select, TextArea } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FACTOR_FIELD, factorFieldId } from '../../../tools/factors/factor-faults';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorFault } from '../shared/use-factor-fault';
import { FactorConversions } from './factor-conversions';

/** The rest of a source, under its row (task 295.2; `A-05-rules`): its conversions, the scope it counts toward, its reference. */
export function FactorDetails({
  scope,
  source,
  base,
  name,
  names,
  asked,
  onChange,
}: {
  readonly scope: string;
  readonly source: FactorSource;
  readonly base: FactorSource | null;
  readonly name: string;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  readonly onChange: (source: FactorSource) => void;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const word = useFactorFault();
  const unreferenced = asked && source.reference.trim() === '';

  return (
    // Wrapping by what each needs, not by the window: beside the console's navigation the row is narrower than it says.
    <div className="flex flex-wrap items-start gap-x-[var(--space-6)] gap-y-[var(--space-5)]">
      <div className="min-w-0 flex-[0_1_340px]">
        <FactorConversions scope={scope} source={source} base={base} name={name} names={names} asked={asked} onChange={onChange} />
      </div>
      <div className="min-w-0 flex-[0_1_260px]">
        <Select
          label={t('scope.label')}
          help={t('scope.help')}
          value={source.ghgScope}
          options={Object.values(GHG_SCOPE).map((each) => ({ value: each, label: t(`scopes.${each}`) }))}
          onValueChange={(ghgScope) => {
            if (isGhgScope(ghgScope)) onChange({ ...source, ghgScope });
          }}
        />
      </div>
      <div className="min-w-0 flex-[1_1_320px]">
        <TextArea
          id={factorFieldId({ scope, field: FACTOR_FIELD.REFERENCE, source: source.key })}
          label={t('reference.label')}
          help={t('reference.help')}
          rows={5}
          value={source.reference}
          error={
            unreferenced
              ? word({ field: FACTOR_FIELD.REFERENCE, source: source.key, fault: NUMBER_FAULT.MISSING })
              : undefined
          }
          onChange={(event) => onChange({ ...source, reference: event.currentTarget.value })}
        />
      </div>
    </div>
  );
}
