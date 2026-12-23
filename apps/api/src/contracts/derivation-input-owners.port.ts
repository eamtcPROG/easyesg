/**
 * Which disclosure each value a figure is worked out from belongs to (task 295; `architecture.md` §12.5.6's task-295
 * row (3)) — so A-05 lists a rule on one under the module its box is drawn in.
 *
 * **In `contracts/` because the derivations are `core/disclosure`'s and their reader is `platform/configuration`**,
 * `rule-descriptions.port.ts`'s reason: the console needs where a value is asked, not how a figure is computed.
 */
export interface DerivationInputOwners {
  /** The disclosure's element key by the input's own, for every input a derivation in force names. */
  owners(query: { readonly standard: string }): ReadonlyMap<string, string>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const DERIVATION_INPUT_OWNERS = Symbol('DERIVATION_INPUT_OWNERS');
