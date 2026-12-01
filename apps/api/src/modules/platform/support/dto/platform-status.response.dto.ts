import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import type { EpochMillis } from '@api/contracts/types/time';
import { PLATFORM_STATE, type PlatformState } from '../domain/platform-status';
import type { PublishedPlatformStatus } from '../services/platform-status.service';

/** A maintenance window as S-32 states it, in Chișinău time on the page (task 233; §12.5.6's task-233 row (4)). */
export class MaintenanceWindowDto {
  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds when the maintenance starts.' })
  readonly startsAt: EpochMillis;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds when the maintenance ends — after it starts.' })
  readonly endsAt: EpochMillis;

  constructor(window: { readonly startsAt: Date; readonly endsAt: Date }) {
    this.startsAt = window.startsAt.getTime();
    this.endsAt = window.endsAt.getTime();
  }
}

/**
 * The platform's status as S-32 reports it (task 233; `architecture.md` §12.5.6's task-233 row (5)) — what an operator
 * published on A-24, read with no session: the state, the message in the language asked, planned maintenance until it
 * ends, and when it was published.
 */
export class PlatformStatusResponseDto {
  @ApiProperty({ enum: Object.values(PLATFORM_STATE), description: 'What the platform is doing, as an operator stated it.' })
  readonly state: PlatformState;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The operator’s message in the language asked, or in Romanian where none was written in it; null for none.',
  })
  readonly message: string | null;

  @ApiProperty({
    enum: LOCALES,
    nullable: true,
    description: 'The language `message` is in — Romanian where the one asked was not written; null with no message.',
  })
  readonly messageLocale: Locale | null;

  @ApiProperty({
    type: MaintenanceWindowDto,
    nullable: true,
    description: 'Planned maintenance, until its end passes; null for none.',
  })
  readonly maintenance: MaintenanceWindowDto | null;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds when the status in force was published.' })
  readonly publishedAt: EpochMillis;

  constructor(status: PublishedPlatformStatus) {
    this.state = status.state;
    this.message = status.message?.text ?? null;
    this.messageLocale = status.message?.locale ?? null;
    this.maintenance = status.maintenance === null ? null : new MaintenanceWindowDto(status.maintenance);
    this.publishedAt = status.publishedAt.getTime();
  }
}
