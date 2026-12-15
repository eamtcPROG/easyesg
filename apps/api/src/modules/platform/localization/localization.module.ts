import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CONTENT_FALLBACK_REPORTER, CONTENT_FALLBACK_SETTLEMENT } from '@api/contracts/content-fallback.port';
import { DISCLOSURE_LABELS } from '@api/contracts/disclosure-label.port';
import { DERIVATION_INPUT_NAMES } from '@api/contracts/derivation-input-names.port';
import { COUNTRY_NAMES } from '@api/contracts/country-names.port';
import { ENTITY_FIELD_NAMES } from '@api/contracts/entity-field-names.port';
import { ELEMENT_PRECISION, PRESENTATION_PRECISION } from '@api/contracts/presentation-precision.port';
import { ContentFallbackStoreRepository } from '@api/infrastructure/persistence/platform/content-fallback-store.repository';
import { DisclosureLabelService } from './services/disclosure-label.service';
import { CONTENT_FALLBACK_STORE } from './interfaces/content-fallback-store.interface';
import { ContentFallbackQueue } from './services/content-fallback-queue.service';
import { CountryNamesService } from './services/country-names.service';
import { EntityFieldNamesService } from './services/entity-field-names.service';
import { DerivationInputNamesService } from './services/derivation-input-names.service';
import { PresentationPrecisionService } from './services/presentation-precision.service';

/**
 * `platform/localization` — FR-63, FR-64
 *
 * Locale registration, label resolution, per-key fallback logging into a review queue.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **Task 33.2 builds label resolution, and it is the whole of what exists here.** VSME element keys
 * resolve to wording from catalogues committed in `packages/i18n/catalogues/disclosure/<version>/`,
 * per taxonomy version (DR-4) and with each label's EFRAG standing attached (NFR-24, T-14, UX-47).
 * OQ-43 replaced FR-64's fallback queue for committed text with a build-time parity suite, which is
 * strictly stronger — a queue reports that a reader already saw the wrong language, and parity says
 * nobody will. What is left of FR-64 is the configuration-store half of OQ-43 — help-centre articles,
 * plan copy — and **since task 76 its queue is here** (§6.6; §12.5.6's task-76 row (5)):
 * `config.content_fallback`, which `platform/content` reports into and settles against what is
 * translated. **Request tier only** — readers meet gaps there and nowhere else, and the queue writes on
 * a timer the worker has no reason to run.
 *
 * **Registered in both modes**, like the taxonomy registry it labels. The worker renders exports
 * against a report's pinned version (DR-4), and a resolver available only to the HTTP tier would
 * make the export — the one artefact a bank reads — the one place an element key could not be named.
 *
 * **Since task 39.2 it also says how many places a computed figure is shown to** (`PRESENTATION_PRECISION`, over the
 * `presentation_precision` artefact; §12.5.6's task-39 row (5)) — a presentation concern beside the wording, registered in
 * both modes for the same reason: S-09 reads it on the HTTP tier, and the exports will on the worker. **Since task 46 the
 * same artefact's element places too** (`ELEMENT_PRECISION`, the one service's second face), which only the exports read.
 *
 * **Since task 210 the names of the fields a reporting entity's record answers** (`ENTITY_FIELD_NAMES`) — the IDNO, which
 * no taxonomy labels — beside the labels it stands in for, so a finding and a notice name it as they name a disclosure.
 * **Since task 254 the names of the derivation inputs** (`DERIVATION_INPUT_NAMES`), the words S-07 labels each box with,
 * for a finding a rule now raises on one.
 * **Since task 260 the names of countries** (`COUNTRY_NAMES`), the shared catalogue's, which the step read names a
 * country option with, so the PDF prints a country as S-07 shows it.
 * **Since task 252 its first route**, `GET /locales` (`LocalesController`, HTTP only): the offer `LOCALE_OFFER` answers,
 * read with no session by `apps/web`'s proxy and its language choices (§12.5.6's task-252 row (1)).
 */
const { mode } = configuration();

const fallbackQueue: Provider[] = [
  ContentFallbackQueue,
  { provide: CONTENT_FALLBACK_STORE, useClass: ContentFallbackStoreRepository },
  { provide: CONTENT_FALLBACK_REPORTER, useExisting: ContentFallbackQueue },
  { provide: CONTENT_FALLBACK_SETTLEMENT, useExisting: ContentFallbackQueue },
];

import { LOCALE_OFFER } from '@api/contracts/locale-offer.port';
import { LocaleOfferService } from './services/locale-offer.service';
import { LocalesController } from './controllers/locales.controller';

@Module({
  controllers: mode === APP_MODE.WORKER ? [] : [LocalesController],
  providers: [
    { provide: DISCLOSURE_LABELS, useClass: DisclosureLabelService },
    { provide: PRESENTATION_PRECISION, useClass: PresentationPrecisionService },
    { provide: ELEMENT_PRECISION, useExisting: PRESENTATION_PRECISION },
    { provide: ENTITY_FIELD_NAMES, useClass: EntityFieldNamesService },
    // Task 254 — the names of the values a computed figure is worked out from, for a finding on one.
    { provide: DERIVATION_INPUT_NAMES, useClass: DerivationInputNamesService },
    // Task 260 — what a country is called, by ISO code, for the step read's options.
    { provide: COUNTRY_NAMES, useClass: CountryNamesService },
    // Task 67.16 — the locales offered: built and registered.
    { provide: LOCALE_OFFER, useClass: LocaleOfferService },
    ...(mode === APP_MODE.WORKER ? [] : fallbackQueue),
  ],
  exports: [
    DISCLOSURE_LABELS,
    PRESENTATION_PRECISION,
    ELEMENT_PRECISION,
    ENTITY_FIELD_NAMES,
    DERIVATION_INPUT_NAMES,
    COUNTRY_NAMES,
    LOCALE_OFFER,
    ...(mode === APP_MODE.WORKER ? [] : [CONTENT_FALLBACK_REPORTER, CONTENT_FALLBACK_SETTLEMENT]),
  ],
})
export class LocalizationModule {}
