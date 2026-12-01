import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { Trim } from '@api/app/decorators/trim.decorator';
import { HELP_SEARCH_WORDS_MAX } from '../constants/help-search.constants';

/**
 * S-32's searches and *Nothing here answered it?* (task 232; `architecture.md` §12.5.6's task-232 row (2), (3)) — what the
 * web posts once a search's results have loaded in a browser, and what a reader sends. **Neither names the reader.** The
 * bound is the field's own; the api folds the words, so what a caller folded first changes nothing.
 */
export class RecordHelpSearchDto {
  @ApiProperty({ maxLength: HELP_SEARCH_WORDS_MAX, description: 'What the reader searched for, as typed.' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(HELP_SEARCH_WORDS_MAX)
  words!: string;

  @ApiProperty({ enum: LOCALES, description: 'The language the help was read in when the reader searched.' })
  @IsIn(LOCALES)
  locale!: Locale;

  @ApiProperty({ type: Number, minimum: 0, description: 'How many articles the search kept.' })
  @IsInt()
  @Min(0)
  @Max(100_000)
  matched!: number;
}

export class ReportUnansweredSearchDto {
  @ApiProperty({ maxLength: HELP_SEARCH_WORDS_MAX, description: 'What the reader was looking for, in their own words.' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(HELP_SEARCH_WORDS_MAX)
  words!: string;

  @ApiProperty({ enum: LOCALES, description: 'The language the help was read in.' })
  @IsIn(LOCALES)
  locale!: Locale;
}

/** One of S-32's *Others searched for*, as an operator wrote it — the words the chip reads and searches (row (5)). */
export class ChosenHelpSearchResponseDto {
  @ApiProperty({ description: 'What the chip reads, and what pressing it searches for.' })
  readonly label: string;

  constructor(label: string) {
    this.label = label;
  }
}
