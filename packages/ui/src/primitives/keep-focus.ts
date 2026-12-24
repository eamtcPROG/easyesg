import type { MouseEvent } from 'react';

/**
 * A press that leaves the focus where it is — for a control that stands beside or beneath a field judged as it is left.
 *
 * **Without it the first press is lost.** The press takes the focus from the field, the field draws its sentence, what
 * stands beneath moves down from under the pointer, and the click lands on nothing. S-05's *Remove* met it on a blank
 * name (29 Sep 2026) and A-05's *Publicați* on a number that cannot be read (task 295). A control reached by keyboard
 * still takes the focus, and the act itself says what is wrong, so nothing is hidden by not leaving the field first.
 */
export const keepFocus = (event: MouseEvent<HTMLElement>): void => event.preventDefault();
