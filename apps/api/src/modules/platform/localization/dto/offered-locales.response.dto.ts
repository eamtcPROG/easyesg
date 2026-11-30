import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';

/**
 * The locales a reader is offered (task 252; FR-63 behaviour 6; 182/46; `architecture.md` §12.5.6's task-252 row (1)) —
 * built **and** registered, in the build registry's order. What the tenant interface's language choices list, and what
 * `apps/web`'s proxy routes over.
 */
export class OfferedLocalesResponseDto {
  @ApiProperty({
    enum: [...LOCALES],
    isArray: true,
    example: ['ro', 'en', 'ru'],
    description: 'Every offered locale, the source locale always among them.',
  })
  readonly locales: Locale[];

  constructor(locales: readonly Locale[]) {
    this.locales = [...locales];
  }
}
