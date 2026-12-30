/** Long enough for the second press of a double one, short enough that a single one feels answered. */
const TOGETHER_MS = 250;

export interface SinglePress<At> {
  readonly press: (at: At) => void;
  /** Forgets a press still waiting, where what it was made on is gone. */
  readonly cancel: () => void;
}

/**
 * Presses that stand alone (task 315; `architecture.md` §12.5.6's task-315 row (4)). A browser announces a double press
 * as two presses first, so a map that moved its pin on each would put two changes in the report's history while the
 * reader was only looking closer. **A press on another's heels answers nothing, and neither does the one before it.**
 */
export function singlePress<At>(onPress: (at: At) => void): SinglePress<At> {
  let waiting: ReturnType<typeof setTimeout> | null = null;
  let settling: ReturnType<typeof setTimeout> | null = null;
  const forget = () => {
    if (waiting !== null) clearTimeout(waiting);
    waiting = null;
  };
  return {
    press: (at) => {
      const follows = settling !== null;
      if (settling !== null) clearTimeout(settling);
      settling = setTimeout(() => (settling = null), TOGETHER_MS);
      forget();
      if (follows) return;
      waiting = setTimeout(() => {
        waiting = null;
        onPress(at);
      }, TOGETHER_MS);
    },
    cancel: () => {
      forget();
      if (settling !== null) clearTimeout(settling);
      settling = null;
    },
  };
}
