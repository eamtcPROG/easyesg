import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsIn, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import type { EpochMillis } from '@api/contracts/types/time';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import { dueOn, fulfilledLate } from '../domain/data-subject-request';
import {
  DATA_SUBJECT_REQUEST_KIND,
  PERSONAL_DATA_CATEGORY,
  type DataSubjectRequestKind,
  type DataSubjectRequestRecord,
  type PersonalDataCategory,
} from '../models/data-subject-request.model';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/** A ticket's reference, as `identity.support_request` mints one and `audit.data_subject_request` keeps it. */
const TICKET_REFERENCE = /^SR-\d{6,20}$/u;

const KINDS = Object.values(DATA_SUBJECT_REQUEST_KIND);
const CATEGORIES = Object.values(PERSONAL_DATA_CATEGORY);

/** The record a correction replaced, as the correcting one names it. */
export class CorrectedDataSubjectRequestDto {
  @ApiProperty({ format: 'uuid' })
  readonly id: string;

  @ApiProperty({ example: 'SR-000196', description: 'The ticket that record names.' })
  readonly reference: string;

  @ApiProperty({ type: 'integer', description: 'Unix epoch milliseconds when that record was written.' })
  readonly recordedAt: EpochMillis;

  constructor(corrected: NonNullable<DataSubjectRequestRecord['corrects']>) {
    this.id = corrected.id;
    this.reference = corrected.reference;
    this.recordedAt = corrected.recordedAt.getTime();
  }
}

/**
 * The record of a data-subject request on the wire (task 196; FR-207; `architecture.md` §12.5.6's task-196 row). It names
 * no person, and says nothing of who recorded it: the system audit log does, for its 24 months (row (5)).
 */
export class DataSubjectRequestDto {
  @ApiProperty({ format: 'uuid', description: 'The record’s id, which a correction names.' })
  readonly id: string;

  @ApiProperty({ example: 'SR-000196', description: 'The ticket the request came in.' })
  readonly reference: string;

  @ApiProperty({ enum: KINDS, description: 'What was asked for.' })
  readonly kind: DataSubjectRequestKind;

  @ApiProperty({ type: LegalDateDto, description: 'The day the ticket was sent, copied from it.' })
  readonly receivedOn: LegalDateDto;

  @ApiProperty({ type: LegalDateDto, description: 'The last day to carry it out in time: the thirtieth after it arrived.' })
  readonly dueOn: LegalDateDto;

  @ApiProperty({ type: LegalDateDto, description: 'The day it was carried out.' })
  readonly fulfilledOn: LegalDateDto;

  @ApiProperty({ description: 'Whether it was carried out after `dueOn`.' })
  readonly late: boolean;

  @ApiProperty({
    enum: CATEGORIES,
    isArray: true,
    description: 'The categories disclosed, rectified, erased or exported, as the kind says.',
  })
  readonly categories: readonly PersonalDataCategory[];

  @ApiProperty({ enum: CATEGORIES, isArray: true, description: 'The categories an erasure kept; empty for any other kind.' })
  readonly retained: readonly PersonalDataCategory[];

  @ApiProperty({ type: 'integer', description: 'Unix epoch milliseconds when the record was written.' })
  readonly recordedAt: EpochMillis;

  @ApiProperty({
    type: CorrectedDataSubjectRequestDto,
    nullable: true,
    description: 'The record this one corrects; null for none, and for one no longer kept.',
  })
  readonly corrects: CorrectedDataSubjectRequestDto | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Unix epoch milliseconds when a later record corrected this one; null while it stands.',
  })
  readonly replacedAt: EpochMillis | null;

  constructor(record: DataSubjectRequestRecord) {
    this.id = record.id;
    this.reference = record.reference;
    this.kind = record.kind;
    this.receivedOn = { ...record.receivedOn };
    this.dueOn = { ...dueOn(record) };
    this.fulfilledOn = { ...record.fulfilledOn };
    this.late = fulfilledLate(record);
    this.categories = record.categories;
    this.retained = record.retained;
    this.recordedAt = record.recordedAt.getTime();
    this.corrects = record.corrects === null ? null : new CorrectedDataSubjectRequestDto(record.corrects);
    this.replacedAt = record.replacedAt?.getTime() ?? null;
  }
}

/**
 * A request recorded once carried out, or a record corrected. **The day it arrived is not asked** — the server reads it
 * from the ticket (row (4)) — and there is no free text to type a person's data into (row (3)).
 */
export class RecordDataSubjectRequestDto {
  @ApiProperty({ example: 'SR-000196', description: 'The ticket the request came in. Letters in either case.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(TICKET_REFERENCE)
  reference!: string;

  @ApiProperty({ enum: KINDS, description: 'What was asked for.' })
  @IsIn(KINDS)
  kind!: DataSubjectRequestKind;

  @ApiProperty({
    example: '2026-12-14',
    description:
      'The day it was carried out, in Chișinău (ISO 8601 calendar date): not after today there, nor before the ticket was sent.',
  })
  @IsString()
  @Matches(CALENDAR_DATE)
  fulfilledOn!: string;

  @ApiProperty({
    enum: CATEGORIES,
    isArray: true,
    uniqueItems: true,
    description: 'The categories disclosed, rectified, erased or exported — at least one, except on an erasure.',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(CATEGORIES, { each: true })
  categories!: PersonalDataCategory[];

  @ApiProperty({
    enum: CATEGORIES,
    isArray: true,
    uniqueItems: true,
    description: 'The categories an erasure kept — at least one, since its own ticket is always kept — and empty for any other kind.',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(CATEGORIES, { each: true })
  retained!: PersonalDataCategory[];

  @ApiProperty({
    format: 'uuid',
    type: String,
    nullable: true,
    description: 'The record this one corrects; null to record a request for the first time.',
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  corrects!: string | null;
}
