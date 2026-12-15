import { type FieldRead, NOT_AN_OBJECT, isRecord, readKey, readOrder, readText } from './content-payload';
import { type Localized, readLocalized } from './localized';
import { RELEASE_LABELLING, type TaxonomyLabelling } from './release-labelling';

/**
 * A help article (tasks 76, 229; UC-181; `architecture.md` §12.5.6's task-76 row (2) and task-229 row (1)). What does
 * not vary by language once — its topic, its place, the articles it names to read next, and since task 229 the
 * standard's modules it is about, the taxonomy version it was written for and that version's fields it is about — and
 * per locale a title, a summary, the module it belongs to as the reader is told it, and ordered sections. **A section's
 * body is a small Markdown subset** — paragraphs, lists, emphasis, links, and since task 229 a table, a quotation and a
 * warning — which `apps/web` renders with raw HTML off (task 77); S-33's *On this page* is the sections' headings, and
 * a disclosed section is one the reader opens (UX-17), named by a one-line summary on its row.
 *
 * **Task 229's four are optional**: this reader is the kind's publication rule, so a required field would leave every
 * revision published before it unreadable.
 */
export interface HelpArticleSection {
  readonly heading: string;
  readonly body: string;
  readonly disclosed: boolean;
  /** A disclosed section's one line on its row, or `null`; a section shown carries none. */
  readonly summary: string | null;
}

export interface HelpArticleText {
  readonly title: string;
  readonly summary: string;
  readonly module: string;
  readonly sections: readonly HelpArticleSection[];
}

export interface HelpArticle {
  /** The topic it is grouped under — a key, which the read does not require to be in force. */
  readonly topic: string;
  readonly order: number;
  /** The articles it names to read next, in order; one not in force is left out when it is read. */
  readonly related: readonly string[];
  /** The standard's modules it is about, as their codes — `B3`, `C1` — in the order given; none for a general article. */
  readonly modules: readonly string[];
  /** The taxonomy version it was written for, one the release labels, or `null`. */
  readonly taxonomyVersion: string | null;
  /** That version's fields it is about, as element keys the version's catalogue names; none where no version is named. */
  readonly fields: readonly string[];
  readonly text: Localized<HelpArticleText>;
}

/** The standard's structure: the Basic Module's eleven and the Comprehensive Module's nine. */
const STANDARD_MODULES: ReadonlySet<string> = new Set([
  ...Array.from({ length: 11 }, (_, index) => `B${index + 1}`),
  ...Array.from({ length: 9 }, (_, index) => `C${index + 1}`),
]);

/** An element key's shape — a capital, then letters and digits; the catalogue decides whether the version has it. */
const ELEMENT_KEY = /^[A-Z][A-Za-z0-9]*$/u;

const readSectionSummary = (value: Record<string, unknown>, disclosed: boolean): FieldRead<string | null> => {
  if (value.summary === undefined || value.summary === null) return { value: null };
  if (!disclosed) return { fault: 'has a summary, which only a disclosed section draws' };
  const summary = readText(value.summary);
  if ('fault' in summary) return { fault: `its summary ${summary.fault}` };
  if (/[\r\n]/u.test(summary.value)) return { fault: 'its summary is more than one line' };
  return summary;
};

const readSection = (value: unknown): FieldRead<HelpArticleSection> => {
  if (!isRecord(value)) return { fault: NOT_AN_OBJECT };
  const heading = readText(value.heading);
  if ('fault' in heading) return { fault: `its heading ${heading.fault}` };
  const body = readText(value.body);
  if ('fault' in body) return { fault: `its body ${body.fault}` };
  if (typeof value.disclosed !== 'boolean') return { fault: 'does not say whether it is disclosed' };
  const summary = readSectionSummary(value, value.disclosed);
  if ('fault' in summary) return summary;
  return { value: { heading: heading.value, body: body.value, disclosed: value.disclosed, summary: summary.value } };
};

const readArticleText = (block: unknown): FieldRead<HelpArticleText> => {
  if (!isRecord(block)) return { fault: NOT_AN_OBJECT };
  const title = readText(block.title);
  if ('fault' in title) return { fault: `its title ${title.fault}` };
  const summary = readText(block.summary);
  if ('fault' in summary) return { fault: `its summary ${summary.fault}` };
  const module = readText(block.module);
  if ('fault' in module) return { fault: `its module ${module.fault}` };
  if (!Array.isArray(block.sections) || block.sections.length === 0) return { fault: 'has no section' };
  const sections: HelpArticleSection[] = [];
  for (const [index, entry] of block.sections.entries()) {
    const section = readSection(entry);
    if ('fault' in section) return { fault: `its section ${index + 1} ${section.fault}` };
    sections.push(section.value);
  }
  return { value: { title: title.value, summary: summary.value, module: module.value, sections } };
};

const readRelated = (value: unknown): FieldRead<string[]> => {
  if (value === undefined) return { value: [] };
  if (!Array.isArray(value)) return { fault: 'is not a list' };
  const keys: string[] = [];
  for (const [index, entry] of value.entries()) {
    const key = readKey(entry);
    if ('fault' in key) return { fault: `entry ${index + 1} ${key.fault}` };
    keys.push(key.value);
  }
  return { value: keys };
};

/** A list of distinct strings each `accept` admits, empty where absent; `what` names an entry in the fault. */
const readCodes = (input: {
  readonly value: unknown;
  readonly accept: (entry: string) => boolean;
  readonly what: string;
}): FieldRead<string[]> => {
  if (input.value === undefined || input.value === null) return { value: [] };
  if (!Array.isArray(input.value)) return { fault: 'is not a list' };
  const codes: string[] = [];
  for (const [index, entry] of input.value.entries()) {
    if (typeof entry !== 'string' || !input.accept(entry)) return { fault: `entry ${index + 1} is not ${input.what}` };
    if (codes.includes(entry)) return { fault: `entry ${index + 1} repeats ${entry}` };
    codes.push(entry);
  }
  return { value: codes };
};

const readTaxonomyVersion = (value: unknown, labelling: TaxonomyLabelling): FieldRead<string | null> => {
  if (value === undefined || value === null) return { value: null };
  if (typeof value !== 'string' || !labelling.hasVersion(value)) return { fault: 'is not a version the release labels' };
  return { value };
};

const readArticle = (payload: unknown, labelling: TaxonomyLabelling): FieldRead<HelpArticle> => {
  if (!isRecord(payload)) return { fault: NOT_AN_OBJECT };
  const topic = readKey(payload.topic);
  if ('fault' in topic) return { fault: `its topic ${topic.fault}` };
  const order = readOrder(payload.order);
  if ('fault' in order) return { fault: `its order ${order.fault}` };
  const related = readRelated(payload.related);
  if ('fault' in related) return { fault: `its articles to read next: ${related.fault}` };
  const modules = readCodes({
    value: payload.modules,
    accept: (code) => STANDARD_MODULES.has(code),
    what: 'one of the standard’s modules, B1 … B11 or C1 … C9',
  });
  if ('fault' in modules) return { fault: `its modules: ${modules.fault}` };
  const taxonomyVersion = readTaxonomyVersion(payload.taxonomyVersion, labelling);
  if ('fault' in taxonomyVersion) return { fault: `its taxonomy version ${taxonomyVersion.fault}` };
  const version = taxonomyVersion.value;
  const fields = readCodes({
    value: payload.fields,
    accept: (key) => ELEMENT_KEY.test(key) && version !== null && labelling.hasField({ version, key }),
    what: version === null ? 'a field, since no taxonomy version is named' : `a field the ${version} taxonomy labels`,
  });
  if ('fault' in fields) return { fault: `its fields: ${fields.fault}` };
  const text = readLocalized({ value: payload.locales, readBlock: readArticleText });
  if ('fault' in text) return { fault: text.fault };
  return {
    value: {
      topic: topic.value,
      order: order.value,
      related: related.value,
      modules: modules.value,
      taxonomyVersion: version,
      fields: fields.value,
      text: text.value,
    },
  };
};

/** A payload read as an article, or `null` — read whole or not at all. */
export const readHelpArticle = (payload: unknown, labelling: TaxonomyLabelling = RELEASE_LABELLING): HelpArticle | null => {
  const read = readArticle(payload, labelling);
  return 'value' in read ? read.value : null;
};

/** Why the store refuses a payload of this kind, or `null` (`configuration-kind-rules.ts`), the seed loader included. */
export const helpArticleRefusal = (payload: unknown, labelling: TaxonomyLabelling = RELEASE_LABELLING): string | null => {
  const read = readArticle(payload, labelling);
  return 'fault' in read ? `a help article the reader would not read: ${read.fault}` : null;
};
