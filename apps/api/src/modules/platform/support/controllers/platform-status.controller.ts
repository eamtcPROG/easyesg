import { Controller, Get, ParseEnumPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { LOCALE_ENUM } from '@api/app/constants/locale.constants';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { Public } from '@api/app/decorators/public.decorator';
import { PlatformStatusResponseDto } from '../dto/platform-status.response.dto';
import { PlatformStatusService } from '../services/platform-status.service';

/**
 * `/api/v1/platform-status` — the platform's status as S-32 reports it (task 233; `architecture.md` §12.5.6's task-233
 * row (5)).
 *
 * **`@Public()`, the decorator's fourth kind**: the help centre reads no session (S-32), and the status is what an
 * operator publishes for every reader — it names no organization and no account.
 */
@ApiTags('support')
@Controller('platform-status')
@Public()
export class PlatformStatusController {
  constructor(private readonly status: PlatformStatusService) {}

  @Get()
  @ApiOperation({
    summary: 'Read the platform’s status',
    description:
      'UC-180. What an operator published about the platform — its state, a message and planned maintenance — and ' +
      'when. Changed without a deploy; a change is served within seconds.',
  })
  @ApiQuery({
    name: 'locale',
    enum: LOCALES,
    required: true,
    description: 'The language to read the message in. One not written is served in Romanian, and says so.',
  })
  @ApiObjectResponse(PlatformStatusResponseDto, { status: 200, description: 'The platform status in force.' })
  @ApiResponse({ status: 400, description: 'No language, or one the platform does not publish in, was asked for.' })
  @ApiResponse({
    status: 503,
    description: 'No readable platform status is in force (problem type platform-status-unavailable).',
    content: { 'application/problem+json': {} },
  })
  read(@Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale): PlatformStatusResponseDto {
    return new PlatformStatusResponseDto(this.status.published({ locale }));
  }
}
