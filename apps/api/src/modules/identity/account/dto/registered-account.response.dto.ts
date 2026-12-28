import { ApiProperty } from '@nestjs/swagger';
import type { EpochMillis } from '@api/contracts/types/time';
import type { RegisteredAccount } from '../use-cases/register-account.use-case';
import { AccountResponseDto } from './account.response.dto';

/**
 * `POST /api/v1/auth/register`'s answer — the account, and since task 308 the registration grant with its expiry
 * (§12.5.6's task-308 row (3)).
 *
 * **The grant travels in the body, like the setup grant** (`EmailVerifiedResponseDto`), because the api is a back
 * channel and the web tier keeps it sealed. It concedes nothing its caller lacks — they chose the password a moment
 * ago — and it opens nothing until somebody holding the mailbox confirms the address.
 */
export class RegisteredAccountResponseDto extends AccountResponseDto {
  @ApiProperty({
    description:
      'A single-use grant for the client that registered. Once the address is confirmed, POST ' +
      '/auth/session/registration exchanges it for a session. Never emailed, and refused once the ' +
      'password is reset or changed.',
  })
  readonly registrationGrant: string;

  @ApiProperty({
    type: 'integer',
    description:
      'When the registration grant stops working. Unix epoch milliseconds, UTC — 24 hours after the ' +
      'registration, as long as the first confirmation link.',
    example: 1_787_443_200_000,
  })
  readonly registrationGrantExpiresAt: EpochMillis;

  constructor(registered: RegisteredAccount) {
    super(registered.account);
    this.registrationGrant = registered.registrationGrant;
    this.registrationGrantExpiresAt = registered.registrationGrantExpiresAt.getTime();
  }
}
