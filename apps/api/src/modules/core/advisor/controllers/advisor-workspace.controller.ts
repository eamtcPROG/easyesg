import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresEntitlement } from '@api/app/decorators/requires-entitlement.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { BOARD_ENTITLEMENT_KEY, BOARD_EXPORT_ENTITLEMENT_KEY } from '../constants/advisor.constants';
import { BoardClientDto } from '../dto/board.response.dto';
import { BoardQueryDto } from '../dto/board.query.dto';
import { RosterResponseDto } from '../dto/roster.response.dto';
import { AdvisorWorkspaceService } from '../services/advisor-workspace.service';

const PROBLEM = { 'application/problem+json': {} };
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** The board's file: ASCII, so every client saves it under the same name, and the platform's alone. */
const BOARD_FILE = 'attachment; filename="easyesg-client-board.xlsx"';

const NOT_AN_ADVISOR = {
  status: 403,
  description: 'The organization is not an advisor firm (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NOT_ON_PLAN = {
  status: 403,
  description: 'The firm’s plan does not include it (problem type entitlement-not-granted).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/advisor/roster` and `/api/v1/advisor/board` — the firm's workspace (task 118; FR-193, FR-200, FR-201;
 * UC-199, UC-206, UC-207). The Advisor Administrator's alone (182/144): an Organization Administrator of an advisor
 * organization, the role gate and the use case between them. **Every client is read in its own scoped query** (D-15).
 */
@ApiTags('core')
@Controller('advisor')
export class AdvisorWorkspaceController {
  constructor(private readonly workspace: AdvisorWorkspaceService) {}

  @Get('roster')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'The firm’s clients in every state',
    description:
      'Every relationship the firm has asked for, its state as read today, with the entities and the plan of each ' +
      'granted client read inside that client, and the plan’s client quota.',
  })
  @ApiObjectResponse(RosterResponseDto, { status: 200, description: 'The roster.' })
  @ApiResponse(NOT_AN_ADVISOR)
  async roster(): Promise<RosterResponseDto> {
    return new RosterResponseDto(await this.workspace.roster());
  }

  @Get('board')
  @RequiresEntitlement(BOARD_ENTITLEMENT_KEY)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'The open reporting periods across the firm’s clients',
    description:
      'Per client the firm may enter today, each open period of each entity its grant covers: the due date, the days ' +
      'remaining, the completion and the validation state. A client whose read fails is listed as unavailable.',
  })
  @ApiListResponse(BoardClientDto, { status: 200, description: 'The board, a client at a time.' })
  @ApiResponse({ status: 400, description: 'The client is not an id (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(NOT_AN_ADVISOR)
  @ApiResponse(NOT_ON_PLAN)
  async board(@Query() query: BoardQueryDto): Promise<BoardClientDto[]> {
    const clients = await this.workspace.board(query.client === undefined ? {} : { clientOrganizationId: query.client });
    return clients.map((client) => new BoardClientDto(client));
  }

  @Get('board/export')
  @RequiresEntitlement(BOARD_EXPORT_ENTITLEMENT_KEY)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(XLSX)
  @ApiOperation({
    summary: 'The board as a workbook',
    description:
      'The board’s seven columns in the reader’s language, soonest due first — no disclosure value, count or finding. ' +
      'Written in the request and not kept. Answered as itself, not inside the response envelope.',
  })
  @ApiResponse({ status: 200, description: 'The workbook, as an attachment.', content: { [XLSX]: {} } })
  @ApiResponse(NOT_AN_ADVISOR)
  @ApiResponse(NOT_ON_PLAN)
  @ApiResponse({ status: 500, description: 'A client could not be read, so nothing was written.', content: PROBLEM })
  async export(): Promise<StreamableFile> {
    const body = Buffer.from(await this.workspace.boardWorkbook());
    return new StreamableFile(body, { type: XLSX, disposition: BOARD_FILE, length: body.length });
  }
}
