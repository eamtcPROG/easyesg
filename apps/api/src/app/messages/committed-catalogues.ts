import { LOCALES, SOURCE_LOCALE, leafKeys, type Locale, type MessageCatalogue } from '@easyesg/i18n';
import { FINDING_MESSAGE_PART, FINDING_MESSAGE_PARTS, findingMessagePartKey, wordsFindingMessage } from '@easyesg/validation';
import en from '@easyesg/i18n/catalogues/en.json';
import ro from '@easyesg/i18n/catalogues/ro.json';
import ru from '@easyesg/i18n/catalogues/ru.json';

/**
 * The committed message catalogues, one per registered locale (OQ-43) — the release's own wording, as data.
 *
 * **Read here without the ICU engine**, which is what `catalogue.ts` builds over the same map: a question about which
 * keys a release words is asked where no engine was started — the seed loader publishes a validation rule set
 * through the configuration store's kind rule, and starts no catalogue (task 41.1).
 */
export const COMMITTED_CATALOGUES: Readonly<Record<Locale, MessageCatalogue>> = { ro, en, ru };

const leaves: ReadonlyMap<Locale, ReadonlySet<string>> = new Map(
  LOCALES.map((locale) => [locale, new Set(leafKeys(COMMITTED_CATALOGUES[locale]))]),
);

/**
 * Is `message` worded as a finding in every registered locale — **the three parts NFR-79 asks of it, each a leaf beneath
 * the key, and nothing else** (task 42; §12.5.6's task-42 row (2))? A rule names the node, never a part, and the
 * browser renders the three in order, so a key holding one sentence, or missing a part, is the gap this refuses: a
 * missing leaf renders nothing at runtime (UX-97), which publication is the last place to see (FR-73 item 8, 182/51).
 * A leaf holding a blank is not asked about here, because `packages/i18n`'s parity suite refuses one in every committed
 * catalogue (`blankKeys`).
 */
export const isWordedAsFindingInEveryLocale = (message: string): boolean =>
  LOCALES.every((locale) => wordsFindingMessage({ leaves: leaves.get(locale) ?? new Set(), message }));

/** A finding's message as the release holds it: its key, the values it quotes, and the languages it is written in. */
export interface CommittedFindingMessage {
  readonly key: string;
  /** The names of the values its three parts leave a place for, `parts` and `total` among them. */
  readonly quotes: readonly string[];
  readonly locales: readonly Locale[];
}

/** An ICU argument's name — plain or formatted, `{total}` and `{count, plural, …}` alike. */
const ARGUMENT = /\{\s*(\w+)/gu;

/**
 * **Every message a validation rule may name** (task 295) — each key the source locale words as a finding, in the
 * catalogue's order. A-05 offers these and no others, since a message is written with the release (OQ-43) and a rule
 * whose message some locale lacks is refused at publication; `locales` is what the operator reads that refusal from
 * before asking.
 */
export const committedFindingMessages = (): readonly CommittedFindingMessage[] => {
  const suffix = `.${FINDING_MESSAGE_PART.HAPPENED}`;
  const source = leafKeys(COMMITTED_CATALOGUES[SOURCE_LOCALE]);
  const worded = (locale: Locale, message: string) => wordsFindingMessage({ leaves: leaves.get(locale) ?? new Set(), message });
  return source
    .filter((leaf) => leaf.endsWith(suffix))
    .map((leaf) => leaf.slice(0, -suffix.length))
    .filter((key) => worded(SOURCE_LOCALE, key))
    .map((key) => ({
      key,
      quotes: [
        ...new Set(
          FINDING_MESSAGE_PARTS.flatMap((part) =>
            [...sourceText(findingMessagePartKey({ message: key, part })).matchAll(ARGUMENT)].map(([, name]) => name),
          ),
        ),
      ],
      locales: LOCALES.filter((locale) => worded(locale, key)),
    }));
};

/** The keys one step beneath a node of the source catalogue, in its order — a list the release words, as data. */
export const committedKeysBeneath = (node: string): readonly string[] => {
  const prefix = `${node}.`;
  return leafKeys(COMMITTED_CATALOGUES[SOURCE_LOCALE])
    .filter((leaf) => leaf.startsWith(prefix) && !leaf.slice(prefix.length).includes('.'))
    .map((leaf) => leaf.slice(prefix.length));
};

const sourceText = (leaf: string): string => {
  const found = leaf
    .split('.')
    .reduce<unknown>((node, step) => (node as Record<string, unknown> | undefined)?.[step], COMMITTED_CATALOGUES[SOURCE_LOCALE]);
  return typeof found === 'string' ? found : '';
};
