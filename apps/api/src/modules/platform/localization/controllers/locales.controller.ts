import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { Public } from '@api/app/decorators/public.decorator';
import { LOCALE_OFFER, type LocaleOffer } from '@api/contracts/locale-offer.port';
import { OfferedLocalesResponseDto } from '../dto/offered-locales.response.dto';

/**
 * `/api/v1/locales` — the locales the platform offers (task 252; FR-63 behaviour 6; `architecture.md` §12.5.6's task-252
 * row (1)).
 *
 * **`@Public()`, the decorator's fourth kind**: what a reader is owed before an account exists — a visitor chooses a
 * language too, and `apps/web`'s proxy reads this before it knows whether a session came. It discloses only which
 * languages the platform publishes. Limited at the edge as generic unauthenticated traffic (182/45).
 */
@ApiTags('localization')
@Controller('locales')
@Public()
export class LocalesController {
  constructor(@Inject(LOCALE_OFFER) private readonly offer: LocaleOffer) {}

  @Get()
  @ApiOperation({
    summary: 'Read the offered locales',
    description:
      'FR-63. The locales whose catalogue is built and whose registration is published, in the build’s order. Changed ' +
      'without a deploy; a change is served within seconds. Where no registration is readable, the source locale alone.',
  })
  @ApiObjectResponse(OfferedLocalesResponseDto, { status: 200, description: 'The offered locales.' })
  read(): OfferedLocalesResponseDto {
    return new OfferedLocalesResponseDto(this.offer.offered());
  }
}
