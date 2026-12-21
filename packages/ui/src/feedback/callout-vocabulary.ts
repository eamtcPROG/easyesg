/**
 * What a message is — the five the Callout, the Banner and the Expiring callout share (`design_spec.md` §11.5).
 *
 * **Five meanings in four colours since task 286** (project owner, 21 Dec 2026). The former *attention* and *warning*
 * are one: two ambers side by side told a reader nothing two sentences did not. *Tool* is new, for a message that
 * offers something to use, and shares its green with *success*; rust is left to a check's warning on a figure, which
 * the Key figure draws.
 *
 * In a directive-free module, this package's rule for a vocabulary. It was declared in `callout.tsx` until task 286,
 * which carries no directive either — and would have reached a Server Component as `undefined` the day it gained one.
 */
export const CALLOUT_INTENT = {
  /** Something to know. Azure. */
  INFO: 'info',
  /** Something to use — the calculator, offered above a figure it can work out. Green. */
  TOOL: 'tool',
  /** Something done. Green. */
  SUCCESS: 'success',
  /** Something that will matter if nothing is done about it, or a boundary the reader has met. Amber. */
  WARNING: 'warning',
  /** Something that failed. Crimson. */
  ERROR: 'error',
} as const;

export type CalloutIntent = (typeof CALLOUT_INTENT)[keyof typeof CALLOUT_INTENT];
