import type { NaceCodeMatch } from '../models/reporting-entity.model';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { JSON_BYTES_PER_TEXT_UNIT } from '@api/app/constants/request-body.constants';
import { Trim } from '@api/app/decorators/trim.decorator';
import {
  CONSOLIDATION_BASIS,
  ENTITY_STATUS,
  type ConsolidationBasis,
  type ConsolidationMember,
  type NamedActivity,
  type ReportingEntityAsRead,
  type Site,
} from '../models/reporting-entity.model';

/** Decimal degrees as a decimal string — never a float, for the column's own reason (NFR-58). */
const DECIMAL_DEGREES = /^-?\d{1,3}(\.\d{1,6})?$/u;

/**
 * An activity code with its classifier revision, or without one: a section letter, or a division, group or class —
 * `2.1:10.71`, `10.71`. Which codes exist is the classifier's to say; this keeps a request to their shape.
 */
const NACE_SHAPE = /^(\d(\.\d)?:)?([A-V]|\d{2}(\.\d{1,2})?)$/u;

/**
 * Each text member's bound, in UTF-16 code units, as `@Length` measures them — named so that the request-body limit
 * below is computed from the same numbers the validators hold (task 261).
 */
const NAME_MAX_LENGTH = 200;
const ADDRESS_LINE_MAX_LENGTH = 200;
const LOCALITY_MAX_LENGTH = 120;
const POSTAL_CODE_MAX_LENGTH = 20;
const LEGAL_FORM_MAX_LENGTH = 40;
const IDNO_MAX_LENGTH = 13;
const LEI_MAX_LENGTH = 20;
const CONTACT_NAME_MAX_LENGTH = 200;
const CONTACT_EMAIL_MAX_LENGTH = 320;

/** The most activity codes, sites and subsidiaries one create or save carries. */
const MAX_NACE_CODES = 50;
const MAX_SITES = 200;
const MAX_CONSOLIDATION_MEMBERS = 500;

/** A site's members the DTO bounds by length: its name, its address's first line, its locality and its postal code. */
const SITE_TEXT_UNITS = NAME_MAX_LENGTH + ADDRESS_LINE_MAX_LENGTH + LOCALITY_MAX_LENGTH + POSTAL_CODE_MAX_LENGTH;

/** A subsidiary's: its name and its two identifiers, which are judged for their shape only after they are read. */
const MEMBER_TEXT_UNITS = NAME_MAX_LENGTH + IDNO_MAX_LENGTH + LEI_MAX_LENGTH;

/** The entity's own: its name, legal form, identifiers, registered address and report contact. */
const ENTITY_TEXT_UNITS =
  NAME_MAX_LENGTH +
  LEGAL_FORM_MAX_LENGTH +
  IDNO_MAX_LENGTH +
  LEI_MAX_LENGTH +
  2 * ADDRESS_LINE_MAX_LENGTH +
  LOCALITY_MAX_LENGTH +
  POSTAL_CODE_MAX_LENGTH +
  CONTACT_NAME_MAX_LENGTH +
  CONTACT_EMAIL_MAX_LENGTH;

/**
 * Every member of one site or one subsidiary but its texts, as a client writes them: the id, the country, a site's two
 * coordinates — each a pattern confining it to ASCII — and the members' names and punctuation. Under 180 bytes for a
 * site, allowed 256.
 */
const COLLECTION_MEMBER_ENVELOPE_BYTES = 256;

/** The body's own braces, the members' names, the fifty activity codes and the consolidation basis — under a kibibyte, allowed two. */
const ENTITY_ENVELOPE_BYTES = 2_048;

/**
 * **The largest body a legitimate create or save of a reporting entity takes, and the request-body limit on its two
 * routes** (task 261; §12.5.6's task-261 row): `MAX_SITES` sites and `MAX_CONSOLIDATION_MEMBERS` subsidiaries, every
 * text at its bound encoded at the widest a person's text encodes, and the entity's own texts alike — 858,747 bytes,
 * about 839 KiB. So a save within its bounds is read and judged, never refused whole as too large; and a body past it
 * is answered 413 rather than read.
 */
export const ENTITY_WRITE_BODY_LIMIT =
  MAX_SITES * (SITE_TEXT_UNITS * JSON_BYTES_PER_TEXT_UNIT + COLLECTION_MEMBER_ENVELOPE_BYTES) +
  MAX_CONSOLIDATION_MEMBERS * (MEMBER_TEXT_UNITS * JSON_BYTES_PER_TEXT_UNIT + COLLECTION_MEMBER_ENVELOPE_BYTES) +
  ENTITY_TEXT_UNITS * JSON_BYTES_PER_TEXT_UNIT +
  ENTITY_ENVELOPE_BYTES;

export class SiteRequestDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Omit to add a site; supply an existing id to edit that one. A site the array omits is ' +
      'removed, which is what makes this collection a save rather than an append.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ maxLength: NAME_MAX_LENGTH })
  @Trim()
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: ADDRESS_LINE_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, ADDRESS_LINE_MAX_LENGTH)
  addressLine1?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: LOCALITY_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, LOCALITY_MAX_LENGTH)
  locality?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: POSTAL_CODE_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, POSTAL_CODE_MAX_LENGTH)
  postalCode?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'MD' })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(/^[A-Za-z]{2}$/u)
  countryCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '47.024512',
    description:
      'Decimal degrees as a string, not a number. B5’s biodiversity applicability is evaluated ' +
      'from these coordinates (BR-APP-3), so a value that drifts in the last places is a ' +
      'determination that changes — which is why neither the column nor the wire uses a float.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(DECIMAL_DEGREES)
  latitude?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '28.832363' })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(DECIMAL_DEGREES)
  longitude?: string | null;
}

export class ConsolidationMemberRequestDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Omit to add; supply an id to edit that member.' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ maxLength: NAME_MAX_LENGTH, description: 'The subsidiary’s legal name, as B1 publishes it.' })
  @Trim()
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '1003600158022',
    description:
      'The subsidiary’s IDNO, judged as the entity’s is (task 215): its shape and its check digit are verified on ' +
      'entry, each refused with its own problem type under a message naming the subsidiary. Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, IDNO_MAX_LENGTH)
  idno?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '7LTWFZYICNSX8D621K86',
    description:
      'The subsidiary’s Legal Entity Identifier (ISO 17442), upper case, judged as the entity’s is (task 215): its ' +
      'shape and its ISO 7064 MOD 97-10 check digits are verified, each refused with its own problem type under a ' +
      'message naming the subsidiary. Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, LEI_MAX_LENGTH)
  lei?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'MD' })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(/^[A-Za-z]{2}$/u)
  countryCode?: string | null;
}

/** Shared by create and edit — UC-52 and UC-53 take the same fields. */
class ReportingEntityFieldsDto {
  @ApiPropertyOptional({ type: String, nullable: true, description: 'A key from the country’s legal-form vocabulary.' })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, LEGAL_FORM_MAX_LENGTH)
  legalForm?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '1003600158022',
    description:
      'FR-16’s primary identifier — Moldova’s thirteen-digit state identification number, the ' +
      'entity’s own (task 175). Both its shape and its check digit — the first twelve digits ' +
      'weighted 7, 3, 1 repeating, the sum modulo 10 — are verified on entry, and the two refuse ' +
      'with different problem types. Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, IDNO_MAX_LENGTH)
  idno?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '7LTWFZYICNSX8D621K86',
    description:
      'FR-16’s optional additional identifier — the Legal Entity Identifier (ISO 17442), upper ' +
      'case. Both its shape and its ISO 7064 MOD 97-10 check digits are verified, and the two ' +
      'refuse with different problem types because they have different resolutions. Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, LEI_MAX_LENGTH)
  lei?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: ADDRESS_LINE_MAX_LENGTH,
    description:
      'The first line of the entity’s registered address, from the state register (FR-17 as amended; the ' +
      'organization’s until task 177). Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, ADDRESS_LINE_MAX_LENGTH)
  registeredAddressLine1?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: ADDRESS_LINE_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, ADDRESS_LINE_MAX_LENGTH)
  registeredAddressLine2?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: LOCALITY_MAX_LENGTH, description: 'City, town or village.' })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, LOCALITY_MAX_LENGTH)
  registeredLocality?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: POSTAL_CODE_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, POSTAL_CODE_MAX_LENGTH)
  registeredPostalCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: CONTACT_NAME_MAX_LENGTH,
    description:
      'The person a reader of this entity’s report contacts about its content, printed on its cover — ' +
      'FR-15’s report-cover contact, the entity’s since task 177. Distinct from the organization’s ' +
      'contactEmail, which is how the platform reaches the account. Null clears it.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, CONTACT_NAME_MAX_LENGTH)
  reportContactName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'email', maxLength: CONTACT_EMAIL_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsEmail()
  @Length(1, CONTACT_EMAIL_MAX_LENGTH)
  reportContactEmail?: string | null;

  @ApiPropertyOptional({
    type: [String],
    example: ['2.1:10.71', '2.1:49.33'],
    description:
      'Activity codes, each with the revision of the classifier it is from — the `key` GET ' +
      '/entities/nace-codes answers. A code sent without a revision is read as the one in force. Each is ' +
      'admitted against the revision in force for the organization’s country, or because the entity already ' +
      'holds it: a code of an earlier revision stays until it is replaced. Repeats are kept once. An empty ' +
      'array means the entity is not classified yet, which FR-17 permits.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_NACE_CODES)
  @Matches(NACE_SHAPE, { each: true })
  naceCodes?: string[];

  @ApiPropertyOptional({
    type: [SiteRequestDto],
    description:
      'The entity’s sites, as a whole collection. Omit to leave them alone; send an array to save ' +
      'them — members with an id are edited, members without are added, and stored sites the ' +
      'array omits are removed.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_SITES)
  @ValidateNested({ each: true })
  @Type(() => SiteRequestDto)
  sites?: SiteRequestDto[];

  @ApiPropertyOptional({
    enum: Object.values(CONSOLIDATION_BASIS),
    nullable: true,
    description:
      'FR-19’s reporting boundary, which bounds every quantitative figure in the report and which ' +
      'B1 discloses. Null until stated — VSME asks the question explicitly, so there is no default ' +
      'answering it on the undertaking’s behalf. Setting `consolidated` requires at least one ' +
      'subsidiary inside the boundary.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsIn(Object.values(CONSOLIDATION_BASIS))
  consolidationBasis?: ConsolidationBasis | null;

  @ApiPropertyOptional({
    type: [ConsolidationMemberRequestDto],
    description:
      'The subsidiaries inside the boundary, as a whole collection — the same save semantics as ' +
      '`sites`. Recorded whatever the basis says: switching to `individual` leaves the list ' +
      'standing, and B1 reads it only when the basis is `consolidated`.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_CONSOLIDATION_MEMBERS)
  @ValidateNested({ each: true })
  @Type(() => ConsolidationMemberRequestDto)
  consolidationMembers?: ConsolidationMemberRequestDto[];
}

export class CreateReportingEntityRequestDto extends ReportingEntityFieldsDto {
  @ApiProperty({ maxLength: NAME_MAX_LENGTH, description: 'The entity’s name, as it is reported on.' })
  @Trim()
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  name!: string;
}

export class UpdateReportingEntityRequestDto extends ReportingEntityFieldsDto {
  @ApiPropertyOptional({ maxLength: NAME_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  name?: string;
}

export class ConsolidationMemberResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) idno: string | null;
  @ApiProperty({ type: String, nullable: true }) lei: string | null;
  @ApiProperty({ type: String, nullable: true }) countryCode: string | null;

  constructor(member: ConsolidationMember) {
    this.id = member.id;
    this.name = member.name;
    this.idno = member.idno;
    this.lei = member.lei;
    this.countryCode = member.countryCode;
  }
}

export class SiteResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) addressLine1: string | null;
  @ApiProperty({ type: String, nullable: true }) locality: string | null;
  @ApiProperty({ type: String, nullable: true }) postalCode: string | null;
  @ApiProperty({ type: String, nullable: true }) countryCode: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Decimal degrees as a string (NFR-58).' })
  latitude: string | null;
  @ApiProperty({ type: String, nullable: true }) longitude: string | null;

  constructor(site: Site) {
    this.id = site.id;
    this.name = site.name;
    this.addressLine1 = site.addressLine1;
    this.locality = site.locality;
    this.postalCode = site.postalCode;
    this.countryCode = site.countryCode;
    this.latitude = site.latitude;
    this.longitude = site.longitude;
  }
}

export class ReportingEntityResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) legalForm: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    example: '1003600158022',
    description: 'FR-16’s primary identifier, or null until recorded.',
  })
  idno: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    example: '7LTWFZYICNSX8D621K86',
    description:
      'The Legal Entity Identifier, or null. Optional by OQ-18: few Moldovan SMEs hold one; where ' +
      'one is held, the export writes it as the report’s entity identifier.',
  })
  lei: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The registered address’s first line, or null.' })
  registeredAddressLine1: string | null;
  @ApiProperty({ type: String, nullable: true }) registeredAddressLine2: string | null;
  @ApiProperty({ type: String, nullable: true }) registeredLocality: string | null;
  @ApiProperty({ type: String, nullable: true }) registeredPostalCode: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The contact printed on this entity’s report cover (task 177), or null.',
  })
  reportContactName: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'email' }) reportContactEmail: string | null;
  @ApiProperty({
    type: [String],
    example: ['2.1:10.71'],
    description:
      'Its activity codes, each with the revision of the classifier it was chosen from. GET ' +
      '/entities/nace-codes?codes= names them.',
  })
  naceCodes: string[];

  @ApiProperty({
    type: Number,
    example: 0,
    description:
      'How many of its activity codes are of a classifier revision no longer in force, for an administrator ' +
      'to check. Zero for an archived entity, whose master data is read-only.',
  })
  activitiesToReview: number;

  @ApiProperty({
    enum: Object.values(ENTITY_STATUS),
    description:
      'Archived entities leave active selection and keep their reports and exports (FR-20). They ' +
      'remain readable here; their master data is read-only.',
  })
  status: string;

  @ApiProperty({ type: Number, nullable: true, description: 'Unix epoch milliseconds, or null while active.' })
  archivedAt: number | null;

  @ApiProperty({
    enum: Object.values(CONSOLIDATION_BASIS),
    nullable: true,
    description: 'Null until stated. B1 discloses it and task 38’s calculator aggregates over it.',
  })
  consolidationBasis: string | null;

  @ApiProperty({
    type: [ConsolidationMemberResponseDto],
    description: 'The boundary’s subsidiaries. Meaningful when the basis is `consolidated`; kept regardless.',
  })
  consolidationMembers: ConsolidationMemberResponseDto[];

  @ApiProperty({ type: [SiteResponseDto] }) sites: SiteResponseDto[];
  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds.' }) createdAt: number;
  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds.' }) updatedAt: number;

  constructor(entity: ReportingEntityAsRead) {
    this.id = entity.id;
    this.name = entity.name;
    this.legalForm = entity.legalForm;
    this.idno = entity.idno;
    this.lei = entity.lei;
    this.registeredAddressLine1 = entity.registeredAddressLine1;
    this.registeredAddressLine2 = entity.registeredAddressLine2;
    this.registeredLocality = entity.registeredLocality;
    this.registeredPostalCode = entity.registeredPostalCode;
    this.reportContactName = entity.reportContactName;
    this.reportContactEmail = entity.reportContactEmail;
    this.naceCodes = [...entity.naceCodes];
    this.activitiesToReview = entity.activitiesToReview;
    this.status = entity.status;
    this.archivedAt = entity.archivedAt?.getTime() ?? null;
    this.consolidationBasis = entity.consolidationBasis;
    this.consolidationMembers = entity.consolidationMembers.map(
      (member) => new ConsolidationMemberResponseDto(member),
    );
    this.sites = entity.sites.map((site) => new SiteResponseDto(site));
    this.createdAt = entity.createdAt.getTime();
    this.updatedAt = entity.updatedAt.getTime();
  }
}

/** An activity as a screen shows and stores it (FR-17, task 297). */
export class NamedActivityDto {
  @ApiProperty({
    example: '2.1:10.71',
    description: 'What an entity stores: the code with the revision of the classifier it is from.',
  })
  key: string;

  @ApiProperty({
    example: '10.71',
    description:
      'CAEM, 1:1 with NACE of the same revision to four characters. Sections are one character, divisions ' +
      'two, groups four and classes five including the dot.',
  })
  code: string;

  @ApiProperty({
    example: 'Fabricarea pâinii; fabricarea prăjiturilor',
    description:
      'The activity’s name in its own revision, in the request’s negotiated language, falling back to a ' +
      'language the classifier does carry rather than hiding the entry.',
  })
  label: string;

  constructor(activity: NamedActivity) {
    this.key = activity.key;
    this.code = activity.code;
    this.label = activity.label;
  }
}

/**
 * One activity code the picker offers (FR-17, task 30.4.1), or one a record holds.
 *
 * **Both members, and the code is not decoration.** The label is what the reader recognises and the
 * code is what B1 exports, so the picker shows the pair and stores the key — a screen that showed
 * only the label would leave nobody able to check the code that reaches the report, and one that
 * showed only the code would ask an SME owner to know a classifier they have never opened.
 */
export class NaceCodeResponseDto extends NamedActivityDto {
  @ApiProperty({
    type: [NamedActivityDto],
    nullable: true,
    description:
      'Null for a code of the revision in force. For an earlier one, what it became there: one entry where the ' +
      'change is clear, several where the activity was split, none where the correspondence does not say.',
  })
  successors: NamedActivityDto[] | null;

  constructor(match: NaceCodeMatch) {
    super(match);
    this.successors = match.successors?.map((successor) => new NamedActivityDto(successor)) ?? null;
  }
}
