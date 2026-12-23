import type { OrganizationFoundingStore } from '../interfaces/organization-founding-store.interface';
import type { OrganizationStore } from '../interfaces/organization-store.interface';
import type { NaceCode, NaceRevision, OrganizationVocabulary } from '../interfaces/organization-vocabulary.interface';
import { naceCodeKey, type NaceCodeRef } from '../models/nace-code.model';
import type { WaitingRequestBinding } from '../interfaces/waiting-request-binding.interface';
import type {
  NewOrganization,
  Organization,
  OrganizationProfilePatch,
} from '../models/organization.model';

/**
 * In-memory doubles for the organization use-case specs — no database, no container (CLAUDE.md's
 * check that the dependencies point inward).
 *
 * **`FakeOrganizationStore` models one organization, because RLS does.** The real store takes no
 * organization id anywhere: its policy is `id = app.current_org`, so the bound row is the only one
 * reachable. A fake holding several and selecting between them would model a filter production code
 * does not have, and a spec passing against it would prove something untrue. Cross-tenant behaviour
 * is asserted where it is actually enforced, in `tenant-isolation.e2e-spec.ts`.
 *
 * **It writes rather than recording calls**, so a spec can assert the thing that matters about a
 * patch — that an absent field survives and an explicit `null` clears — instead of asserting which
 * arguments a mock was handed.
 */

export const anOrganization = (overrides: Partial<Organization> = {}): Organization => ({
  id: '00000000-0000-0000-0000-0000000000a1',
  name: 'Fabrica de Cașcaval',
  type: 'direct_sme',
  countryCode: 'MD',
  contactEmail: null,
  contactPhone: null,
  lastChange: null,
  createdAt: new Date('2026-08-01T00:00:00.000Z'),
  updatedAt: new Date('2026-08-01T00:00:00.000Z'),
  ...overrides,
});

export class FakeOrganizationStore implements OrganizationStore {
  constructor(private row: Organization | null = anOrganization()) {}

  get current(): Organization | null {
    return this.row;
  }

  findBoundOrganization(): Promise<Organization | null> {
    return Promise.resolve(this.row);
  }

  updateProfile(patch: OrganizationProfilePatch, at: Date): Promise<Organization | null> {
    if (!this.row) return Promise.resolve(null);
    // A key absent from the patch is untouched and a key holding `null` overwrites — exactly the
    // distinction the real `UPDATE` builds its assignment list from.
    //
    // **Written as a filtered merge rather than a spread**, and the difference is not stylistic: a
    // DTO class field declared `foo?: T` is an own property set to `undefined` under
    // `useDefineForClassFields`, so `{ ...row, ...patch }` *erases* a stored value the patch never
    // meant to name. `OrganizationStoreRepository.updateProfile` skips `undefined` explicitly, so a
    // spread here would have modelled behaviour the real store does not have. Aligned with task
    // 31.1, which hit that defect in code nothing modelled.
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    ) as Partial<Organization>;
    this.row = { ...this.row, ...defined, updatedAt: at };
    return Promise.resolve(this.row);
  }
}

export class FakeOrganizationFoundingStore implements OrganizationFoundingStore {
  readonly founded: {
    organization: NewOrganization;
    founderAccountId: string;
    sessionId: string;
    bindsWaitingRequests: { readonly nameKey: string } | null;
  }[] = [];

  createWithFoundingAdministrator(input: {
    organization: NewOrganization;
    foundsFirstEntity: boolean;
    bindsWaitingRequests: { readonly nameKey: string } | null;
    founderAccountId: string;
    sessionId: string;
  }): Promise<Organization> {
    this.founded.push(input);
    return Promise.resolve(
      anOrganization({
        id: `00000000-0000-0000-0000-00000000${String(this.founded.length).padStart(4, '0')}`,
        name: input.organization.name,
        type: input.organization.type,
        countryCode: input.organization.countryCode,
        contactEmail: input.organization.contactEmail,
        contactPhone: input.organization.contactPhone,
      }),
    );
  }
}

/**
 * The two configuration vocabularies, as plain maps.
 *
 * **Constructed with a map rather than a list**, because the port's contract is that a country
 * absent from configuration and a country registering an empty list are different answers — and a
 * fake taking `string[]` could not express the first without inventing a sentinel.
 */
export class FakeOrganizationVocabulary implements OrganizationVocabulary {
  constructor(
    private readonly legalForms: Record<string, readonly string[]> = { md: ['srl', 'sa', 'ii'] },
    private readonly types: readonly string[] = ['direct_sme'],
    /** Country and revision → a handful of real CAEM codes, enough to tell membership from its absence. */
    private readonly naceCodes: Record<string, readonly string[]> = {
      'md.2': ['A', '01', '01.1', '01.11', '10.11', '62.01'],
      'md.2.1': ['A', '01', '01.1', '01.11', '10.11', '62.10', '62.20', 'V'],
    },
    /** Country → form → EFRAG member; a form absent here maps to nothing, as the port says. */
    private readonly members: Record<string, Readonly<Record<string, string>>> = {
      md: { srl: 'PrivateLimitedLiabilityUndertakingMember', sa: 'OtherUndertakingsLegalFormMember' },
    },
    /** Country → the revision in force there, which a spec moves to stand on either side of an adoption (task 297). */
    private readonly naceRevisions: Record<string, string> = { md: '2' },
    /** A code's key → what it became in the revision after its own. A code absent here has no recorded successor. */
    private readonly naceSuccessors: Record<string, readonly string[]> = {
      '2:01.11': ['01.11'],
      '2:10.11': ['10.11', '01.11'],
      '2:62.01': ['62.10'],
    },
  ) {}

  legalFormsFor(countryCode: string): readonly string[] | null {
    return this.legalForms[countryCode.toLowerCase()] ?? null;
  }

  legalFormMemberFor(input: { readonly countryCode: string; readonly legalForm: string }): string | null {
    return this.members[input.countryCode.toLowerCase()]?.[input.legalForm] ?? null;
  }

  registeredLegalForms(): readonly { countryCode: string; legalForms: readonly string[] }[] {
    return Object.keys(this.legalForms)
      .sort()
      .map((countryCode) => ({ countryCode, legalForms: this.legalForms[countryCode] }));
  }

  naceRevisionFor(countryCode: string): string | null {
    return this.naceRevisions[countryCode.toLowerCase()] ?? null;
  }

  naceSuccessorsOf(input: {
    readonly countryCode: string;
    readonly code: NaceCodeRef;
    readonly revision: string;
  }): readonly string[] {
    if (input.code.revision === input.revision) return [input.code.code];
    return this.naceSuccessors[naceCodeKey(input.code)] ?? [];
  }

  naceCodesFor(input: NaceRevision): ReadonlySet<string> | null {
    const codes = this.naceCodes[`${input.countryCode.toLowerCase()}.${input.revision}`];
    return codes ? new Set(codes) : null;
  }

  /**
   * Labels are synthesised from the code, which is deliberate: a spec asserting *which* label came
   * back would be asserting the fixture, and the rule worth pinning is the locale FALLBACK — so the
   * fake carries `ro` always and `en` only for codes that ask for it, letting a spec exercise the
   * missing-locale path without a 996-entry payload.
   */
  naceClassifierFor(input: NaceRevision): readonly NaceCode[] | null {
    const codes = this.naceCodes[`${input.countryCode.toLowerCase()}.${input.revision}`];
    if (!codes) return null;
    return codes.map((code) => ({
      code,
      labels: { ro: `${code} activitate ${input.revision}`, en: `${code} activity ${input.revision}` },
    }));
  }

  relationshipTypes(): readonly string[] {
    return this.types;
  }
}

/** Records each name key a binding was asked for (task 245.1); which rows bind is the policy's, asserted end to end. */
export class FakeWaitingRequestBinding implements WaitingRequestBinding {
  readonly asked: string[] = [];

  bindTo(input: { readonly nameKey: string }): Promise<number> {
    this.asked.push(input.nameKey);
    return Promise.resolve(0);
  }
}
