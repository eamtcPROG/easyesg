import type { FieldAddress } from '@easyesg/validation';
import { reportStepRoute } from './routes';

/**
 * **A field's natural key as one string** (§7.3) — the same shape the api's `keyOf` uses, so a value addressed here is
 * the row the api upserts. `\u0000` cannot appear in an element or member key. The wizard's write queue keys a
 * disclosure by it (`writeKey`), and a field's anchor is made from it; here since task 235, so the help centre can
 * address a field without reaching into the wizard.
 */
export const disclosureKey = (field: {
  readonly elementKey: string;
  readonly dimensionKey?: string;
  readonly ordinal?: number;
}): string => `${field.elementKey}\u0000${field.dimensionKey ?? ''}\u0000${field.ordinal ?? 0}`;

/**
 * **A field's anchor: the id its visible label carries** (task 42.3; FR-42 item 2, UX-4) — the field's natural key, the
 * queue's own key (`disclosureKey`), made safe for an id. `StepField` gives the label this id and names its group by it, and a
 * finding's address ends in it, so the two are one function and cannot drift apart. Element and member keys are XBRL
 * names; anything an id may not carry becomes a hyphen.
 */
export const fieldAnchor = (key: string): string => `disclosure-${key.replace(/[^A-Za-z0-9_-]/gu, '-')}`;

/**
 * **A field's address — a finding's, and S-33's *Apply this to your report*'s** (task 235) — its step's, with the field's anchor** (`architecture.md` §12.5.6's task-42 row (g)). Opened,
 * shared or reached from S-08, it lands on the step, and the step moves focus into the field (`FieldFocus`) — an address,
 * not a scroll handler, so it survives a reload and goes back with the browser.
 */
export const fieldHref = (input: {
  readonly reportId: string;
  /** The step that presents the field. */
  readonly module: string;
  readonly field: FieldAddress;
}): string => `${reportStepRoute({ reportId: input.reportId, module: input.module })}#${fieldAnchor(disclosureKey(input.field))}`;
