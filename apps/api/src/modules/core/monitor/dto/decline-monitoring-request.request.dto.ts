import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, ValidateIf } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';

/** The most a decline's reason may hold, as the advisor's (§12.5.6's task-246 row (3)). */
export const DECLINE_REASON_MAX_LENGTH = 500;

/** The client's decline of a pending monitoring request, optionally saying why (UC-222; FR-218; task 246.1). */
export class DeclineMonitoringRequestRequestDto {
  @ApiPropertyOptional({ type: String, nullable: true, minLength: 1, maxLength: DECLINE_REASON_MAX_LENGTH })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, DECLINE_REASON_MAX_LENGTH)
  reason?: string | null;
}
