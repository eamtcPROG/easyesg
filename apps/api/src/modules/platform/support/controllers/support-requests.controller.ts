import { Body, Controller, Post, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SUPPORT_ATTACHMENT_MAX_BYTES, SUPPORT_ATTACHMENT_MAX_FILES } from '@easyesg/validation';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { AdmitsVisitor } from '@api/modules/identity/session/decorators/admits-visitor.decorator';
import { SubmitSupportRequestDto, SupportRequestReceiptDto } from '../dto/support-request.dto';
import { SupportRequestService } from '../services/support-request.service';

/** The field a request's files travel in, as S-34 names it. */
const ATTACHMENTS_FIELD = 'attachments';

/** What the controller reads of a file the multipart parser held in memory — its name and its bytes. */
interface UploadedAttachment {
  readonly originalname: string;
  readonly buffer: Buffer;
}

/**
 * `/api/v1/support/requests` — UC-182, a request to support (task 77; FR-212; `architecture.md` §12.5.6's task-77 row).
 *
 * **`@AdmitsVisitor`, not `@Public()`**: a visitor writes with no session, and a signed-in reader's request names their
 * account and organization, so the route must read a bearer when one comes — the cookie banner's reason (task 223).
 *
 * **Rationed per sender in the use case** (row (6)), not by the address a request came from, which is the web
 * server's for every reader and the proxy's until task 71. **No entitlement key**: a visitor has no organization.
 *
 * **JSON, or multipart with a member's files** (task 237; §12.5.6's task-237 row (4), (8)): the parser holds at most
 * five files of 20 MB each in memory, and refuses past those before the use case sees anything; the use case bounds
 * the set at 20 MB together and judges each file's kind by its bytes. A name is read as UTF-8, as browsers send it.
 */
@ApiTags('support')
@Controller('support/requests')
@AdmitsVisitor()
export class SupportRequestsController {
  constructor(private readonly requests: SupportRequestService) {}

  @Post()
  @UseInterceptors(
    FilesInterceptor(ATTACHMENTS_FIELD, SUPPORT_ATTACHMENT_MAX_FILES, {
      limits: { files: SUPPORT_ATTACHMENT_MAX_FILES, fileSize: SUPPORT_ATTACHMENT_MAX_BYTES },
      defParamCharset: 'utf8',
    }),
  )
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({
    summary: 'Write to support',
    description:
      'UC-182. The question is recorded with a reference the reader quotes, and delivered to the support address; ' +
      'support replies by email, quoting the reference, and the sender is mailed a copy. A signed-in reader is not ' +
      'asked their name or address — the account’s, the active organization’s name and their role there travel with ' +
      'the request, with the report a member names, its taxonomy version and factor set. A visitor gives both. Every ' +
      'request carries the interface’s language and the browser. A member may attach up to five files, 20 MB ' +
      'together — PDFs, images and spreadsheets — sent as multipart; they are scanned for malware before support ' +
      'is mailed, and support’s mail links each clean one.',
  })
  @ApiObjectResponse(SupportRequestReceiptDto, { status: 201, description: 'The request as recorded: its reference.' })
  @ApiResponse({
    status: 400,
    description:
      'A field missing or over its length, a visitor who gave no name or address or attached a file, more than five ' +
      'files, or a file that is not a PDF, an image or a spreadsheet (validation-failed).',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 404,
    description: 'A report the active organization does not hold (not-found); nothing was recorded.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 413,
    description: 'Files past 20 MB together (payload-too-large); nothing was recorded.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 429,
    description: 'A sixth request from one sender within fifteen minutes (rate-limited); nothing was recorded.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 503,
    description: 'No support address is in force (support-channel-unavailable); nothing was recorded.',
    content: { 'application/problem+json': {} },
  })
  async submit(
    @Body() body: SubmitSupportRequestDto,
    @UploadedFiles() files: readonly UploadedAttachment[] | undefined,
  ): Promise<SupportRequestReceiptDto> {
    return new SupportRequestReceiptDto(
      await this.requests.submit({
        topic: body.topic,
        question: body.question,
        replyLocale: body.replyLocale,
        moduleKey: body.module ?? null,
        reportId: body.reportId ?? null,
        grantSupportAccess: body.grantSupportAccess ?? false,
        browser: body.browser ?? null,
        attachments: (files ?? []).map((file) => ({ name: file.originalname, body: file.buffer })),
        visitor: {
          ...(body.name === undefined ? {} : { name: body.name }),
          ...(body.email === undefined ? {} : { email: body.email }),
        },
      }),
    );
  }
}
