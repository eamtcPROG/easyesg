import { forwardAttachmentFile } from '@/features/public/help/contact/handlers/attachment-file';

/**
 * `/mail/attachment/{token}` — the address support's mail links a request's file by (task 237; FR-212 AC-10).
 *
 * **Outside `[locale]` and outside the proxy's matcher**, as `/mail/unsubscribe/…` is: support opens it from a mailbox
 * with no session on the tenant application and no language in the path. `GET` only. A shell: the forwarding is
 * `features/public/help/contact/handlers/`.
 */
type Context = { params: Promise<{ token: string }> };

export async function GET(request: Request, { params }: Context) {
  const { token } = await params;
  return forwardAttachmentFile({ token, language: request.headers.get('accept-language') });
}
