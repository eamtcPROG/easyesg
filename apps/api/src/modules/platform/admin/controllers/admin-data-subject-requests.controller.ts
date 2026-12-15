import { Body, Controller, Get, Param, Post, Req, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiObjectResponse, ApiListResponse } from '@api/app/decorators/api-envelope.decorator';
import { AUDIT_TARGET, AuditAction } from '@api/app/decorators/audit-action.decorator';
import { DEFAULT_ON_PAGE, MAX_ON_PAGE_ADMIN } from '@api/app/constants/pagination.constants';
import { RequestListDto } from '@api/app/dto/request-list.dto';
import { ResultListDto } from '@api/app/dto/result-list.dto';
import { ListQueryInterceptor } from '@api/app/interceptors/list-query.interceptor';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import {
  DataSubjectRequestDto,
  RecordDataSubjectRequestDto,
} from '@api/modules/platform/support/dto/data-subject-request.dto';
import { ExportMemberDataDto, MemberExportDto } from '@api/modules/platform/support/dto/member-export.dto';
import { EraseRequesterDto, RequesterErasurePreviewDto } from '@api/modules/platform/support/dto/requester-erasure.dto';
import { DataSubjectRequestConsoleService } from '@api/modules/platform/support/services/data-subject-request-console.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const REFERENCE = 'reference';
const SIGNED_OUT = {
  status: 401,
  description: 'No usable operator session (problem type authentication-required).',
  content: PROBLEM,
} as const;
const NOT_PERMITTED = {
  status: 403,
  description:
    'The operator is not a Platform Administrator, or their roles do not hold the permission (problem type ' +
    'insufficient-role).',
  content: PROBLEM,
} as const;
const UNKNOWN_REFERENCE = {
  status: 422,
  description: 'The reference names no support request on record (problem type ticket-reference-unknown).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/admin/data-subject-requests` — A-22's second view, the record of what was done for each data subject's request
 * (task 196; FR-207, NFR-28; `architecture.md` §12.5.6's task-196 row). The realm's, under `data_subject_requests.manage`,
 * the support role's: the records kept, newest first, and one written once a request is carried out or a record corrected.
 *
 * **Nothing here changes or deletes a record**, and no route could: the store is append-only by privilege, and a
 * correction is a new record naming the one it replaces. Each is one row in the system audit log, which is where the
 * operator is named. Read and written as `esg_app`: the table names no organization, so no cross-tenant read is made.
 *
 * **And the erasure itself** (task 197; §12.5.6's task-197 row): what it would do to a ticket's sender, then doing it,
 * which writes the record. Both take the ticket's reference and no person, and what is held is read across
 * organizations, logged first.
 *
 * **And the copy one may ask for** (task 198; §12.5.6's task-198 row): the sender's own data as a file for support to
 * send, with the record of the request. The file is kept nowhere, so a lost one is made again.
 */
@ApiTags('platform')
@Controller('admin/data-subject-requests')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminDataSubjectRequestsController {
  constructor(private readonly records: DataSubjectRequestConsoleService) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE)
  @UseInterceptors(new ListQueryInterceptor(false, MAX_ON_PAGE_ADMIN))
  @ApiOperation({
    summary: 'The record of data-subject requests',
    description:
      'Every record kept — six years — newest written first: the ticket it came in, what was asked for, when it arrived, ' +
      'when it was carried out and whether that was late, what it was carried out on and what was kept. A corrected ' +
      'record stays, marked by when it was replaced. No person is named.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '1-based.' })
  @ApiQuery({
    name: 'onpage',
    required: false,
    type: Number,
    description: `Records per page, ${DEFAULT_ON_PAGE} unless given, at most ${MAX_ON_PAGE_ADMIN}. \`-1\` is refused.`,
  })
  @ApiListResponse(DataSubjectRequestDto, { status: 200, description: 'One page, and `total`, every record kept.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async list(@Req() request: Request): Promise<ResultListDto<DataSubjectRequestDto>> {
    const list = request.requestList ?? new RequestListDto();
    const take = list.take ?? DEFAULT_ON_PAGE;
    const page = await this.records.list({ skip: list.skip, take });
    return new ResultListDto({
      objects: page.records.map((record) => new DataSubjectRequestDto(record)),
      total: page.total,
      totalpages: Math.max(1, Math.ceil(page.total / take)),
      unfiltered: page.total,
    });
  }

  @Post()
  @RequiresAdminPermission(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_DATA_SUBJECT_REQUEST_RECORDED, target: { from: AUDIT_TARGET.RESULT } })
  @ApiOperation({
    summary: 'Record a data-subject request once carried out, or correct a record',
    description:
      'One record stands per ticket and kind. The day the request arrived is read from its ticket, or, on a correction ' +
      'that keeps its ticket, from the record it corrects. Nothing recorded is ever changed or deleted before its six ' +
      'years: a correction is a new record. Recorded in the system audit log.',
  })
  @ApiObjectResponse(DataSubjectRequestDto, { status: 201, description: 'The record as written.' })
  @ApiResponse({
    status: 400,
    description:
      'A field is missing or unknown; the day carried out is before the ticket was sent or after today in Chișinău; or ' +
      'the categories do not fit the kind — none acted on, one kept where nothing is erased, none kept on an erasure, ' +
      'or one in both lists (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({ status: 404, description: 'No record kept has the id `corrects` names (problem type not-found).', content: PROBLEM })
  @ApiResponse({
    status: 409,
    description:
      'A record of this kind already stands for the ticket; the record to correct was already corrected; or the ' +
      'correction changes nothing (problem type conflict).',
    content: PROBLEM,
  })
  @ApiResponse(UNKNOWN_REFERENCE)
  async record(@Body() body: RecordDataSubjectRequestDto): Promise<DataSubjectRequestDto> {
    return new DataSubjectRequestDto(await this.records.record(body));
  }

  @Get(`erasures/:${REFERENCE}`)
  @RequiresAdminPermission(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE)
  @ApiOperation({
    summary: 'What erasing a ticket’s sender would do',
    description:
      'Whose data is meant is the ticket’s to say: the account that sent it, or the one registered at its address, or, ' +
      'with no account there, the address alone. Answers the categories that would go, the ones kept, and the ' +
      'organizations that hold the erasure back or would be left with nobody. Changes nothing; the read is logged.',
  })
  @ApiParam({ name: REFERENCE, example: 'SR-000197', description: 'The ticket the request came in.' })
  @ApiObjectResponse(RequesterErasurePreviewDto, { status: 200, description: 'What an erasure would do now.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({ status: 404, description: 'No support request on record has this reference (problem type not-found).', content: PROBLEM })
  async previewErasure(@Param(REFERENCE) reference: string): Promise<RequesterErasurePreviewDto> {
    return new RequesterErasurePreviewDto(await this.records.previewOf({ reference }));
  }

  @Post('erasures')
  @RequiresAdminPermission(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_ACCOUNT_DATA_ERASED, target: { from: AUDIT_TARGET.RESULT } })
  @ApiOperation({
    summary: 'Erase the account data of a ticket’s sender',
    description:
      'Erases the account with its memberships, sessions, preferences, notifications and accepted documents, and what ' +
      'names its address, and writes the request’s record with what was erased and what was kept, both or neither. The ' +
      'changes the person made stay attributed to an account that no longer exists. It cannot be undone. Recorded in ' +
      'the system audit log.',
  })
  @ApiObjectResponse(DataSubjectRequestDto, { status: 201, description: 'The record of the erasure, as written.' })
  @ApiResponse({ status: 400, description: 'The reference is missing or is not a ticket’s (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({
    status: 409,
    description:
      'The person is the only administrator of an organization with other members (problem type last-administrator), or ' +
      'an erasure is already on record for the ticket (problem type conflict). Nothing was erased.',
    content: PROBLEM,
  })
  @ApiResponse(UNKNOWN_REFERENCE)
  async erase(@Body() body: EraseRequesterDto): Promise<DataSubjectRequestDto> {
    return new DataSubjectRequestDto(await this.records.erase(body));
  }

  @Post('exports')
  @RequiresAdminPermission(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_MEMBER_DATA_EXPORTED, target: { from: AUDIT_TARGET.RESULT } })
  @ApiOperation({
    summary: 'Export the account data of a ticket’s sender',
    description:
      'Answers a portability request: the sender’s profile, memberships and the changes attributed to them, as a file ' +
      'for support to send to the account’s address. A change says when, in which organization, what kind of thing and ' +
      'whether it was added, changed or removed; what was typed is the organization’s and is not in it. Records the ' +
      'request as carried out today. Asked again, it makes the file again and records nothing new. The file is not ' +
      'kept; the read is logged, and each export is recorded in the system audit log.',
  })
  @ApiObjectResponse(MemberExportDto, { status: 201, description: 'The file, and the record standing for the request.' })
  @ApiResponse({ status: 400, description: 'The reference is missing or is not a ticket’s (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({
    status: 409,
    description:
      'No account sent the ticket and none is registered at its address, or the account is gone (problem type conflict). ' +
      'Nothing was recorded.',
    content: PROBLEM,
  })
  @ApiResponse(UNKNOWN_REFERENCE)
  async export(@Body() body: ExportMemberDataDto): Promise<MemberExportDto> {
    return new MemberExportDto(await this.records.export(body));
  }
}
