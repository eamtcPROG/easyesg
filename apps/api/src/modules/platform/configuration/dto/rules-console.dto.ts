import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsInt, IsISO8601, IsObject, IsOptional, Matches, Min, ValidateNested } from 'class-validator';
import {
  RULE_FAMILY,
  type RuleDraft,
  type RuleFamily,
  type RuleFamilySet,
  type RuleRevision,
  type RuleVersion,
} from '../models/rules-console.model';

/** A-05 on the wire (tasks 67.8, 295) — each payload is the artefact as the store holds it, for the tables to change. */
const DAY = /^\d{4}-\d{2}-\d{2}$/u;

const EXAMPLE_DAY = '2027-01-01';

const STARTS = 'The first day it applies to, a calendar day; null where it applies from the start or carries no dates.';
const ENDS = 'The day it stops applying — the first it does not reach; null for no end.';

export class RuleRevisionResponseDto {
  @ApiProperty() readonly revision: number;
  @ApiProperty({ type: String, nullable: true, example: EXAMPLE_DAY, description: STARTS }) readonly validFrom: string | null;
  @ApiProperty({ type: String, nullable: true, example: EXAMPLE_DAY, description: ENDS }) readonly validTo: string | null;
  @ApiProperty({ type: 'integer', description: 'When it was published — epoch milliseconds.' }) readonly publishedAt: number;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The revision a revert puts back; null where this one opened its window.',
  })
  readonly revertsTo: number | null;
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'The artefact in force.' })
  readonly payload: Record<string, unknown>;

  constructor(revision: RuleRevision) {
    this.revision = revision.revision;
    this.validFrom = revision.validFrom;
    this.validTo = revision.validTo;
    this.publishedAt = revision.publishedAt.getTime();
    this.revertsTo = revision.revertsTo;
    this.payload = revision.payload;
  }
}

export class RuleDraftResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The version the draft is.' }) readonly id: string;
  @ApiProperty({ type: String, nullable: true, example: EXAMPLE_DAY, description: STARTS }) readonly validFrom: string | null;
  @ApiProperty({ type: String, nullable: true, example: '2028-01-01', description: ENDS }) readonly validTo: string | null;
  @ApiProperty({
    type: 'integer',
    description: 'When it was last saved — epoch milliseconds, and what the next change to it is made against.',
  })
  readonly draftedAt: number;
  @ApiProperty({ type: String, nullable: true, description: 'The operator who saved it last, by address.' })
  readonly draftedBy: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'The artefact as saved, complete or not.' })
  readonly payload: Record<string, unknown>;

  constructor(draft: RuleDraft) {
    this.id = draft.id;
    this.validFrom = draft.validFrom;
    this.validTo = draft.validTo;
    this.draftedAt = draft.draftedAt.getTime();
    this.draftedBy = draft.draftedBy;
    this.payload = draft.payload;
  }
}

export class RuleFamilySetResponseDto {
  @ApiProperty({ enum: Object.values(RULE_FAMILY) }) readonly family: RuleFamily;
  @ApiProperty({ example: 'md', description: 'A factor set’s country; the standard for the other two families.' })
  readonly scope: string;
  @ApiProperty({ type: 'integer', description: 'The number the next publication takes, the draft’s included.' })
  readonly nextRevision: number;
  @ApiProperty({ type: [RuleRevisionResponseDto], description: 'The revisions in force, earliest window first.' })
  readonly revisions: RuleRevisionResponseDto[];
  @ApiProperty({ type: RuleDraftResponseDto, nullable: true, description: 'The set’s one draft; null where there is none.' })
  readonly draft: RuleDraftResponseDto | null;

  constructor(set: RuleFamilySet) {
    this.family = set.family;
    this.scope = set.scope;
    this.nextRevision = set.nextRevision;
    this.revisions = set.revisions.map((revision) => new RuleRevisionResponseDto(revision));
    this.draft = set.draft === null ? null : new RuleDraftResponseDto(set.draft);
  }
}

export class RulesConsoleResponseDto {
  @ApiProperty({ type: [RuleFamilySetResponseDto] }) readonly sets: RuleFamilySetResponseDto[];

  constructor(sets: readonly RuleFamilySet[]) {
    this.sets = sets.map((set) => new RuleFamilySetResponseDto(set));
  }
}

/** What the operator read of the set — a change is refused where either has moved since. */
export class RuleSetReadingDto {
  @ApiProperty({ type: [Number], description: 'The revisions in force, as read.' })
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  revisions!: number[];

  @ApiProperty({
    type: 'integer',
    nullable: true,
    required: false,
    description: 'When the draft was last saved, as read — epoch milliseconds; null where there was none.',
  })
  @IsOptional()
  @IsInt()
  draftedAt?: number | null;
}

/** A revision as the operator has it on screen — saved as the draft, or published. */
export class RuleRevisionRequestDto {
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'The artefact, whole.' })
  @IsObject()
  payload!: Record<string, unknown>;

  @ApiProperty({ type: String, nullable: true, required: false, example: EXAMPLE_DAY, description: STARTS })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  validFrom?: string | null;

  @ApiProperty({ type: String, nullable: true, required: false, example: '2028-01-01', description: ENDS })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  validTo?: string | null;

  @ApiProperty({ type: RuleSetReadingDto })
  @IsObject()
  @ValidateNested()
  @Type(() => RuleSetReadingDto)
  read!: RuleSetReadingDto;
}

export class DiscardRuleDraftQueryDto {
  @ApiProperty({ type: 'integer', description: 'When the draft was last saved, as read — epoch milliseconds.' })
  @Type(() => Number)
  @IsInt()
  draftedAt!: number;
}

export class RevertRulesRequestDto {
  @ApiProperty({ type: 'integer', minimum: 1, description: 'The revision in force that is gone back from.' })
  @IsInt()
  @Min(1)
  revision!: number;
}

export class DiscardedRuleDraftResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The version the draft was.' }) readonly id: string;

  constructor(id: string) {
    this.id = id;
  }
}

export class RuleVersionResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The version put in force.' }) readonly id: string;
  @ApiProperty() readonly revision: number;

  constructor(version: RuleVersion) {
    this.id = version.id;
    this.revision = version.revision;
  }
}
