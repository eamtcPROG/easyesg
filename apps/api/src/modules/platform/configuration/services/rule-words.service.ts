import { Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { FINDING_MESSAGE_PART, findingMessagePartKey, type FindingMessagePart } from '@easyesg/validation';
import { committedFindingMessages, committedKeysBeneath } from '@api/app/messages/committed-catalogues';
import { translate } from '@api/app/messages/catalogue';
import type { RuleWords } from '../interfaces/rule-words.interface';
import type { NamedKey, RuleMessage } from '../models/rules-vocabulary.model';

/** Where each list is worded — the PDF's module names and the calculator's own words, so every screen says one name. */
const NODE = {
  MODULES: 'core.export.document.modules',
  SECTIONS: 'platform.rules.sections',
  SOURCES: 'core.calculator.words.sources',
  UNITS: 'core.calculator.words.units',
} as const;

/** The unit a result is stated in, which nothing is entered in. */
const RESULT_UNIT = 'tCO2e';

/** What a value a message quotes is shown as where there is no finding to quote it from. */
const GAP = '…';

/**
 * `RULE_WORDS` over the committed catalogues (task 295; OQ-43). **The lists are the catalogue's own leaves**, as the
 * derivation inputs' names are: which sources, units and messages the release can say is what the release says, and a
 * list here would be a second copy of it. A word some locale lacks is left out rather than shown as a key (UX-97).
 */
@Injectable()
export class RuleWordsService implements RuleWords {
  module(query: { readonly locale: Locale; readonly key: string }): string | null {
    return translate(query.locale, `${NODE.MODULES}.${query.key}`) ?? null;
  }

  section(query: { readonly locale: Locale; readonly code: string }): string | null {
    return translate(query.locale, `${NODE.SECTIONS}.${query.code}`) ?? null;
  }

  sources(query: { readonly locale: Locale }): readonly NamedKey[] {
    return named(query.locale, NODE.SOURCES);
  }

  units(query: { readonly locale: Locale }): readonly NamedKey[] {
    return named(query.locale, NODE.UNITS).filter((unit) => unit.key !== RESULT_UNIT);
  }

  messages(query: { readonly locale: Locale }): readonly RuleMessage[] {
    return committedFindingMessages().map((message) => {
      const gaps = Object.fromEntries(message.quotes.map((name) => [name, GAP]));
      const part = (which: FindingMessagePart) =>
        translate(query.locale, findingMessagePartKey({ message: message.key, part: which }), gaps) ?? '';
      return {
        ...message,
        happened: part(FINDING_MESSAGE_PART.HAPPENED),
        consequence: part(FINDING_MESSAGE_PART.CONSEQUENCE),
        action: part(FINDING_MESSAGE_PART.ACTION),
      };
    });
  }
}

const named = (locale: Locale, node: string): readonly NamedKey[] =>
  committedKeysBeneath(node).flatMap((key) => {
    const name = translate(locale, `${node}.${key}`);
    return name === undefined ? [] : [{ key, name }];
  });
