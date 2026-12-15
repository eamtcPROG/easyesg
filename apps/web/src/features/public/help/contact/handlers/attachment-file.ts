import { NextResponse } from 'next/server';
import { env } from '@/lib/env';

/**
 * A request's file, opened by support from its mail (task 237; FR-212 AC-10; `architecture.md` §12.5.6's task-237 row
 * (3)): `/mail/attachment/{token}` forwarded to the api's `/support/attachments/{token}`, with no session — support's
 * mailbox holds none on the tenant application, and the signed token is the whole of what the link may open.
 *
 * **Nothing of the request travels but its language**, which a refusal is worded in — no cookie, no bearer. The body is
 * handed over as the stream it arrived as, parsed by nobody, with the headers that make it a file to save and keep it
 * out of every cache; a refusal, the api's problem document, passes as the api answered it.
 */
const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'content-disposition',
  'content-language',
  'cache-control',
  'x-content-type-options',
  'x-correlation-id',
];

export async function forwardAttachmentFile(input: { readonly token: string; readonly language: string | null }): Promise<Response> {
  const headers = new Headers();
  if (input.language !== null) headers.set('accept-language', input.language);

  let upstream: Response;
  try {
    upstream = await fetch(`${new URL(env.apiBaseUrl).origin}/api/v1/support/attachments/${encodeURIComponent(input.token)}`, {
      headers,
      cache: 'no-store',
    });
  } catch {
    // `about:blank`, as the pass-through answers an api it cannot reach: the status is the whole story.
    return NextResponse.json(
      { type: 'about:blank', status: 503 },
      { status: 503, headers: { 'content-type': 'application/problem+json' } },
    );
  }

  const forwarded = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) forwarded.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: forwarded });
}
