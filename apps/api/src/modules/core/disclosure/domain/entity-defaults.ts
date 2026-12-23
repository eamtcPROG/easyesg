import { ENUMERATION_TAXONOMY, type RegisteredTaxonomy } from '@api/contracts/taxonomy-registry.port';
import {
  CONSOLIDATION_BASIS,
  type ConsolidationBasis,
} from '@api/modules/core/entity/models/reporting-entity.model';
import type { NaceCodeRef } from '@api/modules/core/organization/models/nace-code.model';
import { B1_ELEMENT } from '../models/b1-element.model';
import { DISCLOSURE_STATE, type DisclosureValueContents } from '../models/disclosure-value.model';
import type { EntitySnapshot } from '../models/entity-snapshot.model';
import { REPORT_SCOPE, type ReportScope } from '../models/report.model';
import type { DisclosureDefault } from '../models/wizard-step.model';

/** The domains those choice fields draw from, qualified as the registry keys them (task 91.1). */
export const B1_DOMAIN = {
  BASIS_FOR_PREPARATION: `${ENUMERATION_TAXONOMY.VSME}:BasisForPreparationMember`,
  BASIS_FOR_REPORTING: `${ENUMERATION_TAXONOMY.VSME}:BasisForReportingMember`,
  LEGAL_FORM: `${ENUMERATION_TAXONOMY.VSME}:ListOfUndertakingsLegalFormsMember`,
  ACTIVITY_CODES: `${ENUMERATION_TAXONOMY.NACE}:NACE_AllEconomicActivitiesNAMember`,
} as const;

/**
 * D-A's scope flag is EFRAG's *basis for preparation*: Option A is the Basic Module alone, Option B
 * the Basic and Comprehensive Modules together. The report already carries it (task 31.3), so the
 * field opens answered — the one default whose source is the report rather than the snapshot
 * (architecture.md §12.5.6, task 91.2's row).
 */
export const SCOPE_MEMBER: Readonly<Record<ReportScope, string>> = {
  [REPORT_SCOPE.BASIC]: 'OptionABasicModuleOnlyMember',
  [REPORT_SCOPE.BASIC_AND_COMPREHENSIVE]: 'OptionBBasicModuleAndComprehensiveModuleMember',
};

/**
 * B1's basis for preparation as the report's scope states it — the member's qualified name, or `null` where the pinned
 * version declares no such member (task 78.3; §12.5.6's task-78 row (1)).
 *
 * **One function for every reader of that fact**: the field's default below, the write that refuses another option, and
 * the scope change that rewrites a stored one. Since task 78 the basis *follows* the scope rather than only defaulting
 * from it, so three copies of the lookup would be three places for the filing to start stating two bases.
 */
export const basisForPreparationOf = (input: {
  readonly registered: RegisteredTaxonomy;
  readonly scope: ReportScope;
}): string | null =>
  memberOf(input.registered, { domain: B1_DOMAIN.BASIS_FOR_PREPARATION, member: SCOPE_MEMBER[input.scope] });

/**
 * Whether an answer states exactly this basis — the member, answered, and nothing beside it (task 78.3). What the write
 * admits for the field, and what a scope change finds already true and leaves alone.
 */
export const statesBasis = (input: {
  readonly contents: Pick<DisclosureValueContents, 'state' | 'valueText'>;
  readonly basis: string;
}): boolean => input.contents.state === DISCLOSURE_STATE.OK && input.contents.valueText === input.basis;

/** FR-19's boundary, in EFRAG's words. */
export const BASIS_MEMBER: Readonly<Record<ConsolidationBasis, string>> = {
  [CONSOLIDATION_BASIS.INDIVIDUAL]: 'IndividualMember',
  [CONSOLIDATION_BASIS.CONSOLIDATED]: 'ConsolidatedMember',
};

export interface EntityDefaultsInput {
  readonly registered: RegisteredTaxonomy;
  /** Null for a period opened before task 31.1 took snapshots; nothing but the scope is defaulted then. */
  readonly snapshot: EntitySnapshot | null;
  readonly scope: ReportScope;
  /**
   * The member the entity's legal form discloses as, resolved by the caller from the country's
   * configuration (`OrganizationVocabulary.legalFormMemberFor`); `null` where the form maps to
   * nothing, in which case the field opens empty and the reporter chooses.
   */
  readonly legalFormMember: string | null;
  /**
   * What an activity code became in another revision of the classifier, in code order
   * (`OrganizationVocabulary.naceSuccessorsOf`) — asked only of a code recorded from a revision B1's members are not of.
   */
  readonly successorsOf: SuccessorsOf;
}

/** What a code of one revision became in another. */
type SuccessorsOf = (input: { readonly code: NaceCodeRef; readonly revision: string }) => readonly string[];

/**
 * Defaults by element key, then by ordinal.
 *
 * **A list per element rather than one value**, because sites and subsidiaries are repeating groups:
 * the snapshot's *n* sites are *n* rows of each site element, in the snapshot's order, and a row
 * whose site lacks that field holds `null` — the row exists, its default does not.
 */
export type EntityDefaults = ReadonlyMap<string, readonly (DisclosureDefault | null)[]>;

const NO_DEFAULT: DisclosureDefault = {
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
};

/** Every B1 default is text: a member's qualified name, or a site's own words. */
const text = (value: string | null): DisclosureDefault | null =>
  value === null ? null : { ...NO_DEFAULT, valueText: value };

/**
 * The member's qualified name **if the pinned version declares it**, else nothing.
 *
 * A member pinned in this file and absent from the report's own version would pre-fill an answer
 * that version cannot store — so the domain is consulted per report, and a mismatch is an empty
 * field rather than a wrong one. DR-4 at the default boundary.
 */
function memberOf(
  registered: RegisteredTaxonomy,
  input: { readonly domain: string; readonly member: string },
): string | null {
  const enumeration = registered.enumerations.find((candidate) => candidate.key === input.domain);
  if (enumeration === undefined) return null;
  return enumeration.members.some((member) => member.key === input.member)
    ? `${enumeration.taxonomy}:${input.member}`
    : null;
}

/**
 * The code an activity is disclosed under where the member list is of `revision`, or `null` where the platform cannot
 * say (task 297, the owner's decision): a code of that revision is itself; an earlier one is what it became where it
 * became one thing, and the same code where it was split and one part kept it. **A split whose parts all moved is the
 * reporter's to resolve** — choosing among them would disclose an activity nobody chose.
 */
function disclosedCode(input: {
  readonly code: NaceCodeRef;
  readonly revision: string;
  readonly successorsOf: SuccessorsOf;
}): string | null {
  const { code, revision } = input;
  if (code.revision === revision) return code.code;
  const became = input.successorsOf({ code, revision });
  if (became.length === 1) return became[0];
  return became.includes(code.code) ? code.code : null;
}

/**
 * The entity's activity codes as the members that carry them (architecture.md §12.5.6, task 91.1's
 * NACE row, and task 297's). **A code with no member is left out, not refused** — the owner's decision on task
 * 91.2: the reporter sees the members that map and adds the rest from the picker, which offers all
 * 1 047. The dropped codes are named in the result so the caller can log them, since a silent
 * drop leaves nobody able to say why a field opened short. Two codes that became one activity are one member.
 */
function activityCodes(input: {
  readonly registered: RegisteredTaxonomy;
  readonly codes: readonly NaceCodeRef[];
  readonly successorsOf: SuccessorsOf;
}): { readonly value: string | null; readonly unmapped: readonly NaceCodeRef[] } {
  const { registered, codes, successorsOf } = input;
  const enumeration = registered.enumerations.find((candidate) => candidate.key === B1_DOMAIN.ACTIVITY_CODES);
  if (enumeration === undefined || enumeration.revision === null) return { value: null, unmapped: codes };
  const { revision, taxonomy } = enumeration;
  const byCode = new Map(
    enumeration.members.flatMap((member) => (member.code === null ? [] : [[member.code, member.key] as const])),
  );
  const mapped = new Set<string>();
  const unmapped: NaceCodeRef[] = [];
  for (const code of codes) {
    const disclosed = disclosedCode({ code, revision, successorsOf });
    const key = disclosed === null ? undefined : byCode.get(disclosed);
    if (key === undefined) unmapped.push(code);
    else mapped.add(`${taxonomy}:${key}`);
  }
  // An `enumeration_set` stores its chosen members space-separated (task 91.1).
  return { value: mapped.size === 0 ? null : [...mapped].join(' '), unmapped };
}

/** `country:MD` — the qualified form the country domain's options take (task 91.1). */
const country = (code: string | null): string | null =>
  code === null ? null : `${ENUMERATION_TAXONOMY.COUNTRY}:${code.toUpperCase()}`;

/** A site's coordinates as one string, EFRAG's element being a string; nothing where either is unset. */
const gps = (site: { readonly latitude: string | null; readonly longitude: string | null }): string | null =>
  site.latitude === null || site.longitude === null ? null : `${site.latitude}, ${site.longitude}`;

/**
 * B1's defaults from what is already known (UC-19 step 1: *"confirms or completes"*).
 *
 * **Pure, so every mapping is a unit spec.** Nothing here reads a store or a clock; the use case
 * hands in the pinned taxonomy, the snapshot and the report's scope, and gets back what each field
 * would hold if the reporter accepted it. What the reporter does with that is task 36.2's — the
 * client commits a default on blur or step change exactly as it commits a typed value (UX-34), so
 * the store holds nothing until then and the entity is never written by this path (D-2).
 */
export function entityDefaults(input: EntityDefaultsInput): {
  readonly defaults: EntityDefaults;
  /** Activity codes the pinned version's NACE domain has no one member for — for the caller's log. */
  readonly unmappedActivityCodes: readonly NaceCodeRef[];
} {
  const { registered, snapshot, scope } = input;
  const defaults = new Map<string, readonly (DisclosureDefault | null)[]>();
  const scalar = (key: string, value: string | null): void => {
    if (value !== null) defaults.set(key, [text(value)]);
  };

  scalar(B1_ELEMENT.BASIS_FOR_PREPARATION, basisForPreparationOf({ registered, scope }));
  if (snapshot === null) return { defaults, unmappedActivityCodes: [] };

  scalar(
    B1_ELEMENT.LEGAL_FORM,
    input.legalFormMember === null
      ? null
      : memberOf(registered, { domain: B1_DOMAIN.LEGAL_FORM, member: input.legalFormMember }),
  );
  scalar(
    B1_ELEMENT.BASIS_FOR_REPORTING,
    snapshot.consolidationBasis === null
      ? null
      : memberOf(registered, {
          domain: B1_DOMAIN.BASIS_FOR_REPORTING,
          member: BASIS_MEMBER[snapshot.consolidationBasis],
        }),
  );
  const codes = activityCodes({ registered, codes: snapshot.naceCodes, successorsOf: input.successorsOf });
  scalar(B1_ELEMENT.ACTIVITY_CODES, codes.value);

  if (snapshot.sites.length > 0) {
    defaults.set(B1_ELEMENT.SITE_ADDRESS, snapshot.sites.map((site) => text(site.addressLine1)));
    defaults.set(B1_ELEMENT.SITE_POSTAL_CODE, snapshot.sites.map((site) => text(site.postalCode)));
    defaults.set(B1_ELEMENT.SITE_CITY, snapshot.sites.map((site) => text(site.locality)));
    defaults.set(B1_ELEMENT.SITE_COUNTRY, snapshot.sites.map((site) => text(country(site.countryCode))));
    defaults.set(B1_ELEMENT.SITE_GPS, snapshot.sites.map((site) => text(gps(site))));
  }

  // B1 reads the basis first and the list only when it says `consolidated` (the entity model's own
  // rule): an inert list under `individual` is master data, not a disclosure.
  if (snapshot.consolidationBasis === CONSOLIDATION_BASIS.CONSOLIDATED && snapshot.consolidationMembers.length > 0) {
    defaults.set(B1_ELEMENT.SUBSIDIARY_NAME, snapshot.consolidationMembers.map((member) => text(member.name)));
  }

  return { defaults, unmappedActivityCodes: codes.unmapped };
}
