import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

/** `POST /api/v1/auth/session/refresh` (AD-12). The token is opaque; only presence is shape. */
export class RefreshSessionRequestDto {
  @ApiProperty({
    description:
      'The refresh token exactly as issued. Single-use: a successful refresh replaces it. ' +
      'Presented again within 30 seconds, it is answered with an access token alone; after ' +
      'that it is refused and ends the session.',
  })
  @IsString()
  refreshToken!: string;
}
