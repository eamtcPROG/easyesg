import type { Locale } from '@easyesg/i18n';
import type { NamedKey, RuleMessage } from '../models/rules-vocabulary.model';

/**
 * What the release words for A-05 (task 295; OQ-43), in one language — the lists an operator chooses from, since a rule
 * can only name what the product can say. Narrow on purpose: the standard's own labels come through
 * `DISCLOSURE_LABELS`, and nothing here answers for them.
 */
export interface RuleWords {
  /** A reporting module's name; null for one the release does not word. */
  module(query: { readonly locale: Locale; readonly key: string }): string | null;
  /** A section of the economic classification, by its letter; null for a letter the release does not word. */
  section(query: { readonly locale: Locale; readonly code: string }): string | null;
  /** The energy sources the calculator names, in its order. */
  sources(query: { readonly locale: Locale }): readonly NamedKey[];
  /** The units it names, in its order. */
  units(query: { readonly locale: Locale }): readonly NamedKey[];
  /** The messages a validation rule may name. */
  messages(query: { readonly locale: Locale }): readonly RuleMessage[];
}

export const RULE_WORDS = Symbol('RULE_WORDS');
