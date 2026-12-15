import { cache } from 'react';
import type { PlatformStatus } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { api } from '@/server/api/api-client';

/**
 * The platform's status an operator published on A-24, read with no session (task 233; `GET /platform-status`;
 * `architecture.md` §12.5.6's task-233 row (5)) — S-32's *Platform status*, its message in the language asked or in
 * Romanian. `cache()`d per request, so a page reads it once.
 */
export const readPlatformStatus = cache((locale: Locale) =>
  api.get<PlatformStatus>(`/platform-status?locale=${locale}`),
);
