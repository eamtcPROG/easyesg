import { Injectable } from '@nestjs/common';
import { ReadSupportAttachment, type SupportAttachmentServed } from '../use-cases/read-support-attachment.use-case';

/**
 * Support's link to a request's file, from HTTP (task 237). Nothing ambient to resolve — the route is public and the
 * token is the credential — so it passes the token through; it is here so the controller calls a service, as every
 * controller does.
 */
@Injectable()
export class SupportAttachmentService {
  constructor(private readonly readAttachment: ReadSupportAttachment) {}

  read(input: { readonly token: string }): Promise<SupportAttachmentServed> {
    return this.readAttachment.execute(input);
  }
}
