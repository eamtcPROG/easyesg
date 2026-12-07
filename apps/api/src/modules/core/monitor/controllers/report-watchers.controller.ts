import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { ApiListResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { ReportWatcherDto } from '../dto/report-watcher.response.dto';
import { MonitoringAccessService } from '../services/monitoring-access.service';

/**
 * `GET /api/v1/reports/:id/monitoring` — who can see this report as it is filled in (task 247.1; FR-222 behaviour 5;
 * `architecture.md` §12.5.6's task-247 row (4)). **Every member of the company reads it**, since S-07 says it to whoever
 * fills the report in (UC-227 rule). A report the company does not hold reads as no one, as any report it cannot see.
 */
@ApiTags('core')
@Controller('reports')
export class ReportWatchersController {
  constructor(private readonly access: MonitoringAccessService) {}

  @Get(':id/monitoring')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER)
  @ApiOperation({
    summary: 'The organizations able to see the report as it is filled in',
    description:
      'Each monitoring organization whose open request the company answered with this report, while its access is ' +
      'active, A to Z. None, for a report named in answer to no request.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiListResponse(ReportWatcherDto, { status: 200, description: 'The organizations, by name.' })
  async list(@Param('id', ParseUUIDPipe) reportId: string): Promise<ReportWatcherDto[]> {
    return (await this.access.watchers({ reportId })).map((name) => new ReportWatcherDto(name));
  }
}
