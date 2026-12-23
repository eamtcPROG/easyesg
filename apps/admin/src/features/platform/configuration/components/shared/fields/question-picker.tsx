import type { RuleQuestion } from '@easyesg/contracts';
import { Combobox } from '@easyesg/ui';
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { questionMatches } from '../../../tools/editing/question-matches';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FIELDS_MESSAGES } from './fields-messages';

/**
 * One question of the standard, chosen by its name (task 295; OQ-43) — never typed as a key, which is why no publication
 * can name a question that does not exist. The box shows the question chosen, and while something is being typed, that;
 * left without a choice it goes back to what was chosen.
 *
 * In `shared/` because a threshold and a verification rule both name questions, and the list of several adds by it.
 */
export function QuestionPicker({
  id,
  label,
  labelHidden = false,
  help,
  error,
  names,
  among,
  without,
  value,
  onChoose,
}: {
  readonly id?: string;
  readonly label: string;
  readonly labelHidden?: boolean;
  readonly help?: ReactNode;
  readonly error?: ReactNode;
  readonly names: VocabularyNames;
  /** Which questions will do: a threshold on a number asks for a number's. Every one, left out. */
  readonly among?: (question: RuleQuestion) => boolean;
  /** Chosen already, so not offered again. */
  readonly without?: readonly string[];
  /** The key chosen, or the empty text. A picker that adds to a list holds none. */
  readonly value: string;
  readonly onChoose: (key: string) => void;
}) {
  const t = useTranslations(FIELDS_MESSAGES);
  const [typed, setTyped] = useState<string | null>(null);
  const { questions } = names.vocabulary;
  const offered = questionMatches({
    questions: among === undefined ? questions : questions.filter(among),
    typed: typed ?? '',
    without,
  });
  const chosen = value === '' ? '' : (names.questions.get(value)?.name ?? t('unnamed'));

  return (
    <Combobox
      id={id}
      label={label}
      labelHidden={labelHidden}
      help={help}
      error={error}
      value={value}
      query={typed ?? chosen}
      placeholder={t('question')}
      options={offered.map((question) => ({
        value: question.key,
        label: question.name,
        description:
          question.module === null ? undefined : `${question.module} · ${names.modules.get(question.module) ?? ''}`,
      }))}
      promptLabel={t('questionPrompt')}
      emptyLabel={t('questionNone')}
      loadingLabel={t('questionPrompt')}
      onQueryChange={setTyped}
      onValueChange={(key) => {
        onChoose(key);
        setTyped(null);
      }}
      onBlur={() => setTyped(null)}
    />
  );
}
