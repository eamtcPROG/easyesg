'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { formatFigure } from '@/lib/figure-format';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { useCalculatorWords } from '../shared/use-calculator-words';

/**
 * A line's figures as its card writes them, with their unit: **exact**, a bill's own figure with every digit it was
 * typed with (NFR-26), and **rounded** once to the places the configuration gives the unit — what is computed (§12.5.6's
 * task-39 row (7)).
 */
export function useMeasure(precision: Readonly<Record<string, number>>) {
  const t = useTranslations(CALCULATOR_MESSAGES);
  const format = useFormatter();
  const { unitName } = useCalculatorWords();
  return {
    exact: ({ value, unit }: { readonly value: string | null; readonly unit: string | null }): string =>
      t('measure', {
        value: value === null ? '—' : formatFigure({ value, places: undefined, format }),
        unit: unit === null ? '' : unitName(unit),
      }),
    rounded: ({ value, unit }: { readonly value: string; readonly unit: string }): string =>
      t('measure', { value: formatFigure({ value, places: precision[unit], format }), unit: unitName(unit) }),
  };
}

export type Measure = ReturnType<typeof useMeasure>;
