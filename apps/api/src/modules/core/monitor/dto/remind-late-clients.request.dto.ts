import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';
import { MONITOR_REMINDER_NOTE_MAX } from '../constants/monitor.constants';
import { ASK_CLIENTS_MAX } from './ask-for-report.request.dto';

/** UC-233's reminder (FR-228 behaviour 1, 5; task 251.2): the overdue requests selected on S-47, and an optional note. */
export class RemindLateClientsRequestDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: ASK_CLIENTS_MAX,
    description: 'The overdue requests whose companies are reminded — all of them, or none where one cannot be.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ASK_CLIENTS_MAX)
  @IsUUID('all', { each: true })
  requestIds!: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: MONITOR_REMINDER_NOTE_MAX,
    description: 'A note every company reminded reads with the reminder; empty or absent for none.',
  })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(MONITOR_REMINDER_NOTE_MAX)
  note?: string | null;
}
