import type { NextRequest } from 'next/server';
import { forwardHelpDownload } from '@/features/public/help/centre/handlers/download-file';

/**
 * `/api/v1/content/help/downloads/{key}/file` — a help download's file, saved from S-32 by a visitor or a member (task
 * 234). **More specific than `api/[...path]`, so it is the one that answers this address**, with no session: the
 * pass-through would refuse a visitor. `GET` only. A shell: the forwarding is `features/public/help/centre/handlers/`.
 */
export function GET(request: NextRequest) {
  return forwardHelpDownload(request);
}
