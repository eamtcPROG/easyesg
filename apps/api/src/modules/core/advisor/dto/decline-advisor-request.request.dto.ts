import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, ValidateIf } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';

/** The client's decline of a pending request, optionally saying why (UC-202; FR-196; task 116.3). */
export class DeclineAdvisorRequestRequestDto {
  @ApiPropertyOptional({ type: String, nullable: true, minLength: 1, maxLength: 500 })
  @Trim()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Length(1, 500)
  reason?: string | null;
}
