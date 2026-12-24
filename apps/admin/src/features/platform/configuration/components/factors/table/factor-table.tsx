import { useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { factorGroups, type FactorShow } from '../../../tools/factors/factor-table';
import { RulesTable } from '../../shared/table/rules-table';
import { RulesTableEmpty } from '../../shared/table/rules-table-empty';
import { RulesTableGroup } from '../../shared/table/rules-table-group';
import type { RowActs } from '../../shared/table/use-row-acts';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorColumns } from './factor-columns';
import { FactorRow } from './factor-row';

/** What either table of factors shows: which rows, narrowed how, under which revision's name. */
export interface FactorsShown {
  readonly revision: number;
  readonly scope: string;
  readonly rows: readonly EditedRow<FactorSource>[];
  readonly names: VocabularyNames;
  readonly show: FactorShow;
  readonly search: string;
}

/** A drafted revision's sources, grouped by the scope they count toward and typed in place (task 295.2; `A-05-rules`). */
export function FactorTable({
  revision,
  scope,
  rows,
  names,
  show,
  search,
  opened,
  asked,
  acts,
}: FactorsShown & {
  /** The rows standing open. */
  readonly opened: ReadonlySet<string>;
  readonly asked: boolean;
  readonly acts: RowActs<FactorSource>;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const columns = useFactorColumns({ edited: true });
  const groups = factorGroups({ rows, show, search, nameOf: (key) => names.sources.get(key) ?? '' });

  return (
    <RulesTable caption={t('caption', { revision })} columns={columns}>
      {groups.length === 0 ? <RulesTableEmpty columns={columns.length} /> : null}
      {groups.map((group) => (
        <RulesTableGroup
          key={group.key}
          name={t(`groups.${group.key}`)}
          count={t('sources', { count: group.rows.length })}
          columns={columns.length}
        >
          {group.rows.map((row) => (
            <FactorRow
              key={row.id}
              {...row}
              scope={scope}
              names={names}
              open={opened.has(row.id)}
              asked={asked}
              acts={acts}
            />
          ))}
        </RulesTableGroup>
      ))}
    </RulesTable>
  );
}
