import type { RuleQuestion } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';
import { CONSOLE_LOCALE } from '~/i18n';

/**
 * The questions a picker offers for what has been typed (task 295) — the standard has more than a list can be read down,
 * so they are found by a word of their name or by their module's code. A name that begins with the words comes first: a
 * reader who types *Numărul de angajați* means the question called that, not each one that mentions it.
 */
export const QUESTIONS_OFFERED = 40;

export function questionMatches(input: {
  readonly questions: readonly RuleQuestion[];
  readonly typed: string;
  readonly without?: readonly string[];
}): readonly RuleQuestion[] {
  const folded = (text: string) => searchFolded({ text, locale: CONSOLE_LOCALE });
  const words = folded(input.typed);
  const left = new Set(input.without);
  const found = input.questions.flatMap((question) => {
    if (left.has(question.key)) return [];
    const name = folded(question.name);
    if (name.startsWith(words)) return [{ question, first: true }];
    return name.includes(words) || folded(question.module ?? '') === words ? [{ question, first: false }] : [];
  });
  return [...found.filter((each) => each.first), ...found.filter((each) => !each.first)]
    .slice(0, QUESTIONS_OFFERED)
    .map((each) => each.question);
}
