'use client';

import { CALCULATOR_FIGURE, isCalculatorFigure, type CalculatorFigure, type DisclosureField } from '@easyesg/contracts';
import { FigureTile } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { CALCULATOR_MESSAGES } from '@/features/calculator/components/shared/calculator-messages';
import { useCalculatorWords } from '@/features/calculator/components/shared/use-calculator-words';
import { useLastYear } from '@/features/calculator/components/shared/use-last-year';
import { FIGURE_UNIT } from '@/features/calculator/tools/figure-unit';
import { formatFigure } from '@/lib/figure-format';
import { useStepFigures } from '../../providers/step-figures-context';
import { useSumParts } from './use-sum-parts';

/**
 * Scope 1 and Scope 2 together, read as each of them is (task 290): the figure, what it was added from, and last year's.
 * B3's for the reporting year, and C3's for its base and target year. Nobody replaces or explains it — it is the sum of
 * two figures that can each be, on their own cards.
 */
export function EmissionsTotal({
  field,
  figures,
  prior,
  warning,
}: {
  readonly field: DisclosureField;
  /** The step's figures as it was read, by the write queue's key — the scopes it was added from among them. */
  readonly figures: ReadonlyMap<string, string | null>;
  readonly prior: string | null;
  readonly warning?: ReactNode;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.figure`);
  const tMeasure = useTranslations(CALCULATOR_MESSAGES);
  const format = useFormatter();
  const { unitName } = useCalculatorWords();
  const { precision } = useStepFigures();
  const lastYear = useLastYear();
  const parts = useSumParts(field, figures);
  const figure = (value: string) => formatFigure({ value, places: precision[FIGURE_UNIT.TONNES], format });
  const tonnes = (value: string) => tMeasure('measure', { value: figure(value), unit: unitName(FIGURE_UNIT.TONNES) });
  const scopeWords: Readonly<Record<CalculatorFigure, (value: string) => string>> = {
    [CALCULATOR_FIGURE.SCOPE_1]: (value) => t('scopes.scope_1', { value }),
    [CALCULATOR_FIGURE.SCOPE_2_LOCATION_BASED]: (value) => t('scopes.scope_2_location_based', { value }),
  };
  const addends = parts.map((part) =>
    isCalculatorFigure(part.elementKey) ? scopeWords[part.elementKey](figure(part.value)) : figure(part.value),
  );

  return (
    <FigureTile
      label={null}
      {...(field.valueNumeric === null
        ? { empty: t('none') }
        : { figure: figure(field.valueNumeric), unit: unitName(FIGURE_UNIT.TONNES) })}
      origin={addends.length === 0 ? undefined : t('sum', { sum: addends.join(' + ') })}
      comparison={lastYear({ current: field.valueNumeric, prior, tonnes })}
      warning={warning}
    />
  );
}
