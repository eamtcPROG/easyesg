import type { RuleQuestion } from '@easyesg/contracts';
import { CheckboxMark } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FieldGroup } from '../../shared/fields/field-group';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';

/**
 * The choices of the deciding question, every one a box (task 295.3; `A-05-thresholds`) — the sector's as sections, by
 * the names of the classification a report's codes are stored in (`architecture.md` §12.5.6's task-295 row (9)). A
 * chosen one is lifted off the opened row's ground, so the five of twenty-two are seen before they are read.
 */
export function MemberBoxes({
  id,
  question,
  names,
  members,
  error,
  onChange,
}: {
  /** The first box's, which what is missing leads to. */
  readonly id: string;
  readonly question: RuleQuestion;
  readonly names: VocabularyNames;
  readonly members: readonly string[];
  readonly error?: string;
  readonly onChange: (members: readonly string[]) => void;
}) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.members`);
  const offered = question.bySection
    ? names.vocabulary.sections.map(({ key, code, name }) => ({ key, code, name }))
    : (names.lists.get(question.choices ?? '') ?? []).map(({ qualified, name }) => ({ key: qualified, code: null, name }));
  const held = new Set(members);

  return (
    <FieldGroup legend={question.bySection ? t('sections') : t('choices', { question: question.name })}>
      <p className="t-caption text-[var(--text-muted)]">
        {t(question.bySection ? 'sectionsChosen' : 'chosen', { count: held.size, total: offered.length })}
      </p>
      {error === undefined ? null : (
        <p id={`${id}-missing`} className="t-caption text-[var(--state-error)]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-x-[var(--space-5)] gap-y-[var(--space-1)]">
        {offered.map(({ key, code, name }, index) => {
          const boxId = index === 0 ? id : `${id}-${key}`;
          return (
            <label
              key={key}
              htmlFor={boxId}
              className="flex cursor-pointer items-start gap-[var(--space-3)] rounded-[var(--radius-1)] px-[var(--space-3)] py-[6px] [font:400_14px/20px_var(--font-text)] has-checked:bg-[var(--surface-default)]"
            >
              <span className="flex h-[20px] items-center">
                <CheckboxMark
                  id={boxId}
                  checked={held.has(key)}
                  aria-invalid={error === undefined ? undefined : true}
                  aria-describedby={error === undefined ? undefined : `${id}-missing`}
                  onChange={(event) =>
                    onChange(event.currentTarget.checked ? [...members, key] : members.filter((each) => each !== key))
                  }
                />
              </span>
              {code === null ? null : <span className="[font:600_14px/20px_var(--font-mono)]">{code}</span>}
              <span className="min-w-0">{name}</span>
            </label>
          );
        })}
      </div>
    </FieldGroup>
  );
}
