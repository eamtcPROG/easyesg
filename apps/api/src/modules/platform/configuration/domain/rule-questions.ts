import type { DisclosureLabel } from '@easyesg/i18n';
import { derivationInputField } from '@easyesg/validation';
import {
  ENUMERATION_TAXONOMY,
  type RegisteredTaxonomy,
  type TaxonomyAxis,
  type TaxonomyElement,
} from '@api/contracts/taxonomy-registry.port';
import { qualifiedDomainOf } from '@api/modules/core/disclosure/domain/qualified-domain';
import type { MemberList, NamedMember, RuleQuestion } from '../models/rules-vocabulary.model';

/** A registered version of the standard with its labels in the operator's language, and the axes its elements name. */
export interface LabelledVersion {
  readonly taxonomy: RegisteredTaxonomy;
  readonly labels: Readonly<Record<string, DisclosureLabel>>;
  readonly memberLabels: Readonly<Record<string, DisclosureLabel>>;
  readonly axes: ReadonlyMap<string, TaxonomyAxis>;
}

/**
 * **Every question a rule may name, in the order the standard asks them** (task 295; §12.5.6's task-295 row (3)) — a
 * disclosure by its label in the newest registered version that holds it, with the values a figure is worked out from
 * after that figure, and the fields the entity's record answers first in their module.
 *
 * **Every registered version's, not the newest's alone**: a rule governs reports pinned to any of them (DR-4), so a
 * question withdrawn since still has a name in the rule that asks for it. One no version labels is left out, never
 * named by its key.
 *
 * Pure — the ports' answers in, the lists out — so the union and the order are a spec rather than a boot.
 */
export function ruleQuestions(input: {
  /** Newest first. */
  readonly versions: readonly LabelledVersion[];
  readonly entityFields: Readonly<Record<string, string>>;
  readonly entityFieldModule: string;
  /** The values figures are worked out from, by the key a rule names each with. */
  readonly inputNames: Readonly<Record<string, string>>;
  /** The disclosure each belongs to, by its own key. */
  readonly inputOwners: ReadonlyMap<string, string>;
}): { readonly questions: readonly RuleQuestion[]; readonly memberLists: readonly MemberList[] } {
  const questions = new Map<string, RuleQuestion>();
  const lists = new Map<string, MemberList>();
  const inputsOf = new Map<string, string[]>();
  for (const [key, owner] of input.inputOwners) inputsOf.set(owner, [...(inputsOf.get(owner) ?? []), key].sort());

  const outside = (question: { readonly key: string; readonly name: string; readonly module: string | null }) => {
    if (questions.has(question.key)) return;
    questions.set(question.key, { ...question, kind: null, rows: false, choices: null, breakdown: null, bySection: false });
  };
  for (const [key, name] of Object.entries(input.entityFields)) outside({ key, name, module: input.entityFieldModule });

  for (const version of input.versions) {
    for (const element of version.taxonomy.elements) {
      const name = version.labels[element.key]?.text;
      if (name === undefined || questions.has(element.key)) continue;
      const module = element.modules[0] ?? null;
      questions.set(element.key, { key: element.key, name, module, ...answered({ element, version, lists }) });
      for (const inputKey of inputsOf.get(element.key) ?? []) {
        const field = derivationInputField(inputKey);
        const inputName = input.inputNames[field];
        if (inputName !== undefined) outside({ key: field, name: inputName, module });
      }
    }
  }
  return { questions: [...questions.values()], memberLists: [...lists.values()] };
}

/** How a disclosure is answered, as far as a rule can name it; any list it draws on is added to `lists` once. */
function answered(input: {
  readonly element: TaxonomyElement;
  readonly version: LabelledVersion;
  readonly lists: Map<string, MemberList>;
}): Pick<RuleQuestion, 'kind' | 'rows' | 'choices' | 'breakdown' | 'bySection'> {
  const { element, version, lists } = input;
  const domainKey = qualifiedDomainOf(element);
  const domain = version.taxonomy.enumerations.find((candidate) => candidate.key === domainKey);
  const axes = element.axes.flatMap((key) => version.axes.get(key) ?? []);
  const list = (key: string, taxonomy: string, members: readonly { readonly key: string }[]): string | null => {
    // The standard's own members alone carry a label here: a country or a waste category is the classification's to
    // name, and no rule compares an answer with one.
    const named = members.flatMap((member): NamedMember[] => {
      const name = version.memberLabels[member.key]?.text;
      return name === undefined ? [] : [{ key: member.key, qualified: `${taxonomy}:${member.key}`, name }];
    });
    if (named.length === 0) return null;
    if (!lists.has(key)) lists.set(key, { key, members: named });
    return key;
  };
  const broken = axes.find((axis) => !axis.typed && axis.memberTaxonomy === null);
  return {
    kind: element.kind,
    rows: axes.some((axis) => axis.typed),
    choices: domain?.taxonomy === ENUMERATION_TAXONOMY.VSME ? list(domain.key, domain.taxonomy, domain.members) : null,
    breakdown: broken === undefined ? null : list(broken.key, ENUMERATION_TAXONOMY.VSME, broken.members),
    bySection: domain?.taxonomy === ENUMERATION_TAXONOMY.NACE,
  };
}
