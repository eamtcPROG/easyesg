/**
 * Where a request's file is kept in object storage (task 237): under the id the request tier mints for it, so the row
 * and the object name each other with no column for the key. One spelling for the four that reach it — the upload, the
 * scan, the link and the purge.
 */
export const supportAttachmentKey = (attachmentId: string): string => `support-attachments/${attachmentId}`;
