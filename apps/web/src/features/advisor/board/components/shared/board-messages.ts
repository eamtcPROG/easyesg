/**
 * S-42's namespace, declared once (task 118.3). **In `shared/` because more than one sibling reads it**: the loading
 * state, the heading, the list and its parts, and the states — and the route's title.
 */
export const BOARD_MESSAGES = 'advisor.board' as const;

/** The workbook's words, which the screen's column headers and validation words read too, so the two cannot differ. */
export const BOARD_SHARED_MESSAGES = 'clientBoard' as const;
