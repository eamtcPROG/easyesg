/**
 * S-32's *Grant temporary access* opening S-34 with its support-access switch on (task 238; `design_spec.md` S-32's and
 * S-34's support access) — `?access=1` on S-34's address. In `lib/` because S-32's link writes it and S-34's route reads
 * it. **It only starts the switch on**: the switch is an Organization Administrator's alone, and the api refuses
 * anyone else, so the address grants nothing by itself.
 */
export const CONTACT_ACCESS_PARAM = 'access';

const CONTACT_ACCESS_ON = '1';

/** Whether S-34 opens with the switch on — the one value S-32's link writes, and nothing else. */
export const contactStartsGranting = (requested: string | string[] | undefined): boolean =>
  requested === CONTACT_ACCESS_ON;

/** The query S-32's *Grant temporary access* carries. */
export const CONTACT_ACCESS_QUERY: Readonly<Record<typeof CONTACT_ACCESS_PARAM, string>> = {
  [CONTACT_ACCESS_PARAM]: CONTACT_ACCESS_ON,
};
