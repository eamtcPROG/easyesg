import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { AUDIT_TARGET, AuditAction } from '@api/app/decorators/audit-action.decorator';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import {
  PlatformStatusPublicationResponseDto,
  PlatformStatusRecordResponseDto,
  PublishPlatformStatusRequestDto,
} from '../dto/platform-status-console.dto';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';
import { PlatformStatusConsoleService } from '../services/platform-status-console.service';

const PROBLEM = { 'application/problem+json': {} };

const SIGNED_OUT = {
  status: 401,
  description:
    'No usable operator session (problem type authentication-required), or its lifetimes ran out ' +
    '(problem type session-expired).',
  content: PROBLEM,
} as const;

const NOT_PERMITTED = {
  status: 403,
  description:
    'The operator is not a platform_administrator or holds no role granting platform_status.publish (problem type ' +
    'insufficient-role), or the request came from an origin other than the console’s.',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/admin/platform-status` — A-24, the platform's status as S-32 reports it (task 233; §12.5.6's task-233 row
 * (6)): Operations' to publish, A-21's shape.
 *
 * **The publication is a configuration revision** — on S-32 on every replica within the store's poll, with no release —
 * and declares its audit action, naming the version it put in force.
 */
@ApiTags('platform')
@Controller('admin/platform-status')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminPlatformStatusController {
  constructor(private readonly platformStatus: PlatformStatusConsoleService) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.PLATFORM_STATUS_PUBLISH)
  @ApiOperation({
    summary: 'Read the platform’s status',
    description:
      'The state, the message per language and the maintenance window in force, the revision a change is made ' +
      'against, and who published them.',
  })
  @ApiObjectResponse(PlatformStatusRecordResponseDto, { status: 200, description: 'The status in force.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async read(): Promise<PlatformStatusRecordResponseDto> {
    return new PlatformStatusRecordResponseDto(await this.platformStatus.read());
  }

  @Post('publication')
  @RequiresAdminPermission(ADMIN_PERMISSION.PLATFORM_STATUS_PUBLISH)
  @HttpCode(201)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_PLATFORM_STATUS_PUBLISHED, target: { from: AUDIT_TARGET.RESULT } })
  @ApiOperation({
    summary: 'Publish the platform’s status',
    description:
      'Publishes a new revision, which the help centre reports within seconds and with no release. Recorded in the ' +
      'system audit log.',
  })
  @ApiObjectResponse(PlatformStatusPublicationResponseDto, {
    status: 201,
    description: 'The configuration revision now in force.',
  })
  @ApiResponse({
    status: 400,
    description:
      'The state is not one reported, a message has no Romanian text or runs past 500 characters, or the window ends ' +
      'before it starts or has ended (problem type validation-failed, with the fault as `fault`).',
    content: PROBLEM,
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({
    status: 409,
    description:
      'A newer revision is in force (problem type platform-status-changed), or the status is the one in force ' +
      '(problem type conflict).',
    content: PROBLEM,
  })
  async publish(@Body() body: PublishPlatformStatusRequestDto): Promise<PlatformStatusPublicationResponseDto> {
    return new PlatformStatusPublicationResponseDto(
      await this.platformStatus.publish({
        state: body.state,
        messages: { ...body.messages },
        maintenance:
          body.maintenance === null
            ? null
            : { startsAt: new Date(body.maintenance.startsAt), endsAt: new Date(body.maintenance.endsAt) },
        revision: body.revision,
      }),
    );
  }
}
