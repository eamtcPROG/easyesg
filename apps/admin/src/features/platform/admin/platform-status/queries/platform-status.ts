import { queryOptions } from '@tanstack/react-query';
import type {
  ApiOutcome,
  PlatformStatusPublication,
  PlatformStatusRecord,
  PublishPlatformStatusRequest,
} from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';

/**
 * A-24's read and its one write (task 233), through the realm's one client — A-21's shape. The outcome is the answer,
 * not a thrown error: a 403 is a state the section draws. **No poll** (UX-116): a publication invalidates the key, and
 * one made against a status a colleague has since changed is refused by the api whatever this cache holds.
 */
export const PLATFORM_STATUS_QUERY_KEY = ['admin', 'platform-status'] as const;

export const platformStatusQuery = () =>
  queryOptions({
    queryKey: PLATFORM_STATUS_QUERY_KEY,
    queryFn: () => api.get<PlatformStatusRecord>('/admin/platform-status'),
  });

/** The publication — a configuration revision the api records in the system audit log. */
export const publishPlatformStatus = (
  request: PublishPlatformStatusRequest,
): Promise<ApiOutcome<PlatformStatusPublication>> =>
  api.post<PublishPlatformStatusRequest, PlatformStatusPublication>('/admin/platform-status/publication', request);
