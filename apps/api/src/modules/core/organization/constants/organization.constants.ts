/**
 * The configuration-store `kind`s this module reads (AD-4, §7.2).
 *
 * Both are spelled with underscores because the seed loader turns filename dashes into them —
 * `config/seed/organization-legal-form.md.json` publishes under `organization_legal_form`. The same
 * note sits on `IDENTITY_PROVIDER_CONFIG_KIND`, and getting it wrong is silent: the entry is simply
 * never found, and the vocabulary reads as unregistered.
 */

/** FR-15's legal forms. **Scope is the ISO 3166-1 alpha-2 country code, lower case** (§7.2). */
export const ORGANIZATION_LEGAL_FORM_CONFIG_KIND = 'organization_legal_form';

/** FR-14's organization types — NFR-9's axis. Scope is `global`; the type set is not per country. */
export const ORGANIZATION_RELATIONSHIP_TYPE_CONFIG_KIND = 'organization_relationship_type';

/** The one scope the relationship-type vocabulary is published under. */
export const ORGANIZATION_RELATIONSHIP_TYPE_CONFIG_SCOPE = 'global';

/**
 * FR-17's activity classification. **Scope is the country code and the revision** — `md.2`, `md.2.1` — since the
 * classifier is national and revised (task 297): both revisions stay readable for as long as a record holds a code of
 * either, exactly as two registered taxonomy versions do. Moldova's is CAEM, which the National Bureau of Statistics
 * harmonises 1:1 with NACE of the same revision up to four characters — so a code recorded here is a NACE code.
 */
export const NACE_CODE_CONFIG_KIND = 'nace_code';

/**
 * Which revision of a country's classifier new codes are taken from, and from when. Scope is the country code.
 * **Apart from the classifiers**, for `reporting_taxonomy`'s reason: the day a revision is published and the day it
 * comes into force are different facts, and B1 names Rev. 2.1 members before Moldova's own registers move to it.
 */
export const NACE_ADOPTION_CONFIG_KIND = 'nace_adoption';

/** What each code of one revision became in the next. Scope is the country and the pair, `md.2_2.1`. */
export const NACE_CORRESPONDENCE_CONFIG_KIND = 'nace_correspondence';

/**
 * The zone whose calendar an adoption's dates are of (NFR-34). A national classifier comes into force at the start of a
 * day in its own country, and the configuration store's *today* is UTC's, two hours later.
 */
export const NACE_ADOPTION_TIMEZONE = 'Europe/Chisinau';
