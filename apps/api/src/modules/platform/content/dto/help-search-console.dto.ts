import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { Trim } from '@api/app/decorators/trim.decorator';
import type { EpochMillis } from '@api/contracts/types/time';
import { HELP_SEARCH_WORDS_MAX } from '../constants/help-search.constants';
import type {
  FrequentSearch,
  HelpSearchChip,
  HelpSearchConsole,
  UnansweredSearch,
} from '../models/help-search.model';

/**
 * A-23 on the wire (task 232; `architecture.md` §12.5.6's task-232 row (4)) — the frequent and unanswered searches of one
 * language over the last thirty days, the chips chosen, and the choice of one.
 */
export class FrequentSearchDto {
  @ApiProperty({ description: 'The words, folded — marks stripped, lower-cased, spaces made one.' })
  readonly words: string;

  @ApiProperty({ type: Number, description: 'How many times the words were searched in the window.' })
  readonly searches: number;

  @ApiProperty({ type: Number, description: 'How many articles the latest of those searches kept.' })
  readonly latestMatched: number;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds of the latest of those searches.' })
  readonly lastSearchedAt: EpochMillis;

  constructor(search: FrequentSearch) {
    this.words = search.words;
    this.searches = search.searches;
    this.latestMatched = search.latestMatched;
    this.lastSearchedAt = search.lastSearchedAt.getTime();
  }
}

export class UnansweredSearchDto {
  @ApiProperty({ description: 'The words, folded — marks stripped, lower-cased, spaces made one.' })
  readonly words: string;

  @ApiProperty({
    type: Number,
    description: 'How many times in the window the words were searched and kept nothing, or sent as not answered.',
  })
  readonly times: number;

  @ApiProperty({ type: Number, description: 'How many of those a reader sent from *Nothing here answered it?*.' })
  readonly reports: number;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds of the latest of them.' })
  readonly lastSearchedAt: EpochMillis;

  constructor(search: UnansweredSearch) {
    this.words = search.words;
    this.times = search.times;
    this.reports = search.reports;
    this.lastSearchedAt = search.lastSearchedAt.getTime();
  }
}

export class HelpSearchChipDto {
  @ApiProperty({ format: 'uuid', description: 'The chip’s id, which removing it names.' })
  readonly id: string;

  @ApiProperty({ enum: LOCALES, description: 'The help language whose readers see it.' })
  readonly locale: Locale;

  @ApiProperty({ description: 'The recorded words it was chosen from, folded.' })
  readonly words: string;

  @ApiProperty({ description: 'What the chip reads, as the operator wrote it, and what it searches for.' })
  readonly label: string;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds when it was chosen.' })
  readonly chosenAt: EpochMillis;

  constructor(chip: HelpSearchChip) {
    this.id = chip.id;
    this.locale = chip.locale;
    this.words = chip.words;
    this.label = chip.label;
    this.chosenAt = chip.chosenAt.getTime();
  }
}

export class HelpSearchConsoleResponseDto {
  @ApiProperty({ enum: LOCALES, description: 'The help language read.' })
  readonly locale: Locale;

  @ApiProperty({ format: 'date', description: 'The window’s first day, in Chișinău — the 29th before today.' })
  readonly from: string;

  @ApiProperty({ format: 'date', description: 'The window’s last day, in Chișinău — today.' })
  readonly to: string;

  @ApiProperty({ type: [FrequentSearchDto], description: 'Searches grouped by their words, most first, at most 50.' })
  readonly frequent: FrequentSearchDto[];

  @ApiProperty({
    type: [UnansweredSearchDto],
    description: 'Searches that kept nothing, and what readers sent as not answered, grouped by words, most first, at most 50.',
  })
  readonly unanswered: UnansweredSearchDto[];

  @ApiProperty({ type: [HelpSearchChipDto], description: 'The chips S-32 shows in this language, in the order chosen.' })
  readonly chips: HelpSearchChipDto[];

  constructor(read: HelpSearchConsole) {
    this.locale = read.locale;
    this.from = read.from;
    this.to = read.to;
    this.frequent = read.frequent.map((search) => new FrequentSearchDto(search));
    this.unanswered = read.unanswered.map((search) => new UnansweredSearchDto(search));
    this.chips = read.chips.map((chip) => new HelpSearchChipDto(chip));
  }
}

export class ChooseHelpSearchChipRequestDto {
  @ApiProperty({ enum: LOCALES, description: 'The help language whose readers will see it.' })
  @IsIn(LOCALES)
  locale!: Locale;

  @ApiProperty({
    maxLength: HELP_SEARCH_WORDS_MAX,
    description: 'The recorded words it is chosen from, as A-23 lists them — searched in that language in the last 30 days.',
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(HELP_SEARCH_WORDS_MAX)
  words!: string;

  @ApiProperty({ maxLength: HELP_SEARCH_WORDS_MAX, description: 'What the chip reads, and what pressing it searches for.' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(HELP_SEARCH_WORDS_MAX)
  label!: string;
}
