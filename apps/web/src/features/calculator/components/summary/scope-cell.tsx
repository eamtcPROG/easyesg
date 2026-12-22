'use client';

import type { CalcScopeResult } from '@easyesg/contracts';
import { Check } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { formatFigure } from '@/lib/figure-format';
import { FIGURE_UNIT } from '../../tools/figure-unit';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { useCalculatorWords } from '../shared/use-calculator-words';
import styles from '../styles/summary.module.css';

/**
 * One of B3's two figures as the lines come to now (tasks 39.2, 291), and **beneath it whether it is whole**: how many
 * of its lines have no figure and are left out, or that every line has one — said either way, since a total with nothing
 * beside it does not say which it is. A scope with nothing measured says neither: there is no total to qualify.
 */
export function ScopeCell({
  scope,
  precision,
}: {
  readonly scope: CalcScopeResult;
  readonly precision: Readonly<Record<string, number>>;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.summary`);
  const format = useFormatter();
  const { scopeName, unitName } = useCalculatorWords();
  return (
    <div className={styles.cell}>
      <dt className={styles.label}>{scopeName(scope.ghgScope)}</dt>
      <dd className={scope.tonnesCo2e === null ? styles.none : styles.figure}>
        {scope.tonnesCo2e === null ? (
          t('none')
        ) : (
          <>
            {formatFigure({ value: scope.tonnesCo2e, places: precision[FIGURE_UNIT.TONNES], format })}{' '}
            <span className={styles.unit}>{unitName(FIGURE_UNIT.TONNES)}</span>
          </>
        )}
      </dd>
      {scope.unmeasured.length > 0 ? (
        <dd className={styles.standing}>
          <span className={styles.partial} aria-hidden="true" />
          {t('unmeasured', { count: scope.unmeasured.length })}
        </dd>
      ) : scope.tonnesCo2e === null ? null : (
        <dd className={styles.standing}>
          <Check className={styles.whole} aria-hidden="true" />
          {t('complete')}
        </dd>
      )}
    </div>
  );
}
