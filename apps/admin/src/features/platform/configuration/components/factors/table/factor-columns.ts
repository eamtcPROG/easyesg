import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import type { RulesColumn } from '../../shared/table/rules-table';
import { FACTOR_MESSAGES } from '../shared/factor-messages';

/** The factor table's columns, at `A-05-rules`' proportions — the reference takes what the others leave. */
export function useFactorColumns({ edited }: { readonly edited: boolean }): readonly RulesColumn[] {
  const t = useTranslations(`${FACTOR_MESSAGES}.columns`);
  return useMemo(
    () => [
      { key: 'source', heading: t('source'), width: '31%' },
      { key: 'units', heading: t('units'), width: '14%' },
      { key: 'factor', heading: t('factor'), width: '19%', end: true },
      { key: 'reference', heading: t('reference') },
      ...(edited ? [{ key: 'actions', heading: t('actions'), width: '72px', heard: true }] : []),
    ],
    [t, edited],
  );
}
