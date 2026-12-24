import type { DisclosureLabel, Locale } from '@easyesg/i18n';
import { isChoiceKind, membersOf } from '@easyesg/vsme';
import {
  ENUMERATION_TAXONOMY,
  type EnumerationTaxonomy,
  type RegisteredTaxonomy,
  type TaxonomyElement,
  type TaxonomyEnumeration,
  type TaxonomyRegistry,
} from '@api/contracts/taxonomy-registry.port';
import type { OrganizationVocabulary } from '@api/modules/core/organization/interfaces/organization-vocabulary.interface';
import { PUBLISHED_CLASSIFICATION_LOCALE, VOCABULARY_COUNTRY } from '../constants/classification.constants';
import { bareMember } from '../models/bare-member';
import { offeredOptions } from '../domain/offered-members';
import { qualifiedDomainOf } from '../domain/qualified-domain';
import type { DisclosureOption } from '../models/wizard-step.model';

/**
 * The two operations of the vocabulary port the options read — a `Pick`, so this resolver depends on no operation it
 * never calls (CLAUDE.md, Interface Segregation), and a spec fakes two methods.
 */
export type OptionVocabulary = Pick<OrganizationVocabulary, 'registeredLegalForms' | 'naceClassifierFor'>;

/**
 * The answers a choice field offers, per domain (task 91.1).
 *
 * **Three sources, one shape.** A `vsme` domain's members are wording in the catalogues, in the
 * request's locale with the catalogue's standing. NACE's members come from the classification the
 * package ships — English is EFRAG's — and their Romanian and Russian names from the platform's own
 * CAEM classifier by pointed code, which is why the artefact carries `01.11` and not `NACE_A0111`. **The classifier is
 * read at the revision the members are of** (task 297): Rev. 2 gives 227 of the codes it shares with Rev. 2.1 to another
 * activity or another wording of it, and a member named from it told a reporter they had chosen what they had not.
 * The country domain is ISO 3166, which the package only references: the members are the countries
 * the platform registers a vocabulary for, named from the shared catalogue the browser reads too (task 260), in the
 * request's locale — `null` where it does not word one, so a reader shows the code rather than an English word for a
 * Russian reader.
 *
 * **An answer the field holds and does not offer is served beside the options, not among them** (task 260; §12.5.6's
 * task-260 row (1)): `heldFor` — a site's country the step pre-filled from the entity, which the write admits (task 258)
 * and the picker does not offer — so a reader names it while the control is still drawn from what is offered.
 *
 * **Each domain is resolved once per step**, not once per field: a step can name the same domain
 * from several elements (B1 has two `ListOfDisclosuresMember` fields), and NACE is 1 047 members.
 *
 * **Beside the use case rather than in `domain/`, because it reads two ports** — the registry's enumerations and the
 * organization's vocabularies — and keeps what it read for the one step read it lives for.
 */
export class OptionResolver {
  private readonly cache = new Map<string, readonly DisclosureOption[]>();
  /** The taxonomy of each domain resolved — which says a held member is a country. */
  private readonly taxonomies = new Map<string, EnumerationTaxonomy>();

  constructor(
    private readonly input: {
      readonly registered: Pick<RegisteredTaxonomy, 'standard' | 'version'>;
      readonly taxonomy: Pick<TaxonomyRegistry, 'enumeration'>;
      readonly memberLabels: Readonly<Record<string, DisclosureLabel>> | null;
      readonly vocabulary: OptionVocabulary;
      readonly locale: Locale;
      /** The members a narrowed element offers (task 79.7) — by element, since C6 and C7 share one domain. */
      readonly offered: ReadonlyMap<string, ReadonlySet<string>>;
      /** What a country is called in the request's locale, by ISO code — `null` where the catalogue does not word it. */
      readonly countryName: (code: string) => string | null;
      /**
       * Whether a domain admits a qualified member (task 258's `admittedMembers`) — asked only of a held member the
       * domain's options do not carry, which is a country outside the registered ones.
       */
      readonly admits: (input: { readonly domain: string; readonly member: string }) => boolean;
    },
  ) {}

  optionsFor(element: TaxonomyElement): readonly DisclosureOption[] | null {
    if (!isChoiceKind(element.kind)) return null;
    return offeredOptions({ options: this.domainOptions(element), offered: this.input.offered.get(element.key) });
  }

  /**
   * The members an answer names that the element does not offer, each as an option is (task 260) — or `null` where the
   * element is not a choice. A member the domain offers before C7's narrowing is its option; a country the domain admits
   * and the picker does not offer is named by the catalogue, else by its code; **a member the domain does not admit —
   * an answer stored before task 258 — is not held**, since nothing can name it.
   */
  heldFor(input: { readonly element: TaxonomyElement; readonly answer: string | null }): readonly DisclosureOption[] | null {
    const { element, answer } = input;
    const offered = this.optionsFor(element);
    if (offered === null) return null;
    if (answer === null) return [];
    const offeredValues = new Set(offered.map((option) => option.value));
    const domain = new Map(this.domainOptions(element).map((option) => [option.value, option]));
    const key = qualifiedDomainOf(element);
    return [...new Set(membersOf(answer))]
      .filter((member) => !offeredValues.has(member))
      .flatMap((member) => {
        const option = domain.get(member);
        if (option !== undefined) return [option];
        if (key === null || this.taxonomies.get(key) !== ENUMERATION_TAXONOMY.COUNTRY) return [];
        return this.input.admits({ domain: key, member }) ? [this.country(bareMember(member))] : [];
      });
  }

  /** The domain's options, resolved once per domain — the narrowing is per element, after the cache. */
  private domainOptions(element: TaxonomyElement): readonly DisclosureOption[] {
    const key = qualifiedDomainOf(element);
    if (key === null) return [];
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;

    const enumeration = this.input.taxonomy.enumeration({
      standard: this.input.registered.standard,
      version: this.input.registered.version,
      key,
    });
    const resolved = enumeration === null ? [] : this.resolve(enumeration);
    if (enumeration !== null) this.taxonomies.set(key, enumeration.taxonomy);
    this.cache.set(key, resolved);
    return resolved;
  }

  private resolve(enumeration: TaxonomyEnumeration): readonly DisclosureOption[] {
    const qualify = (member: string): string => `${enumeration.taxonomy}:${member}`;

    if (enumeration.taxonomy === ENUMERATION_TAXONOMY.COUNTRY) {
      // ISO 3166: the countries the platform registers, named by the shared catalogue (task 260).
      return this.input.vocabulary.registeredLegalForms().map(({ countryCode }) => this.country(countryCode.toUpperCase()));
    }

    if (enumeration.taxonomy === ENUMERATION_TAXONOMY.NACE) {
      // CAEM is NACE of the same revision with Moldova's typesetting; both are keyed by the pointed code, and the
      // platform's classifier carries the two locales EFRAG does not. A revision it does not register names nothing,
      // and the member's own published name is what is left — another revision's would be another activity's.
      const { revision } = enumeration;
      const classifier =
        revision === null ? null : this.input.vocabulary.naceClassifierFor({ countryCode: VOCABULARY_COUNTRY, revision });
      const named = new Map((classifier ?? []).map((code) => [code.code, code.labels]));
      return enumeration.members.map((member) => ({
        value: qualify(member.key),
        code: member.code,
        hazardous: member.hazardous,
        label:
          (member.code === null ? undefined : named.get(member.code)?.[this.input.locale]) ??
          member.labels[this.input.locale] ??
          // **Not marked as borrowed, and that is a decision** (spec review, 8 Sep 2026): this
          // fallback is per MEMBER, not per domain — a member the classifier does not name is the
          // exception — so a domain-level note would assert something false about
          // the classification as a whole. A per-member marker is a different mechanism and belongs
          // with whichever task first needs one; `architecture.md` §12.5.6 carries the reasoning.
          member.labels[PUBLISHED_CLASSIFICATION_LOCALE] ??
          null,
      }));
    }

    return enumeration.members.map((member) => ({
      value: qualify(member.key),
      code: member.code,
      hazardous: member.hazardous,
      label: this.input.memberLabels?.[member.key]?.text ?? null,
    }));
  }

  /** A country as an option — its ISO 3166 alpha-2 code is its member, qualified as an answer stores it. */
  private country(code: string): DisclosureOption {
    return {
      value: `${ENUMERATION_TAXONOMY.COUNTRY}:${code}`,
      label: this.input.countryName(code),
      code,
      // `null`, not `false`: a country is outside a classification that makes the distinction.
      hazardous: null,
    };
  }
}
