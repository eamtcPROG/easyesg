import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiExtraModels, ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { CombinedFiguresResponseDto, FigureTotalDto, RowFigureDto } from '../dto/combined-figures.response.dto';
import { FiguresQueryDto } from '../dto/figures.query.dto';
import { ProgressBoardResponseDto } from '../dto/progress-board.response.dto';
import { type FiguresQuery, PortfolioService } from '../services/portfolio.service';

const PROBLEM = { 'application/problem+json': {} };
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Each file's name: ASCII, so every client saves it under the same name, and the platform's alone. */
const PROGRESS_FILE = 'attachment; filename="easyesg-portfolio-progress.xlsx"';
const FIGURES_FILE = 'attachment; filename="easyesg-combined-figures.xlsx"';
const COLUMN_LIST_SEPARATOR = ',';

const NOT_A_MONITOR = {
  status: 403,
  description: 'The organization is not a monitoring organization (problem type insufficient-role).',
  content: PROBLEM,
} as const;

const figuresQuery = (query: FiguresQueryDto): FiguresQuery => ({
  ...(query.year === undefined ? {} : { year: Number(query.year) }),
  ...(query.columns === undefined
    ? {}
    : { columns: query.columns.split(COLUMN_LIST_SEPARATOR).filter((column) => column.length > 0) }),
  ...(query.from === undefined ? {} : { from: query.from }),
  ...(query.q === undefined ? {} : { q: query.q }),
});

/**
 * `/api/v1/monitor/progress` and `/api/v1/monitor/figures` — the monitoring workspace (task 250; FR-223, FR-224, FR-227;
 * UC-228, UC-229; `architecture.md` §12.5.6's task-250 row). **Every member reads, an officer their assigned clients
 * alone**, by the requests' own read; **every row is the monitor's own tenant's** — the shared-figures copy, never the
 * client's report (D-18). Each read has its workbook, written in the request from that same read and not kept (row (9)).
 */
@ApiTags('core')
@ApiExtraModels(FigureTotalDto, RowFigureDto)
@Controller('monitor')
@RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER)
export class MonitorPortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get('progress')
  @ApiOperation({
    summary: 'Where each requested report stands',
    description:
      'Each open request, soonest due first, in exactly one place — awaiting an answer, not started, in progress, filed ' +
      'or overdue — with the completion its named report shares and whether that is read from a draft or a filed report, ' +
      'and how many requests are in each place.',
  })
  @ApiObjectResponse(ProgressBoardResponseDto, { status: 200, description: 'The board.' })
  @ApiResponse(NOT_A_MONITOR)
  async progress(): Promise<ProgressBoardResponseDto> {
    return new ProgressBoardResponseDto(await this.portfolio.board());
  }

  @Get('progress/export')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(XLSX)
  @ApiOperation({
    summary: 'The board as a workbook',
    description:
      'Every row of the board in the reader’s language, with its place, its completion and its source. Written in the ' +
      'request and not kept. Answered as itself, not inside the response envelope.',
  })
  @ApiResponse({ status: 200, description: 'The workbook, as an attachment.', content: { [XLSX]: {} } })
  @ApiResponse(NOT_A_MONITOR)
  async progressExport(): Promise<StreamableFile> {
    const body = Buffer.from(await this.portfolio.boardWorkbook());
    return new StreamableFile(body, { type: XLSX, disposition: PROGRESS_FILE, length: body.length });
  }

  @Get('figures')
  @ApiOperation({
    summary: 'The clients’ figures side by side',
    description:
      'For one year, a row per client whose named report is shared, its figure per column chosen and whether it comes ' +
      'from a draft or a filed report; per column, the total in each unit, how many rows it covers, how many are drafts ' +
      'and how much comes from them. A figure that does not add up is counted, not summed.',
  })
  @ApiObjectResponse(CombinedFiguresResponseDto, { status: 200, description: 'The table.' })
  @ApiResponse({ status: 400, description: 'A year that is not four digits, or an unknown filter (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(NOT_A_MONITOR)
  async figures(@Query() query: FiguresQueryDto): Promise<CombinedFiguresResponseDto> {
    return new CombinedFiguresResponseDto(await this.portfolio.figures(figuresQuery(query)));
  }

  @Get('figures/export')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(XLSX)
  @ApiOperation({
    summary: 'The table as a workbook',
    description:
      'The table as the same address shows it — the year, the columns and the filters — with each column’s unit and the ' +
      'totals beneath. Written in the request and not kept. Answered as itself, not inside the response envelope.',
  })
  @ApiResponse({ status: 200, description: 'The workbook, as an attachment.', content: { [XLSX]: {} } })
  @ApiResponse({ status: 400, description: 'A year that is not four digits, or an unknown filter (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(NOT_A_MONITOR)
  async figuresExport(@Query() query: FiguresQueryDto): Promise<StreamableFile> {
    const body = Buffer.from(await this.portfolio.figuresWorkbook(figuresQuery(query)));
    return new StreamableFile(body, { type: XLSX, disposition: FIGURES_FILE, length: body.length });
  }
}
