import type { RuleQuestion } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FIELDS_MESSAGES } from './fields-messages';
import { QuestionPicker } from './question-picker';
import { RemoveButton } from './remove-button';

/**
 * Several questions of the standard (task 295): the ones chosen, each with what takes it out, and a picker that adds the
 * next. **One at a time, by name**, where a list of a hundred and more boxes would have to be read to find two.
 *
 * In `shared/` because a threshold's questions and a verification rule's are both chosen in it.
 */
export function QuestionList({
  id,
  label,
  help,
  error,
  names,
  among,
  values,
  beside,
  onAdd,
  onRemove,
}: {
  /** The picker's, so what is missing leads to the box that adds one. */
  readonly id: string;
  readonly label: string;
  readonly help?: ReactNode;
  readonly error?: ReactNode;
  readonly names: VocabularyNames;
  readonly among?: (question: RuleQuestion) => boolean;
  readonly values: readonly string[];
  /** What else a chosen question carries — the row of a breakdown it is about, a sum's weight. */
  readonly beside?: (index: number) => ReactNode;
  readonly onAdd: (key: string) => void;
  readonly onRemove: (index: number) => void;
}) {
  const t = useTranslations(FIELDS_MESSAGES);
  return (
    <div className="flex min-w-0 flex-col gap-[var(--space-3)]">
      <QuestionPicker
        id={id}
        label={label}
        help={help}
        error={error}
        names={names}
        among={among}
        without={beside === undefined ? values : undefined}
        value=""
        onChoose={onAdd}
      />
      {values.length === 0 ? null : (
        <ul className="flex flex-col gap-[var(--space-2)]">
          {values.map((key, index) => {
            const name = names.questions.get(key)?.name ?? t('unnamed');
            return (
              // A question may stand twice — two rows of one breakdown — so its place is part of what it is.
              <li
                key={`${index}-${key}`}
                className="flex flex-wrap items-center gap-x-[var(--space-3)] gap-y-[var(--space-2)] rounded-[var(--radius-1)] border border-[var(--border-default)] bg-[var(--surface-default)] ps-[var(--space-4)] pe-[var(--space-2)]"
              >
                <span className="min-w-0 flex-[1_1_12rem] py-[var(--space-3)] [font:400_14px/20px_var(--font-text)]">{name}</span>
                {beside?.(index)}
                <RemoveButton label={t('removeNamed', { name })} onRemove={() => onRemove(index)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
