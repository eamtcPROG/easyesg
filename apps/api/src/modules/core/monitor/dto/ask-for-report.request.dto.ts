import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';
import { ReportTermsRequestDto } from './report-terms.request.dto';

/** The most clients one ask may name — a cost bound, as an officer's limit has. */
export const ASK_CLIENTS_MAX = 500;

/** UC-225's ask (FR-221; task 247.1): the relationships of the clients asked, and the terms each is asked on. */
export class AskForReportRequestDto extends ReportTermsRequestDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: ASK_CLIENTS_MAX,
    description: 'The monitor’s relationships with the companies asked — one request is recorded for each.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ASK_CLIENTS_MAX)
  @IsUUID('all', { each: true })
  relationshipIds!: string[];
}
