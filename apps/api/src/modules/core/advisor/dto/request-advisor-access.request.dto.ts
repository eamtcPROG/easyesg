import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, Length } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';

/** S-41's request (UC-198; task 116.7): the client's Organization Administrator's account address (182/145). */
export class RequestAdvisorAccessRequestDto {
  @ApiProperty({
    format: 'email',
    maxLength: 320,
    description: 'The account address of an administrator of the organization the firm asks to work for.',
  })
  @Trim()
  @IsEmail()
  @Length(1, 320)
  email!: string;
}
