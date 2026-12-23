import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { thresholdGroups, type ThresholdShow } from '../../../tools/thresholds/threshold-table';
import { RulesTable, type RulesColumn } from '../../shared/table/rules-table';
import { RulesTableEmpty } from '../../shared/table/rules-table-empty';
import { RulesTableGroup } from '../../shared/table/rules-table-group';
import type { RowActs } from '../../shared/table/use-row-acts';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { ThresholdRow } from './threshold-row';

/** The thresholds, one row a rule, under what decides them (task 295.3; `A-05-thresholds`). */
export function ThresholdTable({
  revision,
  rows,
  names,
  show,
  search,
  opened,
  asked,
  acts,
}: {
  readonly revision: number;
  readonly rows: readonly EditedRow<ThresholdRule>[];
  readonly names: VocabularyNames;
  readonly show: ThresholdShow;
  readonly search: string;
  readonly opened: ReadonlySet<string>;
  readonly asked: boolean;
  readonly acts: RowActs<ThresholdRule>;
}) {
  const t = useTranslations(THRESHOLD_MESSAGES);
  const columns = useMemo<readonly RulesColumn[]>(
    () => [
      { key: 'questions', heading: t('columns.questions'), width: '42%' },
      { key: 'when', heading: t('columns.when') },
      { key: 'actions', heading: t('columns.actions'), width: '72px', heard: true },
    ],
    [t],
  );
  const groups = thresholdGroups({ rows, names, show, search });

  return (
    <RulesTable caption={t('caption', { revision })} columns={columns}>
      {groups.length === 0 ? <RulesTableEmpty columns={columns.length} /> : null}
      {groups.map(({ group, rows: grouped }) => (
        <RulesTableGroup
          key={group}
          name={t(`groups.${group}`)}
          count={t('rules', { count: grouped.length })}
          columns={columns.length}
        >
          {grouped.map((row) => (
            <ThresholdRow key={row.id} {...row} names={names} open={opened.has(row.id)} asked={asked} acts={acts} />
          ))}
        </RulesTableGroup>
      ))}
    </RulesTable>
  );
}
