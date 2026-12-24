import { Body, Controller, Put } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresAccount } from '@api/modules/identity/membership/decorators/requires-account.decorator';
import { AppearanceResponseDto, ChooseAppearanceRequestDto } from '../dto/appearance.dto';
import { ProfileService } from '../services/profile.service';

/**
 * `/api/v1/account/appearance` — the account menu's *Appearance* (task 288; FR-9; `design_spec.md` §4.2, OQ-14).
 *
 * **On the account's prefix** beside `/account/profile` and for its reasons: the choice is the person's, the same in
 * every organization, so it needs no active membership, no plan decides it and nothing audits it. **No read**: the
 * session carries it, as it carries the name.
 */
@ApiTags('identity')
@Controller('account/appearance')
@RequiresAccount()
export class AppearanceController {
  constructor(private readonly profile: ProfileService) {}

  @Put()
  @ApiOperation({
    summary: 'Choose how the signed-in screens are drawn',
    description:
      'Light, dark, or automatic, which follows the device. Kept on the account, so it applies on every device: at ' +
      'once in the session that chose it, once that session is renewed, and in any other at its next renewal.',
  })
  @ApiObjectResponse(AppearanceResponseDto, { status: 200, description: 'The appearance, as kept.' })
  @ApiResponse({
    status: 400,
    description: 'Not one of the three (problem type validation-failed). Nothing was saved.',
    content: { 'application/problem+json': {} },
  })
  async choose(@Body() body: ChooseAppearanceRequestDto): Promise<AppearanceResponseDto> {
    return new AppearanceResponseDto(await this.profile.chooseAppearance(body));
  }
}
