import { Inject, Injectable } from '@nestjs/common';
import { commaSeparatedKeys } from '@api/contracts/types/comma-separated';
import { FIELD_CHANGE_COUNTS, type FieldChangeCounts } from '@api/contracts/field-change-counts.port';
import {
  ELEMENT_PRECISION,
  PRESENTATION_PRECISION,
  type ElementPrecision,
  type PresentationPrecision,
} from '@api/contracts/presentation-precision.port';

import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import { ItemsRefusedError } from '@api/app/filters/items-refused.error';
import { refusalWords } from '@api/app/filters/refusal-words';
import { requestContext, requestLocale } from '@api/infrastructure/persistence/request-context';
import { presentedPlaces } from '../domain/figure-precision';
import { wordRefusedValues } from '../domain/refused-value-words';
import type { DisclosureValue } from '../models/disclosure-value.model';
import type { WordedRefusedInput, WordedRefusedValue } from '../models/refused-write.model';
import type { DisclosureModuleSummary, PresentedDisclosureStep } from '../models/wizard-step.model';
import { ClearOutstandingNotice } from '../use-cases/clear-outstanding-notice.use-case';
import type { FieldStanding } from '../domain/field-standing';
import { FIELD_STANDINGS_LIMIT } from '../dto/field-standing.dto';
import { MeterSavedAnswers } from '../use-cases/meter-saved-answers.use-case';
import { ReadFieldStandings } from '../use-cases/read-field-standings.use-case';
import { ReadWizardStep } from '../use-cases/read-wizard-step.use-case';
import {
  WriteDerivationInputs,
  type DerivationInputWriteInput,
} from '../use-cases/write-derivation-inputs.use-case';
import { RemoveDisclosureRow, type RemoveDisclosureRowCommand } from '../use-cases/remove-disclosure-row.use-case';
import {
  WriteDisclosureValues,
  type DisclosureValueInput,
} from '../use-cases/write-disclosure-values.use-case';

/**
 * The Nest-aware seam over the wizard's use cases (task 89).
 *
 * **It resolves the locale, and the use case does not take it from a caller.** `apps/api/CLAUDE.md`
 * puts ambient request context here rather than in a framework-free use case, and the omission list
 * on the signature is the documentation of what this service supplies — the registration locale is
 * the worked example this follows.
 */
@Injectable()
export class WizardService {
  constructor(
    private readonly reads: ReadWizardStep,
    private readonly writes: WriteDisclosureValues,
    private readonly derivationWrites: WriteDerivationInputs,
    @Inject(PRESENTATION_PRECISION) private readonly precision: PresentationPrecision,
    private readonly clearance: ClearOutstandingNotice,
    @Inject(FIELD_CHANGE_COUNTS) private readonly changes: FieldChangeCounts,
    @Inject(ELEMENT_PRECISION) private readonly elementPrecision: ElementPrecision,
    @Inject(DISCLOSURE_LABELS) private readonly labels: DisclosureLabelResolver,
    private readonly savedAnswers: MeterSavedAnswers,
    private readonly standings: ReadFieldStandings,
    private readonly rowRemovals: RemoveDisclosureRow,
  ) {}

  modules(query: { readonly reportId: string }): Promise<readonly DisclosureModuleSummary[]> {
    // The list carries an applicability cause of its own since task 91.3, so it resolves the
    // request's locale exactly as `step` does — and falls back the same way, for the same reason.
    return this.reads.modules({ ...query, locale: requestLocale() });
  }

  /**
   * Where each element asked stands in the report (task 235), read in the request's language as the steps are. The
   * elements arrive as the query gave them, and are read here rather than in the controller (Stage 4's close review).
   */
  fieldStandings(query: { readonly reportId: string; readonly elements: unknown }): Promise<FieldStanding[]> {
    return this.standings.execute({
      reportId: query.reportId,
      elementKeys: commaSeparatedKeys({ raw: query.elements, max: FIELD_STANDINGS_LIMIT }),
      locale: requestLocale(),
    });
  }

  async step(query: { readonly reportId: string; readonly module: string }): Promise<PresentedDisclosureStep> {
    // Falls back to source rather than throwing: a step with unresolved wording is still an
    // answerable step, and refusing it would make a missing header fatal to the whole product.
    const step = await this.reads.step({ ...query, locale: requestLocale() });
    // Each stored field's count of changes, for its footer (task 84) — read after the step, which names the elements.
    const changeCounts = await this.changes.count({
      reportId: query.reportId,
      elementKeys: [...new Set(step.fields.map((field) => field.elementKey))],
    });
    // The places a computed or derived figure is shown to (task 39.3; §12.5.6's task-39 row (7)) — by unit for S-09's
    // figure, and since task 211 each field's own, chosen by the rule the PDF and the Excel export choose by, so the
    // wizard cannot disagree with them about a figure (§12.5.6's task-211 row (1)).
    const precision = { units: this.precision.places(), elements: this.elementPrecision.elementPlaces() };
    const fields = step.fields.map((field) => ({ ...field, places: presentedPlaces({ field, precision }) }));
    return { ...step, fields, precision: precision.units, changeCounts };
  }

  /**
   * The ordinary write, then — **on the same transaction** — FR-164's notice withdrawn if the write answered the last of
   * what it listed (task 51.2; 182/134), and the report's first value and its modules metered (tasks 62.4, 62.5). Three flows composed
   * here rather than one use case doing all: what a write admits is `WriteDisclosureValues`' rule, whether it cleared a
   * notice is `ClearOutstandingNotice`'s, and the events are `MeterSavedAnswers`'.
   *
   * **What it refused is worded here, in the request's language** (task 218; §12.5.6's task-218 row (a)), with each
   * field named by the version the report pins. **Where nothing was stored, the request is refused** — as its first
   * refusal, carrying them all — so a write that changed nothing is never a success.
   */
  async write(command: {
    readonly reportId: string;
    readonly values: readonly DisclosureValueInput[];
  }): Promise<{
    readonly stored: DisclosureValue[];
    readonly refused: WordedRefusedValue[];
    readonly recomputed: readonly DisclosureValue[];
  }> {
    const outcome = await this.writes.write(command);
    const locale = requestLocale();
    const at = { version: outcome.taxonomyVersion, locale };
    const refused = wordRefusedValues({
      refused: outcome.refused,
      labels: outcome.refused.length === 0 ? null : this.labels.labels(at),
      members: outcome.refused.length === 0 ? null : this.labels.memberLabels(at),
      words: (refusal) => refusalWords({ refusal, locale }),
    });
    const first = outcome.refused[0];
    if (outcome.stored.length === 0 && first !== undefined) {
      throw new ItemsRefusedError({ first: first.refusal, refused });
    }

    await this.clearNotice({ reportId: command.reportId, stored: outcome.stored });
    await this.meterSavedAnswers({ reportId: command.reportId, modules: outcome.storedModules });
    return { stored: outcome.stored, refused, recomputed: outcome.recomputed };
  }

  /**
   * A row taken out of a list (task 313). Not metered, unlike a write: it answers nothing, so it is no first value and
   * reaches no module. FR-164's notice is asked, since the row may have held the last field the run found missing.
   */
  async removeRow(command: RemoveDisclosureRowCommand): ReturnType<RemoveDisclosureRow['execute']> {
    const outcome = await this.rowRemovals.execute(command);
    await this.clearNotice({ reportId: command.reportId, stored: outcome.stored, rowRemoved: true });
    return outcome;
  }

  /** FR-164's notice, withdrawn where this write left nothing of what the last run listed (task 51.2). */
  private async clearNotice(input: {
    readonly reportId: string;
    readonly stored: readonly DisclosureValue[];
    readonly rowRemoved?: boolean;
  }): Promise<void> {
    const organizationId = requestContext()?.organizationId;
    // The tenant transaction has bound it before a controller runs; its absence is not a refusal to word.
    if (organizationId === undefined) throw new Error('A disclosure was written with no organization bound');
    await this.clearance.execute({
      reportId: input.reportId,
      organizationId,
      writtenElements: input.stored.map((value) => value.elementKey),
      rowRemoved: input.rowRemoved,
    });
  }

  /** The inputs a derived figure is computed from, by `write`'s rule for what it refuses (task 218). */
  async writeDerivationInputs(command: {
    readonly reportId: string;
    readonly inputs: readonly DerivationInputWriteInput[];
  }): Promise<{ readonly refused: WordedRefusedInput[]; readonly recomputed: readonly DisclosureValue[] }> {
    const outcome = await this.derivationWrites.write(command);
    const locale = requestLocale();
    const refused = outcome.refused.map(({ inputKey, refusal }) => ({ ...refusalWords({ refusal, locale }), inputKey }));
    const first = outcome.refused[0];
    if (refused.length === command.inputs.length && first !== undefined) {
      throw new ItemsRefusedError({ first: first.refusal, refused });
    }
    // An input stored, not only cleared: a clearing answers nothing, so it reaches no module and is no first value.
    if (outcome.storedModules.length > 0) {
      await this.meterSavedAnswers({ reportId: command.reportId, modules: outcome.storedModules });
    }
    return { refused, recomputed: outcome.recomputed };
  }

  /**
   * UC-83's first value saved and each module reached (tasks 62.4, 62.5; §12.5.6's task-62 row (1), task-69 row (2)) —
   * composed into both writes once they stored something, on their transaction. Every such write records them; the
   * stream keeps the first.
   */
  private meterSavedAnswers(input: { readonly reportId: string; readonly modules: readonly string[] }): Promise<void> {
    return this.savedAnswers.execute({ ...input, actorId: requestContext()?.actorId ?? null });
  }
}
