import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * `POST /api/v1/auth/session/registration` (task 308). The grant's bounds are the token's own — 32 bytes of base64url
 * is 43 characters unpadded — and bound work on a public route, as `SetFirstPasswordByGrantRequestDto`'s do; whether it
 * names anything is the database's to say.
 */
export class SignInFromRegistrationRequestDto {
  @ApiProperty({
    minLength: 43,
    maxLength: 43,
    description: 'The single-use grant the registration answered with. It lasts 24 hours from the registration.',
  })
  @IsString()
  @MinLength(43)
  @MaxLength(43)
  grant!: string;
}
