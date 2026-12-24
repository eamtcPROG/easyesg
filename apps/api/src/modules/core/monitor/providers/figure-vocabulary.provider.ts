import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { COUNTRY_NAMES, type CountryNames } from '@api/contracts/country-names.port';
import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import {
  ENUMERATION_TAXONOMY,
  TAXONOMY_REGISTRY,
  type TaxonomyElement,
  type TaxonomyRegistry,
} from '@api/contracts/taxonomy-registry.port';
import { NO_DIMENSION } from '@api/modules/core/disclosure/models/disclosure-value.model';
import { PUBLISHED_CLASSIFICATION_LOCALE } from '@api/modules/core/disclosure/constants/classification.constants';
import { isAdditive, isFigureKind } from '../domain/figure-column';
import type { FigureVocabulary } from '../interfaces/figure-vocabulary.interface';
import type { FigureColumn, OfferedColumn } from '../models/portfolio.model';

/**
 * `FIGURE_VOCABULARY` over the taxonomy registry and the labels (task 250.2; `architecture.md` §12.5.6's task-250 row
 * (4), (7)): **the taxonomy a new report pins today** — the newest adopted, never the newest registered (DR-4's
 * `pinFor`) — offers every numeric element at its default member, in the standard's order, each followed by the members
 * the monitor's copy holds of it, each with the units the element admits. An element the copy holds and today's version
 * lacks is not offered.
 *
 * **A member is worded as S-07 words it**: the platform's catalogue first, then the classification's own published
 * name in the reader's language or English, then a country's name, then the classification's code — never its key.
 */
@Injectable()
export class FigureVocabularyProvider implements FigureVocabulary {
  constructor(
    @Inject(TAXONOMY_REGISTRY) private readonly taxonomy: TaxonomyRegistry,
    @Inject(DISCLOSURE_LABELS) private readonly labels: DisclosureLabelResolver,
    @Inject(COUNTRY_NAMES) private readonly countries: CountryNames,
  ) {}

  columns(input: { readonly locale: Locale; readonly held: readonly FigureColumn[] }): readonly OfferedColumn[] {
    const pin = this.taxonomy.pinFor({});
    if (pin === null) return [];
    const at = { standard: pin.standard, version: pin.taxonomyVersion };
    const registered = this.taxonomy.taxonomy(at);
    const labels = this.labels.labels({ version: at.version, locale: input.locale });
    if (registered === null || labels === null) return [];
    const memberLabels = this.labels.memberLabels({ version: at.version, locale: input.locale }) ?? {};

    const memberWords = (element: TaxonomyElement, member: string): string | null => {
      const own = memberLabels[member]?.text;
      if (own !== undefined) return own;
      for (const key of element.axes) {
        const axis = this.taxonomy.axis({ ...at, key });
        const found = axis?.members.find((candidate) => candidate.key === member);
        if (axis === null || found === undefined) continue;
        const published = found.labels[input.locale] ?? found.labels[PUBLISHED_CLASSIFICATION_LOCALE];
        if (published !== undefined) return published;
        if (axis.memberTaxonomy === ENUMERATION_TAXONOMY.COUNTRY) {
          const country = this.countries.nameOf({ locale: input.locale, code: member });
          if (country !== null) return country;
        }
        return found.code;
      }
      return null;
    };

    return registered.elements.flatMap((element) => {
      const label = labels[element.key]?.text;
      if (!isFigureKind(element.kind) || label === undefined) return [];
      const additive = isAdditive(element);
      const { unitCodes, kind } = element;
      const members = input.held
        .filter((column) => column.element === element.key && column.member !== NO_DIMENSION)
        .flatMap((column) => {
          const memberLabel = memberWords(element, column.member);
          return memberLabel === null ? [] : [{ ...column, label, memberLabel, additive, kind, unitCodes }];
        });
      return [{ element: element.key, member: NO_DIMENSION, label, memberLabel: null, additive, kind, unitCodes }, ...members];
    });
  }
}
