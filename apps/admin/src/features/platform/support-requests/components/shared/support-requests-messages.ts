/**
 * The message namespaces of A-22's two views (tasks 239, 196), each declared once. **In `components/shared/` on one test:
 * is it read by more than one sibling?** The requests read the first, the records and the form the second, and the three
 * states both views draw take either.
 */
export const SUPPORT_REQUESTS_MESSAGES = 'platform.supportRequests';

export const DATA_REQUESTS_MESSAGES = 'platform.dataRequests';

export type SupportViewMessages = typeof SUPPORT_REQUESTS_MESSAGES | typeof DATA_REQUESTS_MESSAGES;
