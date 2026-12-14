import { queryOptions } from '@tanstack/react-query';
import type { AdoptionMetrics } from '@easyesg/contracts';
import { env } from '~/lib/env';
import { api } from '~/realm/api/api-client';
import { metricsQueryString, type MetricsSearch } from '../tools/metrics-search';

/** A-06's read for an address (task 69) — keyed by the filters, so each view is its own cache entry. */
export const adoptionMetricsQuery = (search: MetricsSearch) =>
  queryOptions({
    queryKey: ['admin', 'metrics', metricsQueryString(search)] as const,
    queryFn: () => api.get<AdoptionMetrics>(`/admin/metrics${metricsQueryString(search)}`),
  });

/**
 * Where the CSV of the same view is downloaded from (UC-84; 182/56) — a plain link, which carries the session's cookie
 * as the api client does; the api answers it as an attachment and records the export.
 */
export const adoptionMetricsExportUrl = (search: MetricsSearch): string =>
  `${env.apiBaseUrl}/admin/metrics/export${metricsQueryString(search)}`;
