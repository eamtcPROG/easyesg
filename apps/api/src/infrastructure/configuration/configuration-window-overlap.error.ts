/**
 * A publication whose window meets a published one it neither is nor may end (task 295; FR-71 behaviour 10): two
 * versions cannot be in force for one day. An infrastructure error; the screen that publishes names the revision to its
 * operator, who starts after it or corrects it.
 */
export class ConfigurationWindowOverlapError extends Error {
  constructor(readonly slot: { readonly kind: string; readonly scope: string; readonly revision: number; readonly window: string }) {
    super(`Configuration ${slot.kind}/${slot.scope} ${slot.window} overlaps revision ${slot.revision}, which is in force`);
    this.name = 'ConfigurationWindowOverlapError';
  }
}
