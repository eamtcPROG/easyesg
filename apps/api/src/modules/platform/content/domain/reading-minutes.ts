import type { HelpArticleText } from './help-article';

/** A reader's pace, in words a minute (`architecture.md` §12.5.6's task-227 row (6)). */
export const WORDS_A_MINUTE = 200;

/**
 * A word: letters and digits, joined by an apostrophe or a hyphen — so *don't*, *floor-area* and *B3* are one each, and
 * a Markdown mark (`**`, `|`, `>`, `- `, `[!WARNING]`'s brackets) is none.
 */
const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

const wordsIn = (text: string): number => text.match(WORD)?.length ?? 0;

/**
 * An article's reading time in one language (task 229; `architecture.md` §12.5.6's task-229 row (2)): **its words at 200
 * a minute, rounded up, and never less than one** — the summary, every section's heading, body and summary, disclosed
 * sections included, since *Save as PDF* prints them and a reader who opens them reads them. The title is not counted:
 * it is what the reader already read to arrive.
 */
export const readingMinutes = (text: HelpArticleText): number => {
  const words =
    wordsIn(text.summary) +
    text.sections.reduce(
      (total, section) => total + wordsIn(section.heading) + wordsIn(section.body) + wordsIn(section.summary ?? ''),
      0,
    );
  return Math.max(1, Math.ceil(words / WORDS_A_MINUTE));
};
