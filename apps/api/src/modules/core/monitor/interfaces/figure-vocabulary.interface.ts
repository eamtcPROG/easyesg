import type { Locale } from '@easyesg/i18n';
import type { FigureColumn, OfferedColumn } from '../models/portfolio.model';

/**
 * The columns S-48 may show, worded (task 250.2; FR-224 behaviour 1; `architecture.md` §12.5.6's task-250 row (4),
 * (7)): every numeric element of the taxonomy a new report pins today at its default member, then every element and
 * member the copy holds, each with its label and its member's in the reader's language, whether it adds up and the units
 * its element admits. The adapter reads the taxonomy registry and the labels; the core holds neither.
 */
export interface FigureVocabulary {
  columns(input: { readonly locale: Locale; readonly held: readonly FigureColumn[] }): readonly OfferedColumn[];
}

export const FIGURE_VOCABULARY = Symbol('FIGURE_VOCABULARY');
