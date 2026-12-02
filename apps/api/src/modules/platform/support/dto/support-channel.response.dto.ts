import { ApiProperty } from '@nestjs/swagger';
import type { EpochMillis } from '@api/contracts/types/time';
import { SUPPORT_REPLY_WITHIN_MAX_HOURS } from '../constants/support.constants';
import type { PublishedSupportChannel } from '../services/support-channel.service';

/**
 * Support's mailbox as the help centre names it (task 227; `architecture.md` §12.5.6's task-227 row (4)) — the address
 * a request is delivered to, read with no session, since the help centre puts nothing behind the account (S-32) — and
 * since task 228 what support promises (row (5)): its hours, and the reply a request sent now can expect.
 *
 * Since task 239 the median reply time over the last 30 days (row (3)), measured on the same calendar.
 *
 * **The holidays are not served**: no screen prints them, and what they change for a reader is the expected reply,
 * which is served computed.
 */
export class SupportChannelResponseDto {
  @ApiProperty({ format: 'email', example: 'ajutor@easyesg.md', description: 'The support mailbox in force.' })
  readonly address: string;

  @ApiProperty({
    type: [Number],
    example: [1, 2, 3, 4, 5],
    description: 'The weekdays support works, as ISO weekdays — Monday 1 to Sunday 7 — ascending.',
  })
  readonly workingDays: number[];

  @ApiProperty({
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    example: '09:00',
    description: 'When support opens on a working day, as a 24-hour wall-clock time in Chișinău.',
  })
  readonly opensAt: string;

  @ApiProperty({
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    example: '18:00',
    description: 'When support closes on a working day, as a 24-hour wall-clock time in Chișinău.',
  })
  readonly closesAt: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: SUPPORT_REPLY_WITHIN_MAX_HOURS,
    example: 9,
    description: 'How many working hours a reply takes at most — hours support is open, on its working days.',
  })
  readonly replyWithinHours: number;

  @ApiProperty({
    type: 'integer',
    example: 1784552400000,
    description:
      'When a request sent at this read can expect its reply, as epoch milliseconds: the working hours counted from ' +
      'now in Chișinău, holidays skipped, rounded up to the hour.',
  })
  readonly replyExpectedBy: EpochMillis;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 0,
    example: 260,
    description:
      'The median time to a first answer over the requests first answered in the last 30 days, in support’s working ' +
      'minutes — counted on the hours, days and holidays above — rounded to the minute; null while fewer than five ' +
      'were answered.',
  })
  readonly medianReplyWorkingMinutes: number | null;

  constructor(published: PublishedSupportChannel, medianReplyWorkingMinutes: number | null) {
    const { channel } = published;
    this.address = channel.address;
    this.workingDays = [...channel.workingDays];
    this.opensAt = channel.opensAt;
    this.closesAt = channel.closesAt;
    this.replyWithinHours = channel.replyWithinHours;
    this.replyExpectedBy = published.replyExpectedBy.getTime();
    this.medianReplyWorkingMinutes = medianReplyWorkingMinutes;
  }
}
