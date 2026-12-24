'use client';

import type { FigureComparison } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { changeWords, relativeChange } from '@/features/wizard/tools/relative-change';
import { formatShare } from '@/lib/figure-format';
import { CALCULATOR_MESSAGES } from './calculator-messages';

/**
 * Last year's emission beside this year's, as the figure tile takes it (task 290): the figure, which way it moved and by
 * how much. `undefined` where there is no last year, or nothing to measure a change against — a prior period of zero has
 * no percentage, and the tile then says nothing rather than a figure with no movement.
 *
 * In `components/shared/` because the calculated figure shows it, and so does the emissions total in S-07's step.
 */
export function useLastYear(): (input: {
  readonly current: string | null;
  readonly prior: string | null;
  /** How this figure's screen writes tonnes — the caller's, so both figures are rounded alike. */
  readonly tonnes: (value: string) => string;
}) => FigureComparison | undefined {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.figure`);
  const format = useFormatter();

  return ({ current, prior, tonnes }) => {
    const change = relativeChange({ base: prior, later: current });
    if (prior === null || change === null) return undefined;
    const { trend, size, places } = changeWords(change);
    return { label: t('lastYear'), value: tonnes(prior), trend, change: t(trend, { change: formatShare({ value: size, places, format }) }) };
  };
}
