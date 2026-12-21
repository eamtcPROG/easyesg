import { DEFAULT_PAGE_SIZE, toPageSize, type PageSize } from '@easyesg/ui';
import { RECORD_PAGE_PARAM, readRecordPage } from './record-page';

/** *Support access*'s address (task 289; UX-4, UX-141): a page of it and how many rows, the api's order its only one. */
export interface SupportAccessView {
  readonly page: number;
  readonly pageSize: PageSize;
}

const SIZE_PARAM = 'onpage';

export const readSupportAccessView = (
  params: Readonly<Record<string, string | string[] | undefined>>,
): SupportAccessView => {
  const size = params[SIZE_PARAM];
  return { page: readRecordPage(params), pageSize: toPageSize(Array.isArray(size) ? size[0] : size) };
};

/** The query for a view, omitting whatever is the default, so the bare address and the first page are one address. */
export const supportAccessViewQuery = (view: SupportAccessView): string => {
  const params = new URLSearchParams();
  if (view.page > 1) params.set(RECORD_PAGE_PARAM, String(view.page));
  if (view.pageSize !== DEFAULT_PAGE_SIZE) params.set(SIZE_PARAM, String(view.pageSize));
  return params.toString();
};
