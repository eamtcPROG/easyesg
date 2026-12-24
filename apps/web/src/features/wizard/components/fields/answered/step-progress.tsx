'use client';

import type { FieldValue } from '@easyesg/validation';
import { useCallback } from 'react';
import { answeredLine, questionsOf, type AnsweredLine } from '../../../tools/answered';
import { answersHeld } from '../../../tools/answers-held';
import type { AutosaveState } from '../../../tools/autosave-state';
import type { StepEntry } from '../../../tools/step-layout';
import { useAutosaveSelector } from '../../providers/autosave-context';
import { AnsweredCard } from './answered-card';

/**
 * The answered line over the answers as the wizard holds them now (task 290) — an answer counts as it leaves its field,
 * sent or not, as its verdict does (`tools/answers-held.ts`).
 *
 * **It follows the queue so the step does not have to**: the two counts are selected, so a commit that changes neither
 * re-renders nothing, and the list of questions beneath is never re-rendered for a number above it (task 244).
 */
export function StepProgress({
  entries,
  served,
  filtering,
  onFilter,
}: {
  /** The whole step as laid out, what the switch hides included. */
  readonly entries: readonly StepEntry[];
  readonly served: readonly FieldValue[];
  readonly filtering: boolean;
  readonly onFilter: (filtering: boolean) => void;
}) {
  const count = useCallback(
    (state: AutosaveState): AnsweredLine => {
      const held = answersHeld({ served, state });
      return answeredLine({ questions: questionsOf({ entries, held }), held });
    },
    [entries, served],
  );
  const { asked, answered } = useAutosaveSelector(count, sameLine);

  return <AnsweredCard asked={asked} answered={answered} filtering={filtering} onFilter={onFilter} />;
}

const sameLine = (previous: AnsweredLine, next: AnsweredLine): boolean =>
  previous.asked === next.asked && previous.answered === next.answered;
