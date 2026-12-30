/**
 * The countries a site may be said to be in (task 316; `architecture.md` §12.5.6's task-316 row): S-13's country field
 * and B1's *Country of the site* offer these and no other, by ISO 3166 code.
 *
 * **Not the countries an organization may be founded in.** Those are the ones with legal forms and an activity
 * classifier registered (`organization-legal-form`), Moldova alone today; a Moldovan company with a warehouse in Iași is
 * a Moldovan company. The country it is founded in is always one its sites may be in, which a spec holds.
 *
 * **In the release rather than in the configuration store**, because a country here needs what only a release carries: its
 * name in each language, and its addresses in the platform's own search (`infra/compose/geo`).
 *
 * **Here for the package's stated reason** (§9.8): the api serves the list to the report and the web draws the company's
 * record from it, and a country one offered and the other did not would be a site the report cannot name.
 */
export const SITE_COUNTRY_CODES = ['MD', 'RO'] as const;
