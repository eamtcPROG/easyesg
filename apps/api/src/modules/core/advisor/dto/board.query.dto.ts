import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** S-42's read: every client, or one alone — the retry of a client whose read failed (task 118.3). */
export class BoardQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'One client organization alone.' })
  @IsOptional()
  @IsUUID()
  client?: string;
}
