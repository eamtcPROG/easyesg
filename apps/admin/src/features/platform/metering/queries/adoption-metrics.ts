import { queryOptions } from '@tanstack/react-query';
import type { AdoptionMetrics } from '@easyesg/contracts';
import { env } from '~/lib/env';
import { api } from '~/realm/api/api-client';
import { RECORDED_READ } from '~/realm/queries/recorded-read';
import { metricsQueryString, type MetricsSearch } from '../tools/metrics-search';

/**
 * A-06's read for an address (task 69) — keyed by the filters, so each view is its own cache entry. Its figures count across
 * organizations, so each read is logged and the window's return makes none (task 278.1).
 */
export const adoptionMetricsQuery = (search: MetricsSearch) =>
  queryOptions({
    queryKey: ['admin', 'metrics', metricsQueryString(search)] as const,
    queryFn: () => api.get<AdoptionMetrics>(`/admin/metrics${metricsQueryString(search)}`),
    ...RECORDED_READ,
  });

/**
 * Where the CSV of the same view is downloaded from (UC-84; 182/56) — a plain link, which carries the session's cookie
 * as the api client does; the api answers it as an attachment and records the export.
 */
export const adoptionMetricsExportUrl = (search: MetricsSearch): string =>
  `${env.apiBaseUrl}/admin/metrics/export${metricsQueryString(search)}`;
