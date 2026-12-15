import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';

/**
 * A help download's file, forwarded with no session (task 234; `architecture.md` §12.5.6's task-234 row (3)) — what a
 * visitor saves from S-32 as well as a member, which the token-attaching pass-through refuses to a caller holding none.
 *
 * **It forwards one route and one method**: the path the browser asked for, which mirrors the api's exactly, with its
 * query, and nothing of the request but the language a problem is worded in — no cookie, no bearer, so it reaches
 * nothing a visitor may not. The body is handed over as the stream it arrived as, parsed by nobody, and the headers
 * that make it a file to save travel with it: its type and length, its name, how long it may be kept, and its digest.
 */
const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'content-disposition',
  'content-language',
  'cache-control',
  'etag',
  'x-content-type-options',
  'x-correlation-id',
];

export async function forwardHelpDownload(request: NextRequest): Promise<Response> {
  const { pathname, search } = request.nextUrl;
  const headers = new Headers();
  const language = request.headers.get('accept-language');
  if (language !== null) headers.set('accept-language', language);

  let upstream: Response;
  try {
    upstream = await fetch(`${new URL(env.apiBaseUrl).origin}${pathname}${search}`, { headers, cache: 'no-store' });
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
