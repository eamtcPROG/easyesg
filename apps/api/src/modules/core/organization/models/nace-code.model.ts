/**
 * An activity code as the platform keeps it (FR-17; task 297; `architecture.md` §12.5.6's task-297 row): the code and
 * **the revision of the classifier it was chosen from**, written `2:10.71` or `2.1:49.33`.
 *
 * **The revision travels with the code because a code alone does not say which activity it names.** CAEM Rev. 2 and
 * Rev. 2.1 share most of their codes, and a shared code is not always the same activity, so an entity classified before
 * 1 January 2027 and one classified after it may hold the same digits and mean different things. Everything that names a
 * code, offers what it became or pre-fills B1 from it reads both halves.
 *
 * **In `models/` of the module that owns the classifier**, because the entity's write, the disclosure's pre-fill, the
 * change history and the persistence adapters all read one spelling of it.
 */
export interface NaceCodeRef {
  /** The classifier's revision — `2`, `2.1`. */
  readonly revision: string;
  /** The code as the classifier prints it — `A`, `01`, `01.1`, `01.11`. */
  readonly code: string;
}

const SEPARATOR = ':';

/** The code as it is stored and as it travels: its revision, then itself. */
export const naceCodeKey = (ref: NaceCodeRef): string => `${ref.revision}${SEPARATOR}${ref.code}`;

/**
 * The revision of a code **recorded** without one: every activity recorded before task 297 is CAEM Rev. 2's, the only
 * revision there was. The live records were rewritten with it; a period's snapshot and the change trail are never
 * rewritten, so their readers still meet bare codes.
 */
export const RECORDED_WITHOUT_REVISION = '2';

/**
 * A code read from its text, `unqualified` saying which revision one written without any is of: a record's is
 * `RECORDED_WITHOUT_REVISION`, a request's the revision in force. **The caller says it**, because the same bare text
 * means different things in the two places, and a default here would answer one of them wrongly.
 */
export const naceCodeOf = (input: { readonly text: string; readonly unqualified: string }): NaceCodeRef => {
  const at = input.text.indexOf(SEPARATOR);
  return at === -1
    ? { revision: input.unqualified, code: input.text }
    : { revision: input.text.slice(0, at), code: input.text.slice(at + 1) };
};
