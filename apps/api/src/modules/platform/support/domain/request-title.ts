/** How long a request's title may be before it is cut (task 239; §12.5.6's task-239 row (4)). */
export const SUPPORT_REQUEST_TITLE_MAX = 80;

const ELLIPSIS = '…';

/**
 * A request's title as its sender's list and A-22 show it (task 239; the owner's answer, §12.5.6's task-239 row (4)):
 * the question's first line that holds anything, its spaces made one, cut at 80 characters with an ellipsis — counted in
 * code points, so a cut never splits a character the way a UTF-16 slice can. Nothing new is asked of the sender.
 */
export const requestTitle = (question: string): string => {
  const line = question
    .split(/\r?\n/u)
    .map((part) => part.replace(/\s+/gu, ' ').trim())
    .find((part) => part !== '');
  const characters = [...(line ?? '')];
  if (characters.length <= SUPPORT_REQUEST_TITLE_MAX) return characters.join('');
  return `${characters
    .slice(0, SUPPORT_REQUEST_TITLE_MAX - 1)
    .join('')
    .trimEnd()}${ELLIPSIS}`;
};
