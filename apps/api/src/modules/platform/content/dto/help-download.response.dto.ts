import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { HELP_DOWNLOAD_FORMAT, type HelpDownloadFormat } from '../constants/help-download.constants';
import type { ServedHelpDownload } from '../services/help-downloads.service';

/** `GET /api/v1/content/help/downloads` (task 234): one of S-32's downloads, in the language asked. */
export class HelpDownloadResponseDto {
  @ApiProperty({ example: 'data-checklist', description: 'The download’s key, which its file’s address names.' })
  readonly key: string;

  @ApiProperty({
    enum: LOCALES,
    description: 'The language its title and its file are in — the one asked for, since every download has each.',
  })
  readonly locale: Locale;

  @ApiProperty({ example: 'Data collection checklist' })
  readonly title: string;

  @ApiProperty({ enum: Object.values(HELP_DOWNLOAD_FORMAT) })
  readonly format: HelpDownloadFormat;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 2,
    description: 'A PDF’s pages; null for a spreadsheet.',
  })
  readonly pages: number | null;

  @ApiProperty({ example: 48211, description: 'The file’s size, in bytes.' })
  readonly bytes: number;

  constructor(download: ServedHelpDownload) {
    this.key = download.key;
    this.locale = download.served.locale;
    this.title = download.served.text.title;
    this.format = download.served.text.format;
    this.pages = download.served.text.pages;
    this.bytes = download.served.text.bytes;
  }
}
