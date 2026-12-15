import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { AdoptionMetricsResponseDto } from '@api/modules/platform/metering/dto/adoption-metrics.dto';
import { AdoptionMetricsQueryDto } from '@api/modules/platform/metering/dto/adoption-metrics-query.dto';
import { AdoptionMetricsService } from '@api/modules/platform/metering/services/adoption-metrics.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const SIGNED_OUT = { status: 401, description: 'No usable operator session (problem type authentication-required).', content: PROBLEM } as const;
const NOT_PERMITTED = {
  status: 403,
  description: 'The operator is not a Platform Administrator, or their roles do not hold metrics.read (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NOT_A_PERIOD = {
  status: 400,
  description: 'A filter is malformed, one end of the period came without the other, or it starts after it ends (problem type validation-failed).',
  content: PROBLEM,
} as const;

/** The query's filters, only those given — an absent filter leaves the read unnarrowed. */
const filtersOf = (query: AdoptionMetricsQueryDto) => ({
  ...(query.from === undefined ? {} : { from: query.from }),
  ...(query.to === undefined ? {} : { to: query.to }),
  ...(query.plan === undefined ? {} : { plan: query.plan }),
  ...(query.locale === undefined ? {} : { locale: query.locale }),
  ...(query.legalForm === undefined ? {} : { legalForm: query.legalForm }),
});

/**
 * A-06 — UC-83's dashboard read and UC-84's export (task 69; FR-83; `architecture.md` §12.5.6's task-69 row). The
 * realm's, under `metrics.read`, which the Operations role holds (row (6)). Every figure from metering events, read as
 * `esg_admin_ro` with the acquisition logged; the export is also recorded in the system audit log (182/56).
 */
@ApiTags('platform')
@Controller('admin/metrics')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdoptionMetricsController {
  constructor(private readonly metrics: AdoptionMetricsService) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.METRICS_READ)
  @ApiOperation({
    summary: 'The adoption metrics for a period and segment',
    description:
      'UC-83 (FR-83). SMEs completing a full report, exports by format, average completion time, export-usage rate, the ' +
      'module funnel and the top rule firings, each with its confidence mark. The rolling 90 days ending today by default.',
  })
  @ApiObjectResponse(AdoptionMetricsResponseDto, { status: 200, description: 'A-06’s read.' })
  @ApiResponse(NOT_A_PERIOD)
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async read(@Query() query: AdoptionMetricsQueryDto): Promise<AdoptionMetricsResponseDto> {
    return new AdoptionMetricsResponseDto(await this.metrics.read(filtersOf(query)));
  }

  @Get('export')
  @RequiresAdminPermission(ADMIN_PERMISSION.METRICS_READ)
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOperation({
    summary: 'The adoption metrics as a CSV',
    description:
      'UC-84 (182/56). The same figures as the read, filtered alike, each row carrying its period, segment and confidence ' +
      'mark, worded in the reader’s language. Recorded in the system audit log.',
  })
  @ApiResponse({ status: 200, description: 'The CSV, as an attachment.', content: { 'text/csv': {} } })
  @ApiResponse(NOT_A_PERIOD)
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async export(@Query() query: AdoptionMetricsQueryDto): Promise<StreamableFile> {
    const file = await this.metrics.export(filtersOf(query));
    return new StreamableFile(Buffer.from(file.body, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }
}
