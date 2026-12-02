import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresAccount } from '@api/modules/identity/membership/decorators/requires-account.decorator';
import { AccountSupportRequestsResponseDto } from '../dto/support-request-standing.dto';
import { AccountSupportRequestsService } from '../services/account-support-requests.service';

/**
 * `/api/v1/account/support-requests` — a member's earlier requests to support with where each stands (task 239; FR-212;
 * `architecture.md` §12.5.6's task-239 row (4)), on the account's prefix since they are the account's, whatever
 * organization each was sent for. **`@RequiresAccount()`**: a member of no organization wrote to support too.
 */
@ApiTags('support')
@Controller('account/support-requests')
@RequiresAccount()
export class AccountSupportRequestsController {
  constructor(private readonly requests: AccountSupportRequestsService) {}

  @Get()
  @ApiOperation({
    summary: 'The signed-in person’s earlier requests to support',
    description:
      'Every request the account sent that is still kept — 24 months — newest first, at most 50, each with its ' +
      'reference, the first line of its question, the status support set and when that last changed; and how many ' +
      'there are.',
  })
  @ApiObjectResponse(AccountSupportRequestsResponseDto, { status: 200, description: 'The account’s requests.' })
  async list(): Promise<AccountSupportRequestsResponseDto> {
    return new AccountSupportRequestsResponseDto(await this.requests.list());
  }
}
