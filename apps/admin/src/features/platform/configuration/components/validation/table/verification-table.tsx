import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { VerificationRule } from '../../../tools/validation/verification-rules';
import {
  VERIFICATION_SHOW,
  isOwnGroup,
  standsOpen,
  verificationGroups,
  type VerificationShow,
} from '../../../tools/validation/verification-table';
import { RulesTable, type RulesColumn } from '../../shared/table/rules-table';
import { RulesTableEmpty } from '../../shared/table/rules-table-empty';
import { RulesTableGroup } from '../../shared/table/rules-table-group';
import type { RowActs } from '../../shared/table/use-row-acts';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { VerificationRow } from './verification-row';

/**
 * The verification rules, one row each, under the module of the question they are about (task 295.4; `A-05-validation`).
 *
 * **A module's rules fold, but not while something is looked for**: with a word or a filter, every row left is one that
 * was asked for, and a closed heading would only hide it.
 */
export function VerificationTable({
  revision,
  rows,
  names,
  show,
  search,
  opened,
  folds,
  asked,
  acts,
  onTurn,
}: {
  readonly revision: number;
  readonly rows: readonly EditedRow<VerificationRule>[];
  readonly names: VocabularyNames;
  readonly show: VerificationShow;
  readonly search: string;
  readonly opened: ReadonlySet<string>;
  readonly folds: ReadonlyMap<string, boolean>;
  readonly asked: boolean;
  readonly acts: RowActs<VerificationRule>;
  readonly onTurn: (group: { readonly key: string; readonly open: boolean }) => void;
}) {
  const t = useTranslations(VERIFICATION_MESSAGES);
  const columns = useMemo<readonly RulesColumn[]>(
    () => [
      { key: 'check', heading: t('columns.check'), width: '25%' },
      { key: 'question', heading: t('columns.question') },
      { key: 'when', heading: t('columns.when'), width: '22%' },
      { key: 'verdict', heading: t('columns.verdict'), width: '16%' },
      { key: 'actions', heading: t('columns.actions'), width: '72px', heard: true },
    ],
    [t],
  );
  const groups = verificationGroups({ rows, names, show, search });
  const looking = search.trim() !== '' || show !== VERIFICATION_SHOW.ALL;
  const nameOf = (key: string) =>
    isOwnGroup(key) ? t(`groups.${key}`) : t('groups.module', { code: key, name: names.modules.get(key) ?? '' });

  return (
    <RulesTable caption={t('caption', { revision })} columns={columns}>
      {groups.length === 0 ? <RulesTableEmpty columns={columns.length} /> : null}
      {groups.map((group) => {
        const open = looking || standsOpen({ groups, group, folds, opened });
        const name = nameOf(group.key);
        return (
          <RulesTableGroup
            key={group.key}
            name={name}
            count={t('rules', { count: group.rows.length })}
            columns={columns.length}
            fold={
              looking
                ? undefined
                : { open, label: t('fold', { name }), onToggle: () => onTurn({ key: group.key, open: !open }) }
            }
          >
            {group.rows.map((row) => (
              <VerificationRow key={row.id} {...row} names={names} open={opened.has(row.id)} asked={asked} acts={acts} />
            ))}
          </RulesTableGroup>
        );
      })}
    </RulesTable>
  );
}
