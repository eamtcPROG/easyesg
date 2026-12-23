import { useFormatter, useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { THRESHOLD_SHOW, countThresholds, type ThresholdShow } from '../../../tools/thresholds/threshold-table';
import { RulesToolbar } from '../../shared/table/rules-toolbar';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';

/** What stands over the thresholds: a question to find, which rules by what decides them, and one more. */
export function ThresholdToolbar({
  rows,
  names,
  show,
  search,
  onShow,
  onSearch,
  onAdd,
}: {
  readonly rows: readonly EditedRow<ThresholdRule>[];
  readonly names: VocabularyNames;
  readonly show: ThresholdShow;
  readonly search: string;
  readonly onShow: (show: ThresholdShow) => void;
  readonly onSearch: (search: string) => void;
  readonly onAdd: () => void;
}) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.toolbar`);
  const format = useFormatter();
  return (
    <RulesToolbar
      search={{ label: t('search'), value: search, onChange: onSearch }}
      show={{
        label: t('show'),
        value: show,
        options: Object.values(THRESHOLD_SHOW).map((value) => ({
          value,
          label: t(`shows.${value}`),
          count: format.number(countThresholds({ rows, names }, value), 'integer'),
        })),
        onChange: onShow,
      }}
      add={{ label: t('add'), onAdd }}
    />
  );
}
