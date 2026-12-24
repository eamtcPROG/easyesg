import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { DERIVATION_INPUT_NAMES, type DerivationInputNames } from '@api/contracts/derivation-input-names.port';
import { DERIVATION_INPUT_OWNERS, type DerivationInputOwners } from '@api/contracts/derivation-input-owners.port';
import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import { ENTITY_FIELD_MODULE, ENTITY_FIELD_NAMES, type EntityFieldNames } from '@api/contracts/entity-field-names.port';
import { ENUMERATION_TAXONOMY, TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { requestLocale } from '@api/infrastructure/persistence/request-context';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { ruleQuestions, type LabelledVersion } from '../domain/rule-questions';
import { RULE_WORDS, type RuleWords } from '../interfaces/rule-words.interface';
import type { RulesVocabulary, SectorSection } from '../models/rules-vocabulary.model';

const STANDARD = TAXONOMY_STANDARD.VSME;

/**
 * **Everything A-05's tables name, in the operator's language** (task 295; §12.5.6's task-295 row (3)) — read through
 * the ports the export and A-06 already name a disclosure by, so the console holds no copy of the standard and no key
 * reaches a person.
 *
 * **The sections of activity are the classification's own**, NACE Rev. 2.1 as EFRAG registers it and a report stores
 * it, named by its official translation — never by the national classifier of the same letters, whose earlier revision
 * calls *M* what this one calls *N* (the row's (9)).
 */
@Injectable()
export class RulesVocabularyService {
  constructor(
    @Inject(TAXONOMY_REGISTRY) private readonly taxonomy: TaxonomyRegistry,
    @Inject(DISCLOSURE_LABELS) private readonly labels: DisclosureLabelResolver,
    @Inject(ENTITY_FIELD_NAMES) private readonly entityFields: EntityFieldNames,
    @Inject(DERIVATION_INPUT_NAMES) private readonly inputNames: DerivationInputNames,
    @Inject(DERIVATION_INPUT_OWNERS) private readonly inputOwners: DerivationInputOwners,
    @Inject(RULE_WORDS) private readonly words: RuleWords,
  ) {}

  read(): RulesVocabulary {
    const locale = requestLocale();
    const versions = this.versions(locale);
    const { questions, memberLists } = ruleQuestions({
      versions,
      entityFields: this.entityFields.namesIn({ locale }),
      entityFieldModule: ENTITY_FIELD_MODULE,
      inputNames: this.inputNames.namesIn({ locale }),
      inputOwners: this.inputOwners.owners({ standard: STANDARD }),
    });
    const moduleKeys = [...new Set(versions.flatMap((version) => version.taxonomy.modules))];
    return {
      modules: moduleKeys.flatMap((key) => {
        const name = this.words.module({ locale, key });
        return name === null ? [] : [{ key, name }];
      }),
      questions,
      memberLists,
      sections: this.sections({ versions, locale }),
      sources: this.words.sources({ locale }),
      units: this.words.units({ locale }),
      messages: this.words.messages({ locale }),
    };
  }

  private versions(locale: Locale): readonly LabelledVersion[] {
    return this.taxonomy.registeredVersions({ standard: STANDARD }).flatMap((version): LabelledVersion[] => {
      const taxonomy = this.taxonomy.taxonomy({ standard: STANDARD, version });
      if (taxonomy === null) return [];
      const axes = new Set(taxonomy.elements.flatMap((element) => element.axes));
      return [
        {
          taxonomy,
          labels: this.labels.labels({ version, locale }) ?? {},
          memberLabels: this.labels.memberLabels({ version, locale }) ?? {},
          axes: new Map(
            [...axes].flatMap((key) => {
              const axis = this.taxonomy.axis({ standard: STANDARD, version, key });
              return axis === null ? [] : [[key, axis] as const];
            }),
          ),
        },
      ];
    });
  }

  /** The newest version's sections: a rule names one by letter, and every version registered carries the same revision. */
  private sections(input: { readonly versions: readonly LabelledVersion[]; readonly locale: Locale }): readonly SectorSection[] {
    const classification = input.versions
      .flatMap((version) => version.taxonomy.enumerations)
      .find((domain) => domain.taxonomy === ENUMERATION_TAXONOMY.NACE);
    return (classification?.members ?? []).flatMap((member) => {
      if (member.parent !== null || member.code === null) return [];
      // A section this release does not word keeps the classification's own published name, as a class does on S-07.
      const name = this.words.section({ locale: input.locale, code: member.code }) ?? member.labels[input.locale] ?? member.labels.en;
      return name === undefined ? [] : [{ key: `${ENUMERATION_TAXONOMY.NACE}:${member.key}`, code: member.code, name }];
    });
  }
}
