'use client';

import {
  DISCLOSURE_STATE,
  isCalculatorFigure,
  type DisclosureField as DisclosureFieldShape,
  type DisclosureState,
} from '@easyesg/contracts';
import {
  Button,
  BUTTON_VARIANT,
  DisclosureField,
  FIELD_TONE,
  SAVE_STATE,
  UnitLabel,
  type FieldTone,
  type SaveState,
} from '@easyesg/ui';
import { Pencil, Undo2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { memo } from 'react';
import { syncStateOf, writeKey } from '../../../tools/autosave-state';
import { fieldAnchor } from '@/lib/field-href';
import { entityRoute } from '@/lib/routes';
import { answerWords } from '../../../tools/answer-words';
import { priorDraftOf, type PriorValue } from '../../../tools/comparatives';
import { unitWords } from '@/lib/unit-words';
import { markerFor } from '../../../tools/field-marker';
import { TONE_OF_STATE } from '../../../tools/field-tone';
import { DRAWN_AS, drawnAs, isEmissionTile } from '../../../tools/drawn-as';
import { relativeChange } from '../../../tools/relative-change';
import { isRowTotal } from '../../../tools/worked-out';
import {
  confirmedWrite,
  notAvailableWrite,
  resumeWrite,
  storedDraftOf,
  unitOf,
  withCommitted,
  writeFor,
} from '../../../tools/values';
import { HISTORY_SUBJECT } from '@/client/history/history-subject';
import { HistoryLink } from '@/features/history/components/trigger/history-link';
import { useAutosaveActions, useAutosaveSelector } from '../../providers/autosave-context';
import { useFieldFindings } from '../../providers/validation-context';
import { EntityFieldLink } from '../../shared/entity-field-link';
import { NotAvailableDeclaration } from '../controls/not-available';
import { FIELD_MESSAGES } from '../shared/step-messages';
import styles from '../styles/step.module.css';
import { CarriedNote } from './carried-note';
import { FieldAnswer } from './field-answer';
import { FieldUnit } from './field-unit';
import { DerivedFromNote } from './derived-from-note';
import { FindingMessages } from './finding-messages';

/**
 * One field of a step: §6.2's anatomy, its control, and — since task 91.4 — its unit.
 *
 * **A component rather than the closure this was, because a field now holds state of its own.**
 * UX-14's chosen unit is the reporter's answer and is not stored until a value is (the rule
 * `blankRow` states for an added row: *the store learns of it when a value does*), so it lives here
 * — and a `useState` cannot be called from inside a `.map`.
 *
 * **One `useState`, deliberately, and the reducer rule is why it is not more.** The unit is a single
 * value nothing else moves with: the control below owns the draft, this owns the unit, and the two
 * meet only in the write. `null` means *the reporter has not chosen*, which is different from a
 * stored `unitCode` and different again from the taxonomy's first admitted code — three sources
 * with a precedence rather than three states.
 */
export const StepField = memo(function StepField({
  reportId,
  entityId,
  served,
  named,
  saidAbove,
  figures,
  readOnly,
  chosenUnit,
  onChooseUnit,
  prior,
  onStep,
}: {
  /** The report the field is of — what its change history is addressed by (task 84). */
  readonly reportId: string;
  /** The entity it reports on, whose record gave some of B1's answers and is where they are changed for good. */
  readonly entityId: string;
  readonly served: DisclosureFieldShape;
  readonly named?: string | null;
  /** The id of the help the group around it says once for all its parts (task 290), or `null` where the field says its own. */
  readonly saidAbove: string | null;
  /** The step's figures as it was read, by the write queue's key — what a sum says it added. */
  readonly figures: ReadonlyMap<string, string | null>;
  readonly readOnly: boolean;
  /** The unit this field's ELEMENT is answered in, where the reporter has chosen one. */
  readonly chosenUnit: string | null;
  /**
   * Chooses the unit for this field's element — taking the element, so the one callback the step holds serves every
   * field and a memoized field is not re-rendered by a fresh closure (task 244).
   */
  readonly onChooseUnit: (elementKey: string, code: string) => void;
  /** Last year's comparable answer for this exact row, or `null` (FR-46). */
  readonly prior: PriorValue | null;
  /** The element keys the step presents — where a computed figure's note finds an operand on this page (task 254). */
  readonly onStep: ReadonlySet<string>;
}) {
  const t = useTranslations(`${FIELD_MESSAGES}.sync`);
  const tField = useTranslations(FIELD_MESSAGES);
  const format = useFormatter();
  const tUnit = useTranslations(`${FIELD_MESSAGES}.units`);
  const tMarker = useTranslations(`${FIELD_MESSAGES}.markers`);
  // §6.4's word per state — read here since task 158, where the step's section built the same record on
  // the server from `getMessages()` and threaded it through `StepFields`. Literal keys, as `unitNames`
  // below, so a state the catalogue does not word fails `pnpm typecheck` rather than rendering an empty
  // marker. `ok` is the absence of a marker, so there is no word to read for it.
  const markerLabels: Readonly<Record<DisclosureState, string>> = {
    [DISCLOSURE_STATE.OK]: '',
    [DISCLOSURE_STATE.MISSING]: tMarker('missing'),
    [DISCLOSURE_STATE.INCONSISTENCY]: tMarker('inconsistency'),
    [DISCLOSURE_STATE.ERROR]: tMarker('error'),
    [DISCLOSURE_STATE.INVALID_URL]: tMarker('invalid_url'),
    [DISCLOSURE_STATE.NOT_AVAILABLE]: tMarker('not_available'),
    [DISCLOSURE_STATE.NOT_MATERIAL]: tMarker('not_material'),
    [DISCLOSURE_STATE.NIL_RETURN]: tMarker('nil_return'),
  };
  // Code to symbol, with literal keys so a missing symbol is a compile error (`lib/unit-words.ts`, shared since task
  // 95 with the kept-answer notice, which names the same units).
  const unitNames = unitWords(tUnit);
  const { change } = useAutosaveActions();

  const key = writeKey(served);
  // **This field's own entries of the queue and of the verdicts, selected** (task 244): a commit re-renders the field it
  // touched, where reading the whole state re-rendered every field on the step on every transition of a commit.
  const committed = useAutosaveSelector((state) => state.committed[key]);
  const sync = useAutosaveSelector((state) => syncStateOf(state, key));
  // FR-40's verdicts at the point of entry (task 42.1): most severe first, so the first is the field's one state.
  const findings = useFieldFindings(key);
  const verdict = findings[0]?.verdict ?? null;
  const field = withCommitted(served, committed);
  const unit = unitOf(field, chosenUnit);
  // The unit is part of the value, so the control writes with it rather than with what is stored.
  const withUnit: DisclosureFieldShape = { ...field, unitCode: unit };

  // The unit in words: the filing's currency, else the unit in force.
  const unitWord = field.currency ?? (unit === null ? null : (unitNames[unit] ?? unit));
  // What stands where the answer goes — and with it where last year's figure and a check's sentence are drawn (task 290).
  const as = drawnAs({ field, readOnly });
  const emission = isEmissionTile(as);
  const declared = field.state === DISCLOSURE_STATE.NOT_AVAILABLE;
  /** Nobody answers it here, so there is nothing to declare, carry, or be asked for. */
  const shown = readOnly || emission;
  const syncLabels: Readonly<Record<Exclude<SaveState, typeof SAVE_STATE.SAVED>, string>> = {
    [SAVE_STATE.QUEUED]: t('queued'),
    [SAVE_STATE.SAVING]: t('saving'),
    [SAVE_STATE.FAILED]: t('failed'),
  };
  const marker =
    sync === SAVE_STATE.SAVED
      ? markerFor({
          field,
          verdict,
          labels: markerLabels,
          provenance: {
            carried: tField('carried'),
            // A total beside the parts it adds says it is worked out in its own box; a tag would single it out among them.
            calculated: isRowTotal(field) ? null : tField('calculated'),
            overridden: tField('overridden'),
            record: tField('fromRecord'),
          },
          unanswered: shown ? null : tField('unanswered'),
        })
      : { label: syncLabels[sync], tone: SYNC_TONE[sync] };
  // FR-47 item 4's confirm (task 191): offered on a carried value the reporter writes, once nothing of it is unsent — a
  // pending write sends the flag off already, so the mark is on its way out and the offer would be a second copy of it.
  const carriedNote =
    field.carriedForward && !shown && sync === SAVE_STATE.SAVED ? (
      <CarriedNote onConfirm={() => change(confirmedWrite(field))} />
    ) : null;
  // Last year's answer in this field's own value column, or '' where it holds none there.
  const priorDraft = prior === null ? '' : priorDraftOf({ field, prior });
  // In this year's words (task 290): *Yes*, never *true*; the activity, never its code; an emission rounded as this
  // year's is, whichever of the two the calculator wrote (FR-29 behaviour 4).
  const priorWords = answerWords({
    field: { ...field, derived: field.derived || isCalculatorFigure(field.elementKey) },
    draft: priorDraft,
    words: { unnamed: tField('unnamed'), yes: tField('yes'), no: tField('no') },
    format,
  });
  // An emission's tile draws last year's beside this year's, so the foot does not say it again.
  const compared = emission && relativeChange({ base: priorDraft, later: field.valueNumeric }) !== null;
  const labelId = fieldAnchor(key);
  // An inconsistent emission is a figure to look at again, and its sentence stands under the figure in the tile. Any
  // other verdict on it — a figure still missing — is about the question, and keeps the question's place for it.
  const flagged = emission && verdict === DISCLOSURE_STATE.INCONSISTENCY;
  const message =
    // A finding first (task 42.1): its three parts are what the reader has to act on, and the same sentence S-08
    // shows for it. A declared gap holds no presence finding, so the two meet only where a declared field still
    // breaks a rule — and then the rule is the message.
    // A carried value's note follows a finding rather than giving way to it: the finding is what to act on, and the
    // confirm stays reachable for a value that is right while another field is not.
    verdict !== null && !flagged ? (
      <>
        <FindingMessages findings={findings} />
        {carriedNote}
      </>
    ) : waitingOnOperands(field) ? (
      // A computed figure the platform cannot work out yet says what it waits on (task 254), where a finding once asked
      // for the figure itself — which no reporter can type.
      <DerivedFromNote reportId={reportId} figure={field} onStep={onStep} />
    ) : declared ? (
      // The artboard's line over the reason (task 179.2): it is not a note to self, a reader of the export sees it.
      <>
        <span className={styles.recorded}>{tField('notAvailable.recorded')}</span>
        {field.notAvailableReason}
      </>
    ) : (
      // B1's basis for preparation says where it is changed (task 78.3): on the report, not in the field.
      (carriedNote ?? (field.followsScope ? tField('followsScope') : undefined))
    );
  // The control is described by the help, then by the message while one shows (task 241; UX-17): the anatomy draws
  // both under these ids, and the message's is named only when there is a message, since its element exists only then.
  const helpId = `${labelId}-help`;
  const messageId = `${labelId}-message`;
  // **The group's help where the group says it** (task 290), so a part of an energy figure is no less described than a
  // question standing alone.
  const help = saidAbove === null ? field.help : null;
  const describedBy = [saidAbove ?? (help === null ? null : helpId), message ? messageId : null]
    .filter((id) => id !== null)
    .join(' ');
  const label = named === undefined ? (field.label ?? tField('unnamed')) : (named ?? tField('unnamed'));

  return (
    <DisclosureField
      labelId={labelId}
      helpId={helpId}
      messageId={messageId}
      // Never the element key — the user-facing-text rule's own example (found by the convention
      // review, 3 Sep 2026, at two sites this task did not write and one it did).
      /*
       * **`named === null` is not `named === undefined`, and `??` collapsed them** (found by the
       * spec review). `undefined` means *this row is not a breakdown member, use the element's
       * label*; `null` means *this IS a member and the pinned version names it nothing*. Falling
       * through to the element label for the second gave three identically-named rows — the
       * exact reading this task exists to prevent, and what `wizard-step.model.ts` promises does
       * not happen: an unnamed member must render as an unnamed column, a visible defect rather
       * than a plausible-looking wrong word.
       */
      label={label}
      /*
       * **UX-30's statement is the omitted-disclosures element's own help since task 94** — *"the
       * interface shall say so at the point of entry"* — authored by the platform and held
       * platform-authored by the api's artefact spec, so a release that documents the element
       * cannot silently replace it. Until then this slot fell back to a notice of the screen's.
       */
      help={help}
      marker={marker?.label}
      markerTone={marker?.tone}
      // The answer is the company's, kept on its record (task 290): it may be changed here for this report, and there for
      // every report after it.
      source={
        field.fromRecord && !readOnly ? (
          <EntityFieldLink href={entityRoute(entityId)} className={styles.recordLink}>
            <Pencil aria-hidden="true" />
            {tField('editRecord')}
          </EntityFieldLink>
        ) : undefined
      }
      // **Computed, not passed as an always-truthy element.** The anatomy renders
      // `{unit ? <NumberWithUnit unit={unit}>…</NumberWithUnit> : …}`, so a `<FieldUnit />` that returned
      // null would still lay out an empty box beside every text field — the slot has to be
      // `undefined`, which only the caller can decide. There is something to render when the
      // standard states a unit AND either one is in force or there is still a choice to offer.
      unit={
        // **The filing's currency, on a monetary field** (task 36.12). It takes UX-14's *fixed by
        // the taxonomy* branch — shown, never asked — because it is fixed by the **filing** rather
        // than chosen here: EFRAG's template carries one currency per workbook and `core.report`
        // pins it, so a chooser would offer a decision this screen does not own. Rendered as the
        // code itself, which is the reference a reader can cite (ISO 4217), never a symbol: `L`
        // reads as several currencies and `€` as none of Moldova's.
        // **And inside the box where nobody types** (task 290): the unit there is part of what is shown.
        as !== DRAWN_AS.CONTROL ? undefined : field.currency !== null ? (
          <UnitLabel>{field.currency}</UnitLabel>
        ) : field.unitCodes.length > 0 && (unit !== null || field.unitCodes.length > 1) ? (
          <FieldUnit
            admitted={field.unitCodes}
            chosen={unit}
            label={tField('unitLabel')}
            placeholder={tField('choose')}
            nameOf={(code) => unitNames[code] ?? code}
            onChoose={(code) => onChooseUnit(field.elementKey, code)}
          />
        ) : undefined
      }
      /*
       * UX-31: *"adjacent to the current input at the point of entry, not in a separate comparison
       * view"* — §6.2's anatomy draws the row and `DisclosureField` has carried the slot unused
       * since it was built. Shown only where last year actually holds a figure in this kind's own
       * column: a field answered *not available* last year has a state and a reason and no value,
       * and *"Prior period:"* followed by nothing is worse than no row (task 36.14).
       */
      priorPeriod={
        priorWords === '' || compared
          ? undefined
          : tField.rich('prior', { value: priorWords, strong: (chunks) => <strong>{chunks}</strong> })
      }
      /*
       * FR-47 and UX-32's **per-field** action. The module-level bulk action that rule calls
       * *optional* is not built here and is named in `architecture.md` §12.5.6 — one action that
       * marks a whole module carried is the *accumulating unnoticed* this requirement exists to
       * prevent, and it wants its own review rather than a line in this one.
       *
       * Absent when the step is read-only, when there is nothing to copy, and when the field
       * already holds this year's answer — offering to overwrite an answer with last year's is a
       * different act from filling an empty field, and UC-46's trigger is *the Contributor judges
       * that a value has not changed*.
       */
      carryForward={
        shown || priorDraft === '' || storedDraftOf(field) !== '' ? undefined : (
          <Button
            variant={BUTTON_VARIANT.SUBTLE}
            onClick={() => change({ ...writeFor(field, priorDraft), carriedForward: true })}
          >
            <Undo2 aria-hidden="true" />
            {tField('carryForward')}
          </Button>
        )
      }
      message={message}
      // The carried note alone takes the tone the artboard tints it with; a declared gap keeps the reasoned one, and the
      // basis's sentence is information, not a verdict.
      messageTone={
        verdict !== null && !flagged
          ? TONE_OF_STATE[verdict]
          : carriedNote !== null
            ? FIELD_TONE.OK
            : declared
              ? FIELD_TONE.REASONED
              : FIELD_TONE.NEUTRAL
      }
      // **UX-15's declaration, live since task 36.5.** This slot carried `null` from task 35.2 with
      // task 36.13 named as its owner — the field-level half is built here for every module, and
      // UC-30's *section* exclusion remains 36.13's (a different act, with storage FR-31 has not
      // been given yet; `architecture.md` §12.5.6 records the split).
      notAvailable={
        // A figure the calculator worked out is declared nothing: its absence is a run that measured nothing, which clears
        // it (FR-30). A field already declared draws its way back beside the reason instead.
        shown || declared ? null : (
          <NotAvailableDeclaration onDeclare={(reason) => change(notAvailableWrite(field, reason))} />
        )
      }
      act={
        declared && !shown ? (
          <Button variant={BUTTON_VARIANT.SUBTLE} onClick={() => change(resumeWrite(field))}>
            {tField('notAvailable.resume')}
          </Button>
        ) : undefined
      }
      // S-12's way in (task 84; UX-68): where the field has changed, and for a reader who may read its trail — the link
      // draws nothing for anyone else. The count is the step read's, so it moves when the step is read again.
      history={
        served.changeCount > 0 ? (
          <HistoryLink
            count={served.changeCount}
            request={{
              subject: {
                kind: HISTORY_SUBJECT.VALUE,
                reportId,
                elementKey: served.elementKey,
                dimensionKey: served.dimensionKey,
                ordinal: served.ordinal,
              },
              naming: label,
            }}
          />
        ) : undefined
      }
      readOnly={readOnly}
    >
      <FieldAnswer
        field={withUnit}
        as={as}
        unit={unitWord}
        figures={figures}
        prior={priorDraft === '' ? null : priorDraft}
        warning={flagged ? <FindingMessages findings={findings} /> : undefined}
        readOnly={readOnly}
        labelledBy={labelId}
        describedBy={describedBy}
        onCommit={change}
      />
    </DisclosureField>
  );
});


/** How a pending field paints: the cascade's pending role while it waits, error once it failed. */
const SYNC_TONE: Readonly<Record<Exclude<SaveState, typeof SAVE_STATE.SAVED>, FieldTone>> = {
  [SAVE_STATE.QUEUED]: FIELD_TONE.PENDING,
  [SAVE_STATE.SAVING]: FIELD_TONE.PENDING,
  [SAVE_STATE.FAILED]: FIELD_TONE.ERROR,
};

/**
 * Whether a computed figure is still waiting on what it is worked out from (task 254): derived, holding no figure, and
 * naming at least one operand — a figure whose only operand is offered never waits, and is not one. **Not a total beside
 * the parts it adds** (task 290): *worked out from the fields beside it* is said in its box, and a list of links to the
 * two inputs next to it would send the reader nowhere.
 */
function waitingOnOperands(field: DisclosureFieldShape): boolean {
  return field.derived && !isRowTotal(field) && field.derivedFrom.length > 0 && field.valueNumeric === null && field.valueBoolean === null;
}
