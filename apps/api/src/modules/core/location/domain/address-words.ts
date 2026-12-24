import { searchFolded, SOURCE_LOCALE } from '@easyesg/i18n';

/**
 * An address as words to compare (task 292): no capitals, no marks, and everything that is neither a letter, a digit nor
 * the bar of *80/3* a gap — so what was typed and what the map data holds are one address where a person would say so.
 */
export const addressWords = (text: string): string[] =>
  searchFolded({ text, locale: SOURCE_LOCALE })
    .split(/[^\p{L}\p{N}/]+/u)
    .filter((word) => word !== '');
