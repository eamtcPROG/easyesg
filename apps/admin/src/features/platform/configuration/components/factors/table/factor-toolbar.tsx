import { useFormatter, useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { FACTOR_SHOW, countFactors, type FactorShow } from '../../../tools/factors/factor-table';
import { RulesToolbar } from '../../shared/table/rules-toolbar';
import { FACTOR_MESSAGES } from '../shared/factor-messages';

/** What stands over the factors: a word, *Toate · Domeniul 1 · Domeniul 2 · Schimbate*, and — over a draft — a source more. */
export function FactorToolbar({
  rows,
  shows = Object.values(FACTOR_SHOW),
  show,
  search,
  onShow,
  onSearch,
  onAdd,
}: {
  readonly rows: readonly EditedRow<FactorSource>[];
  /** The filters offered: a published revision has no changes to filter by. */
  readonly shows?: readonly FactorShow[];
  readonly show: FactorShow;
  readonly search: string;
  readonly onShow: (show: FactorShow) => void;
  readonly onSearch: (search: string) => void;
  readonly onAdd?: () => void;
}) {
  const t = useTranslations(`${FACTOR_MESSAGES}.toolbar`);
  const format = useFormatter();
  return (
    <RulesToolbar
      search={{ label: t('search'), value: search, onChange: onSearch }}
      show={{
        label: t('show'),
        value: show,
        options: shows.map((value) => ({
          value,
          label: t(`shows.${value}`),
          count: format.number(countFactors(rows, value), 'integer'),
        })),
        onChange: onShow,
      }}
      add={onAdd === undefined ? undefined : { label: t('add'), onAdd }}
    />
  );
}
