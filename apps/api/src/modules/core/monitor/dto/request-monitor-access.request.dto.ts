import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';

/** UC-218's request: the company's easyESG organization name and an Organization Administrator's address (FR-215). */
export class RequestMonitorAccessRequestDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 200,
    description: 'The company’s organization name as easyESG holds it. Case, marks and runs of space are ignored.',
  })
  @Trim()
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiProperty({ format: 'email', maxLength: 320, description: 'The address of one of the company’s administrators.' })
  @Trim()
  @IsEmail()
  @Length(3, 320)
  email!: string;
}
