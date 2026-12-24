/**
 * The reporting entity and its sites — FR-17, FR-18, FR-20 (task 29.3). Not TypeORM entities
 * (AD-14 constraint 1), and instants are `Date`: epoch-ms is the wire's representation, converted
 * at the DTO boundary (OQ-50).
 */

/**
 * FR-20's two states — the `reporting_entity_status_known` CHECK's vocabulary.
 *
 * **Archiving removes an entity from active selection and keeps everything it produced.** So it is
 * a status change and never a delete, which is task 25.1's rule for memberships reaching its second
 * table: the row *is* the history, and UC-55 exists because prior filings must stay retrievable
 * after an entity is sold, merged or dissolved.
 *
 * There is no `restore`. No use case describes one and no screen offers it, so adding the state
 * transition would be inventing a flow — `archived` is terminal until something asks otherwise.
 */
export const ENTITY_STATUS = {
  ACTIVE: 'active',
  ARCHIVED: 'archived',
} as const;

export type EntityStatus = (typeof ENTITY_STATUS)[keyof typeof ENTITY_STATUS];

/**
 * FR-19's reporting boundary — the `reporting_entity_consolidation_basis_known` CHECK's vocabulary.
 *
 * **It bounds every quantitative figure in the report**, which is why it is a first-class fact about
 * the entity rather than a B1 field: the calculator aggregates over it (task 38), and B1 discloses
 * it. Null until an Administrator states it — VSME asks the question explicitly, and a default would
 * answer it on the company's behalf.
 */
export const CONSOLIDATION_BASIS = {
  /** The undertaking reports on itself alone. */
  INDIVIDUAL: 'individual',
  /** The undertaking reports on itself and the subsidiaries listed inside the boundary. */
  CONSOLIDATED: 'consolidated',
} as const;

export type ConsolidationBasis =
  (typeof CONSOLIDATION_BASIS)[keyof typeof CONSOLIDATION_BASIS];

/** Is this unvalidated value one of the two? Beside the set, not retyped at each reader (CLAUDE.md). */
export const isConsolidationBasis = (value: unknown): value is ConsolidationBasis =>
  typeof value === 'string' && (Object.values(CONSOLIDATION_BASIS) as string[]).includes(value);

/**
 * One subsidiary inside the reporting boundary (UC-54).
 *
 * **A named third party, not a pointer to another reporting entity** (28 Aug 2026): a Moldovan
 * SME's subsidiaries are generally not themselves on the platform, and what UC-54 asks the
 * Administrator for is the *list B1 publishes*. Identified to the same standard the organization
 * itself is — an IDNO, optionally an LEI — because a subsidiary named in a filing is identified the
 * way the undertaking naming it is.
 */
export interface ConsolidationMember {
  readonly id: string;
  readonly name: string;
  readonly idno: string | null;
  readonly lei: string | null;
  readonly countryCode: string | null;
}

export type NewConsolidationMember = Omit<ConsolidationMember, 'id'> & { readonly id?: string };

/**
 * One site an entity operates from — B1 discloses these and B5's applicability is evaluated from
 * their geolocations (BR-APP-3).
 *
 * **Coordinates are strings, not numbers, and that is AD-14 constraint 4.** The column is `numeric`
 * because NFR-58 forbids float, and a `numeric` crosses the driver boundary as a string; parsing it
 * into a JavaScript double here would reintroduce exactly the representation the column exists to
 * avoid. They stay strings until something needs to compute with them, and that something is task
 * 36.6's biodiversity determination.
 */
export interface Site {
  readonly id: string;
  readonly name: string;
  readonly addressLine1: string | null;
  readonly locality: string | null;
  readonly postalCode: string | null;
  readonly countryCode: string | null;
  /** Decimal degrees, `numeric(9,6)`. Null exactly when `longitude` is — the pairing is a CHECK. */
  readonly latitude: string | null;
  readonly longitude: string | null;
}

export interface ReportingEntity {
  readonly id: string;
  readonly name: string;
  /** A configuration key from the vocabulary registered for the organization's country. */
  readonly legalForm: string | null;
  /**
   * FR-16's **primary** identifier (OQ-18) — Moldova's thirteen-digit state identification number, the entity's own
   * since task 175: VSME's *Entity Identifier* is the reporting undertaking's, one per report, and a group's companies
   * each hold their own. Null until recorded; what makes it required is that a report cannot be filed without it
   * (task 40), not a constraint on this record.
   */
  readonly idno: string | null;
  /**
   * FR-16's optional additional identifier — the Legal Entity Identifier (ISO 17442). Held by very few Moldovan SMEs,
   * which is why OQ-18 declined to make it primary; where one is held, the XBRL export writes it (task 175).
   */
  readonly lei: string | null;
  /**
   * The entity's registered address, from the state register (FR-17 as amended; task 177 moved it here from the
   * organization, which is the account). **Flat, not nested, for the audit trail's reason**: `core.field_change` records
   * one row per column that moved, so a correction names `registered_locality`, not a whole address document.
   */
  readonly registeredAddressLine1: string | null;
  readonly registeredAddressLine2: string | null;
  readonly registeredLocality: string | null;
  readonly registeredPostalCode: string | null;
  /**
   * The person a reader of **this entity's report** contacts about its content, printed on its cover (FR-15's
   * report-cover contact, the entity's since task 177). A second contact beside the organization's `contactEmail`,
   * which is how the platform reaches the account — and a group's companies may each name their own.
   */
  readonly reportContactName: string | null;
  readonly reportContactEmail: string | null;
  /**
   * FR-17's "NACE code(s)" — plural, and an entity genuinely has several: a bakery that also runs a
   * café carries both. **Each with the classifier revision it was chosen from**, `2:10.71` (task 297,
   * `nace-code.model.ts`): admitted against the revision in force for the country when it was chosen, and named, carried
   * over and pre-filled into B1 by both halves afterwards.
   */
  readonly naceCodes: readonly string[];
  readonly status: EntityStatus;
  /** Non-null exactly when `status` is `archived` — the `..._archived_at_matches_status` CHECK. */
  readonly archivedAt: Date | null;
  /** Null until stated. What makes it required is that a report cannot be filed without it (task 40). */
  readonly consolidationBasis: ConsolidationBasis | null;
  /**
   * **Recorded whatever the basis says.** Switching to `individual` does not remove them: nothing in
   * UC-54 asks for a destructive switch, and B1 reads the basis first and this list only when it
   * says `consolidated` — so an inert list costs nothing where a deleted one cannot be got back.
   */
  readonly consolidationMembers: readonly ConsolidationMember[];
  readonly sites: readonly Site[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * What UC-52 establishes. Sites are optional at creation — an entity may be located later — and so is the reporting
 * boundary (UC-54), which S-13's create form offers beside them: null and empty when not stated, and held to FR-19's
 * rule when it is (task 176 — the create path used to drop both).
 */
export interface NewReportingEntity {
  readonly name: string;
  readonly legalForm: string | null;
  readonly idno: string | null;
  readonly lei: string | null;
  readonly registeredAddressLine1: string | null;
  readonly registeredAddressLine2: string | null;
  readonly registeredLocality: string | null;
  readonly registeredPostalCode: string | null;
  readonly reportContactName: string | null;
  readonly reportContactEmail: string | null;
  readonly naceCodes: readonly string[];
  readonly sites: readonly NewSite[];
  readonly consolidationBasis: ConsolidationBasis | null;
  readonly consolidationMembers: readonly NewConsolidationMember[];
}

export type NewSite = Omit<Site, 'id'> & { readonly id?: string };

/**
 * UC-53's edit, as a patch: a field absent is unchanged, an explicit `null` clears it.
 *
 * **`sites` is a whole-collection sync and says so by its type.** Absent leaves the sites alone;
 * present replaces the set — each member carrying an `id` is updated, each without one is inserted,
 * and a stored site the array omits is removed. That matches S-13's Record archetype, which saves
 * the whole record explicitly, and it keeps row identity for the sites that persist so FR-54's
 * trail records a *changed field* rather than a delete followed by an insert.
 */
export type ReportingEntityPatch = Partial<{
  readonly name: string;
  readonly legalForm: string | null;
  readonly idno: string | null;
  readonly lei: string | null;
  readonly registeredAddressLine1: string | null;
  readonly registeredAddressLine2: string | null;
  readonly registeredLocality: string | null;
  readonly registeredPostalCode: string | null;
  readonly reportContactName: string | null;
  readonly reportContactEmail: string | null;
  readonly naceCodes: readonly string[];
  readonly sites: readonly NewSite[];
  readonly consolidationBasis: ConsolidationBasis | null;
  /** A whole-collection save, exactly as `sites` is, and for the same audit-trail reason. */
  readonly consolidationMembers: readonly NewConsolidationMember[];
}>;

/**
 * An entity as the screens read it: its record, and how many of its activity codes are of a classifier revision no
 * longer in force (task 297) — what S-13's list marks a company by. Zero for an archived entity, whose master data
 * nobody may change (FR-20), and zero where no revision is in force to measure against.
 */
export type ReportingEntityAsRead = ReportingEntity & { readonly activitiesToReview: number };

/** An activity as a screen shows and stores it: the key it is stored by, the code a reader knows, and its name. */
export interface NamedActivity {
  /** What gets stored — the code with its classifier revision, `2.1:10.71`. */
  readonly key: string;
  readonly code: string;
  readonly label: string;
}

/**
 * One entry of the activity classifier (FR-17, task 30.4.1) — the key that gets stored and the
 * words the reader chose it by.
 *
 * In `models/` rather than beside the use case that produces it, for the reason the constants moved
 * too: the DTO renders it and the use case answers it, so it belongs to the module rather than to
 * either layer.
 */
export interface NaceCodeMatch extends NamedActivity {
  /**
   * `null` for a code of the revision in force. For an earlier one, what it became there (task 297): one entry where
   * the change is clear, several where the activity was split, none where the correspondence does not say.
   */
  readonly successors: readonly NamedActivity[] | null;
}

