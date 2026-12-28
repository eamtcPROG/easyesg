'use client';

import { useState, useTransition } from 'react';
import { answerOrUnreachable } from './answer-or-unreachable';

/**
 * One Server Action behind one control that has nothing else to show (task 311): whether it is on its way, and whether
 * the last press came back with no answer.
 *
 * **For an action that answers nothing** — it redirects, or draws the page again — so the only thing left for its control
 * to say is that the press did not arrive. An action with refusals of its own has a form, and the form's own notice.
 */
export function usePressedAction(action: () => Promise<void>) {
  const [pending, startTransition] = useTransition();
  const [unanswered, setUnanswered] = useState(false);

  const press = () => {
    setUnanswered(false);
    startTransition(async () => {
      const answer = await answerOrUnreachable(action());
      setUnanswered(answer !== undefined);
    });
  };

  return { pending, unanswered, press } as const;
}
