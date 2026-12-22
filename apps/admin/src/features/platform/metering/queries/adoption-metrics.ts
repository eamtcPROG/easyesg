import { queryOptions } from '@tanstack/react-query';
import type { AdoptionMetrics } from '@easyesg/contracts';
import { env } from '~/lib/env';
import { api } from '~/realm/api/api-client';
import { RECORDED_READ } from '~/realm/queries/recorded-read';
import { metricsQueryString, type MetricsFilters } from '../tools/metrics-search';

/**
 * A-06's read for a period and a segment (task 69) — keyed by the filters and by nothing else of the address, so each period and segment is
 * its own cache entry and the screen's two views share one. Its figures count across organizations, so each read is
 * logged and the window's return makes none (task 278.1).
 */
export const adoptionMetricsQuery = (filters: MetricsFilters) =>
  queryOptions({
    queryKey: ['admin', 'metrics', metricsQueryString(filters)] as const,
    queryFn: () => api.get<AdoptionMetrics>(`/admin/metrics${metricsQueryString(filters)}`),
    ...RECORDED_READ,
  });

/**
 * Where the CSV of the same view is downloaded from (UC-84; 182/56) — a plain link, which carries the session's cookie
 * as the api client does; the api answers it as an attachment and records the export.
 */
export const adoptionMetricsExportUrl = (filters: MetricsFilters): string =>
  `${env.apiBaseUrl}/admin/metrics/export${metricsQueryString(filters)}`;
