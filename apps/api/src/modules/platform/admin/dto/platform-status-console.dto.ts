import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsObject, IsString, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import type { EpochMillis } from '@api/contracts/types/time';
import { PLATFORM_STATUS_MESSAGE_MAX_LENGTH } from '@api/modules/platform/support/constants/platform-status.constants';
import { PLATFORM_STATE, type PlatformState } from '@api/modules/platform/support/domain/platform-status';
import type { PlatformStatusPublication, StoredPlatformStatus } from '../models/platform-status.model';

/**
 * A-24's wire objects (task 233; §12.5.6's task-233 row (6)) — one vocabulary: the reading, the publication's body and
 * its answer.
 *
 * **Cost bounds, not policy**, A-21's split: a message twice the store's characters in UTF-16 code units, so any message
 * the store admits passes and the refusal that names it is the use case's, by the function the store's own rule reads.
 */
const MESSAGE_COST_MAX = PLATFORM_STATUS_MESSAGE_MAX_LENGTH * 2;
const STATE_COST_MAX = 32;

/**
 * A message may be left out, never sent as `null` (Stage 4's close review, `support-request.dto.ts`'s reason):
 * `@IsOptional()` skips every rule for `null` too, so `{ "ro": null }` reached the use case. This validates any value
 * but `undefined`, so `null` is refused as not a string.
 */
const presentOrNull = (_: object, value: unknown): boolean => value !== undefined;

/** The operator's message per language — each optional; Romanian whenever any, which the use case judges. */
export class PlatformStatusMessagesDto {
  @ApiProperty({ required: false, maxLength: MESSAGE_COST_MAX, description: 'The message in Romanian.' })
  @ValidateIf(presentOrNull)
  @IsString()
  @MaxLength(MESSAGE_COST_MAX)
  ro?: string;

  @ApiProperty({ required: false, maxLength: MESSAGE_COST_MAX, description: 'The message in English.' })
  @ValidateIf(presentOrNull)
  @IsString()
  @MaxLength(MESSAGE_COST_MAX)
  en?: string;

  @ApiProperty({ required: false, maxLength: MESSAGE_COST_MAX, description: 'The message in Russian.' })
  @ValidateIf(presentOrNull)
  @IsString()
  @MaxLength(MESSAGE_COST_MAX)
  ru?: string;
}

/** Planned maintenance as A-24 sends it — two instants; the console converts what the operator typed in Chișinău. */
export class PlatformMaintenanceDto {
  @ApiProperty({ type: Number, minimum: 0, description: 'Unix epoch milliseconds when the maintenance starts.' })
  @IsInt()
  @Min(0)
  startsAt!: EpochMillis;

  @ApiProperty({ type: Number, minimum: 0, description: 'Unix epoch milliseconds when it ends — after it starts.' })
  @IsInt()
  @Min(0)
  endsAt!: EpochMillis;
}

/** A-24's publication: the whole status, since a publication replaces the one in force. */
export class PublishPlatformStatusRequestDto {
  @ApiProperty({ enum: Object.values(PLATFORM_STATE), description: 'What the platform is doing.' })
  @IsString()
  @MaxLength(STATE_COST_MAX)
  state!: PlatformState;

  @ApiProperty({
    type: PlatformStatusMessagesDto,
    description: 'The message readers see beneath the state, per language; an empty object for none.',
  })
  @IsObject()
  @ValidateNested()
  @Type(() => PlatformStatusMessagesDto)
  messages!: PlatformStatusMessagesDto;

  @ApiProperty({ type: PlatformMaintenanceDto, nullable: true, description: 'Planned maintenance, or null for none.' })
  @ValidateIf((_body: unknown, value: unknown) => value !== null)
  @IsObject()
  @ValidateNested()
  @Type(() => PlatformMaintenanceDto)
  maintenance!: PlatformMaintenanceDto | null;

  @ApiProperty({
    type: Number,
    minimum: 0,
    description:
      'The revision this change was made against — the one the reading answered. A newer one in force refuses the ' +
      'change (problem type platform-status-changed).',
  })
  @IsInt()
  @Min(0)
  revision!: number;
}

/** The status A-24 reads, as the slot holds it — `null` fields where nothing readable is in force. */
export class PlatformStatusRecordResponseDto {
  @ApiProperty({
    enum: Object.values(PLATFORM_STATE),
    nullable: true,
    description: 'The state in force; null where no readable status is, which a publication replaces.',
  })
  readonly state: PlatformState | null;

  @ApiProperty({ type: PlatformStatusMessagesDto, description: 'The message per language written; empty for none.' })
  readonly messages: PlatformStatusMessagesDto;

  @ApiProperty({ type: PlatformMaintenanceDto, nullable: true, description: 'The window published, or null for none.' })
  readonly maintenance: PlatformMaintenanceDto | null;

  @ApiProperty({
    type: Number,
    description: 'The configuration revision in force, sent back with a change. 0 before anything was published.',
  })
  readonly revision: number;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'email',
    description: 'The operator who published the status in force. Null for the platform’s starting status.',
  })
  readonly changedByEmail: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Unix epoch milliseconds when it was published.' })
  readonly changedAt: EpochMillis | null;

  constructor(stored: StoredPlatformStatus) {
    const status = stored.status;
    this.state = status?.state ?? null;
    this.messages = { ...(status?.messages ?? {}) };
    this.maintenance =
      status?.maintenance == null
        ? null
        : { startsAt: status.maintenance.startsAt.getTime(), endsAt: status.maintenance.endsAt.getTime() };
    this.revision = stored.revision;
    this.changedByEmail = stored.changedByEmail;
    this.changedAt = stored.changedAt === null ? null : stored.changedAt.getTime();
  }
}

/** The configuration revision a publication put in force — `id` is the version, which the system audit log names. */
export class PlatformStatusPublicationResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The configuration version now in force.' })
  readonly id: string;

  @ApiProperty({ type: Number, description: 'Its revision — what the next change is made against.' })
  readonly revision: number;

  constructor(publication: PlatformStatusPublication) {
    this.id = publication.id;
    this.revision = publication.revision;
  }
}
