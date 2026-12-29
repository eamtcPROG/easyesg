import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';

/**
 * Leaves the field being typed in as a press in a row's foot is released, and settles what was typed there before the
 * act reads the row (task 313).
 *
 * **It goes with `keepFocus` on the press itself.** A field commits as it is left, and a row begun and not finished then
 * says what it lacks, above the foot: left on the way down, that moved the button from under the pointer and the click
 * landed on nothing. `flushSync` because the act on the next line asks whether the row holds an answer.
 */
export const leaveField = (event: MouseEvent<HTMLButtonElement>): void => {
  const button = event.currentTarget;
  flushSync(() => button.focus());
};
