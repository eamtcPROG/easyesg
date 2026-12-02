import { Controller, Get, Header, Param, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SUPPORT_ATTACHMENT_MEDIA_TYPE } from '@easyesg/validation';
import { Public } from '@api/app/decorators/public.decorator';
import { SupportAttachmentService } from '../services/support-attachment.service';

/**
 * `/api/v1/support/attachments/{token}` — support opens a request's file from its mail (task 237; FR-212 AC-10;
 * `architecture.md` §12.5.6's task-237 row (3)), through the web's `/mail/attachment/{token}`.
 *
 * **Public, and the token is why that is safe**: support's mailbox holds no session on the tenant application, and the
 * signed token names one file and seven days and nothing else. **Kept by nobody between**: the bytes are a reader's,
 * so no cache may hold them, and they are served as the kind the upload was judged to be, never sniffed.
 */
@ApiTags('support')
@Controller('support/attachments')
@Public()
export class SupportAttachmentsController {
  constructor(private readonly attachments: SupportAttachmentService) {}

  @Get(':token')
  @ApiOperation({
    summary: 'A file a request to support carried',
    description:
      'Task 237. The file a member attached, as the link in support’s mail names it — answered as itself, not inside ' +
      'the response envelope, saved under the name the member gave it. The link works for seven days, and only for a ' +
      'file the malware scan found clean.',
  })
  @ApiParam({ name: 'token', description: 'The signed token from the link in support’s mail.' })
  @ApiProduces(...Object.values(SUPPORT_ATTACHMENT_MEDIA_TYPE))
  @ApiResponse({ status: 200, description: 'The file.' })
  @ApiResponse({
    status: 404,
    description:
      'The link was not issued by this platform, has expired, or names a file that was refused, not checked or is no ' +
      'longer kept (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async file(@Param('token') token: string): Promise<StreamableFile> {
    const file = await this.attachments.read({ token });
    return new StreamableFile(file.body, { type: file.mediaType, disposition: file.disposition, length: file.body.length });
  }
}
