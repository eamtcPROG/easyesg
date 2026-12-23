import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { toggled } from '../../../tools/editing/toggled';
import { factorGroups } from '../../../tools/factors/factor-table';
import { RulesTable } from '../../shared/table/rules-table';
import { RulesTableEmpty } from '../../shared/table/rules-table-empty';
import { RulesTableGroup } from '../../shared/table/rules-table-group';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorColumns } from './factor-columns';
import type { FactorsShown } from './factor-table';
import { PublishedFactorRow } from './published-factor-row';

/** A published revision's sources, read: the same table with no field in it, each row opening to the rest of its source. */
export function PublishedFactorTable({ revision, scope, rows, names, show, search }: FactorsShown) {
  const t = useTranslations(FACTOR_MESSAGES);
  const columns = useFactorColumns({ edited: false });
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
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
          {group.rows.map(({ id, value }) =>
            value === null ? null : (
              <PublishedFactorRow
                key={id}
                scope={scope}
                source={value}
                names={names}
                open={opened.has(id)}
                onToggle={() => setOpened((held) => toggled(held, id))}
              />
            ),
          )}
        </RulesTableGroup>
      ))}
    </RulesTable>
  );
}
