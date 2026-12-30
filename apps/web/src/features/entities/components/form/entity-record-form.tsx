'use client';

import { Callout, CALLOUT_INTENT, ConsequenceDialogue, RECORD_FOOT, RecordCard, StatusChip } from '@easyesg/ui';
import { FormSummary } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useMemo, useReducer, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { ENTITY_STATUS, type NaceCodeMatch, type ReportingEntity } from '@easyesg/contracts';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import { GuardedLink, LeaveGuardContext, type LeaveGuard } from '@/shared/leave-guard';
import { PageBackBar } from '@/shared/page-back-bar';
import { RecordCardControls } from '@/shared/record-card-controls';
import { RecordNotice } from '@/shared/record-notice';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, entityRoute } from '@/lib/routes';
import { archiveEntityAction, createEntityAction, updateEntityAction } from '../../actions/actions';
import { ENTITY_STANDING_MEANING } from '../../tools/entities';
import type { EntityPeriod } from '../../tools/entity-periods';
import { toFields, toRequest, type EntityFields } from '../../tools/entity-fields';
import type { EntityForm } from '../../tools/entity-form';
import type { CountryOption } from '../../tools/countries';
import {
  ENTITY_EVENT,
  codesChanged,
  entityRecordReducer,
  initialEntityRecordState,
  visibleNotice,
} from '../../tools/entity-record-state';
import { EntityAside } from '../aside/entity-aside';
import { NewEntityAside } from '../aside/new-entity-aside';
import { AddressSection } from '../sections/address/address-section';
import { BoundarySection } from '../sections/boundary/boundary-section';
import { ReportContactSection } from '../sections/contact/report-contact-section';
import { IdentitySection } from '../sections/identity/identity-section';
import { SitesSection } from '../sections/sites/sites-section';
import { ENTITIES_MESSAGES, ENTITY_RECORD_MESSAGES } from '../shared/entity-messages';
import { useFieldLanding } from './use-field-landing';

/**
 * S-13's Record — UC-52, UC-53, UC-54 and UC-55 on one screen (FR-17 … FR-20).
 *
 * **This file composes and commits; nothing else** (task 134, on S-15's precedent). It was 426
 * lines holding three sections' worth of fields, a controls row, three outcome callouts, two
 * conversions and four pieces of state. What is left is the two things no part can do: own the one
 * `control` every field registers against, and turn a settled action into the screen's next state.
 *
 * **One form, one save, and the artboard's own caption says why**: *"The wizard autosaves; this
 * does not. A change here rewrites what other people see inside an open report, so it waits for an
 * explicit act and says what the act will cause."* So `sections/` is grouping, not scope, and
 * the card's foot is the only thing that submits.
 *
 * **The card form of the Record**: `RecordCard`'s one surface with the sections inside and the commit at its foot, and
 * the side column beside it (`../aside/`). **The foot stays in view** while the form is taller than the window (project
 * owner, 21 Dec 2026), and what the last press came to is said in it: a save pressed from the middle of the form is
 * answered where it was pressed, not at a head the reader has scrolled past.
 *
 * **This file answers the leave guard** — the back bar's links and the periods' — because it is what knows whether
 * anything is unsaved; the question it opens is the reducer's `leaving`.
 *
 * **State is one reducer, not four `useState`s** — `tools/entity-record-state.ts` carries the
 * argument and the transitions are a unit spec. What is rendered is derived from that state: a
 * success clears the moment anything differs from what was saved and a refusal stands until the
 * next attempt, the asymmetry the owner decided for S-15 and which holds here for the same reason.
 *
 * States (§5's list): loading — initial and refresh are the page's · error — recoverable is the
 * API's problem document as received · success re-seeds and says so · **read-only** is the archived
 * entity — a fourth cause beside UX-13's three (a locked period, a view-only membership, a
 * suspended entitlement), so its banner is this screen's own: it names the cause and says nothing
 * restores editing, rather than implying a reversal exists.
 */
export interface EntityRecordFormProps {
  /** Null in create mode. §4.6's Record has no identity header until the object exists. */
  readonly entity: ReportingEntity | null;
  /** The words for the codes it already holds. Empty in create mode. */
  readonly activity: readonly NaceCodeMatch[];
  /** What the activity picker offers before anything is typed. */
  readonly suggestions: readonly NaceCodeMatch[];
  /** Legal forms for the organization's country, already labelled by the page. */
  readonly legalForms: readonly { readonly value: string; readonly label: string }[];
  /** The countries a site may be in, named, the organization's own first (tasks 180.1, 316). */
  readonly countries: readonly CountryOption[];
  /** Its periods, for the side column's way into S-14 — null when they could not be read, and in create mode, where
   *  there is no entity for them to belong to and the panel is not drawn. */
  readonly periods: readonly EntityPeriod[] | null;
}

export function EntityRecordForm({
  entity,
  activity,
  suggestions,
  legalForms,
  countries,
  periods,
}: EntityRecordFormProps) {
  const t = useTranslations(ENTITY_RECORD_MESSAGES);
  const tEntities = useTranslations(ENTITIES_MESSAGES);
  // A standing's word is the shared catalogue's, which the list and S-12's history word it by too (task 84).
  const tStanding = useTranslations('vocabulary.entityStatuses');
  const tForms = useTranslations('forms');
  const tCommon = useTranslations('identity');
  const router = useRouter();

  const [pending, startTransition] = useTransition();
  const [state, dispatch] = useReducer(entityRecordReducer, activity, initialEntityRecordState);

  const archived = entity?.status === ENTITY_STATUS.ARCHIVED;
  // What the record is called, in its heading and at the end of the way back alike.
  const title = entity ? entity.name : t('createTitle');

  const { control, handleSubmit, reset, formState, setFocus, setValue, getValues } = useForm<EntityFields>({
    mode: 'onTouched',
    defaultValues: toFields(entity),
  });
  // For the two sections that fill their own fields, from an address or a map (task 316).
  const form = useMemo<EntityForm>(() => ({ control, setValue, getValues }), [control, setValue, getValues]);
  // A finding on the entity's IDNO, followed from S-08 or S-11, lands focus in its input (task 210).
  useFieldLanding(setFocus);

  // The activity list lives outside the form, so `isDirty` cannot see it — OR'd in from the state.
  const dirty = formState.isDirty || codesChanged(state);

  // Rebuilt only when `dirty` moves, so the two links reading it do not re-render on every keystroke; `dispatch` is
  // stable by React's guarantee.
  const guard = useMemo<LeaveGuard>(
    () => ({
      holds: (href) => {
        if (!dirty) return false;
        dispatch({ kind: ENTITY_EVENT.LEAVE_REQUESTED, href });
        return true;
      },
    }),
    [dirty],
  );

  // The two failure arms differ only in which fallback copy applies: nothing reached the server, so
  // the screen owns the whole sentence including the "what now"; or the server answered, and its
  // own three-part text wins member by member with a fallback that says *the change was not saved*
  // rather than *we could not reach the server*, which would be false.
  const refused = (outcome: ApiOutcome<unknown>): void =>
    dispatch({
      kind: ENTITY_EVENT.REFUSED,
      notice:
        outcome.status === API_OUTCOME.Unreachable
          ? failureNotice({
              outcome,
              unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
              action: tCommon('unreachable.action'),
            })
          : failureNotice({
              outcome,
              unreachable: { title: t('problemTitle'), body: t('problemBody') },
            }),
    });

  const submit = handleSubmit((fields) => {
    dispatch({ kind: ENTITY_EVENT.SUBMITTED });
    const body = toRequest(fields, state.codes);

    startTransition(async () => {
      const result = entity
        ? await answerOrUnreachable(updateEntityAction({ entityId: entity.id, patch: body }))
        : await answerOrUnreachable(createEntityAction(body));

      if (result.status !== API_OUTCOME.Ok) {
        refused(result);
        return;
      }
      if (!entity) {
        // Created: the record now has an address of its own, and staying on `/entities/new` would
        // leave a reader one refresh away from creating a second one.
        router.push(entityRoute(result.value.id));
        return;
      }
      // Re-seed from what was STORED, not from what was typed: the API normalises.
      reset(toFields(result.value));
      dispatch({
        kind: ENTITY_EVENT.SAVED,
        notice: successNotice({ copy: { title: t('saved.title'), body: t('saved.body') } }),
      });
    });
  });

  const archive = (): void => {
    if (!entity) return;
    startTransition(async () => {
      const result = await answerOrUnreachable(archiveEntityAction({ entityId: entity.id }));
      if (result.status === API_OUTCOME.Ok) {
        router.push(ROUTES.ENTITIES);
        return;
      }
      refused(result);
    });
  };

  return (
    <LeaveGuardContext.Provider value={guard}>
      <form method="post" onSubmit={(event) => void submit(event)} noValidate>
        <RecordCard
          bar={
            <PageBackBar
              back={{ href: ROUTES.ENTITIES, label: t('back') }}
              // Named as the index names itself, its heading rather than the band's shorter tab.
              trail={[{ href: ROUTES.ENTITIES, label: tEntities('title') }]}
              current={title}
              linkComponent={GuardedLink}
            />
          }
          title={title}
          state={
            entity ? (
              <StatusChip meaning={ENTITY_STANDING_MEANING[entity.status]}>{tStanding(entity.status)}</StatusChip>
            ) : null
          }
          summary={entity ? t('lede') : t('createLede')}
          foot={RECORD_FOOT.STICKY}
          // UX-13: a read-only state names which of the three causes applies. Here it is FR-20's archive, and nothing
          // restores editing — saying so is more honest than implying a reversal the product does not offer.
          notice={
            archived ? (
              <Callout intent={CALLOUT_INTENT.INFO} title={t('archived.title')} action={null}>
                {t('archived.body')}
              </Callout>
            ) : null
          }
          answer={<RecordNotice notice={visibleNotice(state, dirty)} />}
          actions={
            archived ? null : (
              <RecordCardControls
                dirty={dirty}
                busy={pending}
                submitLabel={entity ? undefined : t('create')}
                onDiscardAction={() => {
                  dispatch({ kind: ENTITY_EVENT.DISCARDED });
                  reset(toFields(entity));
                }}
              />
            )
          }
          aside={
            entity ? (
              <EntityAside
                entity={entity}
                periods={periods}
                onArchiveRequestedAction={() => dispatch({ kind: ENTITY_EVENT.ARCHIVE_REQUESTED })}
              />
            ) : (
              <NewEntityAside />
            )
          }
        >
          <FormSummary control={control} title={tForms('summaryTitle')} />

          <IdentitySection
            control={control}
            legalForms={legalForms}
            archived={archived}
            codes={state.codes}
            suggestions={suggestions}
            onCodesChangeAction={(codes) => dispatch({ kind: ENTITY_EVENT.CODES_CHANGED, codes })}
          />
          {/* Drawn anew by a discard, whose fields come back and whose search is the section's own to forget. */}
          <AddressSection key={state.discards} form={form} archived={archived} />
          <BoundarySection control={control} archived={archived} />
          <SitesSection form={form} archived={archived} countries={countries} />
          <ReportContactSection control={control} archived={archived} />
        </RecordCard>

        {/* §6.14 and UX-70: the consequence names the object and what stops, and UX-69's reassurance
            names what survives. FR-20 makes that reassurance the whole point — filed reports stay
            downloadable exactly as distributed. */}
        {entity ? (
          <ConsequenceDialogue
            open={state.confirmingArchive}
            object={entity.name}
            title={t('archive.title')}
            consequence={t('archive.consequence')}
            retained={t('archive.retained')}
            confirmLabel={t('archive.confirm')}
            cancelLabel={t('archive.cancel')}
            busy={pending}
            onConfirm={archive}
            onCancel={() => dispatch({ kind: ENTITY_EVENT.ARCHIVE_DISMISSED })}
          />
        ) : null}

        {/* Leaving with changes unsaved: the object is the record by name, and what survives is what was stored — of
            which an unsaved entity has nothing, so its dialogue says only what is lost. */}
        <ConsequenceDialogue
          open={state.leaving !== null}
          object={entity ? entity.name : t('leave.newObject')}
          title={tForms('record.leave.title')}
          consequence={tForms('record.leave.consequence')}
          retained={entity ? tForms('record.leave.retained') : undefined}
          confirmLabel={tForms('record.leave.confirm')}
          cancelLabel={tForms('record.leave.cancel')}
          onConfirm={() => {
            if (state.leaving === null) return;
            router.push(state.leaving);
            dispatch({ kind: ENTITY_EVENT.LEAVE_CONFIRMED });
          }}
          onCancel={() => dispatch({ kind: ENTITY_EVENT.LEAVE_DISMISSED })}
        />
      </form>
    </LeaveGuardContext.Provider>
  );
}
