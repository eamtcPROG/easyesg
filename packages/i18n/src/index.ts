/**
 * `@easyesg/i18n` — locale registry, message loading and fallback reporting.
 *
 * Scope note (architecture.md §10.7, amended 18 Aug 2026): this package does **not** own
 * formatting. Each app declares its own named `formats` — `apps/web/src/i18n/formats.ts` and
 * `apps/admin/src/i18n/formats.ts` — reached by name through `useFormatter` / `getFormatter`.
 * A shared formatting layer beside next-intl's own is exactly the drift that amendment exists
 * to prevent, so the two files are kept identical by review rather than by an abstraction.
 * NFR-26's "no hardcoded format pattern" is enforced in both, by a CI lint rule.
 *
 * **One figure rule is here, and it is arithmetic rather than a format** (task 43): `roundHalfUp`, FR-29's rounding,
 * which `apps/web`'s screens and the api's document both apply before their own formatter lays a figure out. **And one
 * clock rule since task 233**: a wall-clock time in a zone as an instant and back (`wall-clock.ts`), which the api's
 * expected reply and A-24's maintenance window both count by. **And one reading since task 295**: a decimal as a person
 * types it (`decimal-input.ts`), by the marks of the application's own formatter, which stays the application's.
 */
export { LOCALES, SOURCE_LOCALE, isLocale, toLocale } from './locales.js';
export type { Locale } from './locales.js';
export { offeredLocales, readLocaleRegistration } from './locale-offer.js';
export type { LocaleRegistrationEntry } from './locale-offer.js';
export { LABEL_STANDING, isLabelStanding } from './disclosure-standing.js';
export type {
  LabelStanding,
  DisclosureLabel,
  LabelStandingManifest,
} from './disclosure-standing.js';
export type { MessageCatalogue, MessageLoader } from './messages.js';
export { leafKeys, compareToSource, blankKeys } from './parity.js';
export type { ParityResult } from './parity.js';
export type { FallbackReport, FallbackReporter } from './fallback-reporter.js';
export { noopFallbackReporter } from './fallback-reporter.js';
export {
  EXPANSION_FACTOR,
  EXPANSION_FLAG,
  expansionEnabled,
  expandString,
  expandCatalogue,
} from './expansion-harness.js';
export { findInternalIdentifiers } from './internal-identifiers.js';
export { findAmericanSpellings } from './english-spelling.js';
export { roundHalfUp } from './figures.js';
export { decimalForEditing, decimalForReading, parseDecimalInput } from './decimal-input.js';
export type { DecimalFormatter, DecimalReading } from './decimal-input.js';
export {
  LEGAL_DOCUMENT,
  ACCEPTED_LEGAL_DOCUMENTS,
  LEGAL_STANDING,
  LEGAL_VERSIONS_IN_FORCE,
  isLegalDocument,
  isAcceptedLegalDocument,
} from './legal-standing.js';
export type {
  LegalDocument,
  AcceptedLegalDocument,
  LegalStanding,
  LegalVersions,
} from './legal-standing.js';
export { COOKIE_POLICY_VERSION_IN_FORCE, COOKIE_CHOICE_KEPT_MONTHS } from './cookie-choice.js';
export type { IdentifierFinding } from './internal-identifiers.js';
export { searchFolded } from './search-folding.js';
export { organizationMonogram } from './organization-monogram.js';
export { instantOfWallClock, wallClockOf } from './wall-clock.js';
export type { WallClock } from './wall-clock.js';
