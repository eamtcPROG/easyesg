import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { SUPPORT_TIMEZONE } from '../constants/support.constants';
import type { SupportChannel } from '../domain/support-channel';
import { ReadMedianReply } from '../use-cases/read-median-reply.use-case';

/**
 * S-34's median reply time (task 239; §12.5.6's task-239 row (3)), read beside the channel it is measured on. It reads
 * the clock once, today in Chișinău, so the use case's window is a pure function of what it is given.
 */
@Injectable()
export class MedianReplyService {
  constructor(
    private readonly readMedian: ReadMedianReply,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  of(channel: SupportChannel): Promise<number | null> {
    return this.readMedian.execute({ channel, today: calendarDateIn({ instant: this.now(), timezone: SUPPORT_TIMEZONE }) });
  }
}
