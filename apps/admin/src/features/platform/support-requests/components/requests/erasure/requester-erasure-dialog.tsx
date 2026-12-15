import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Dialog, MAIN_CONTENT_ID } from '@easyesg/ui';
import { useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import {
  DATA_SUBJECT_REQUESTS_QUERY_KEY,
  eraseRequester,
  requesterErasureQuery,
} from '../../../queries/data-subject-requests';
import { ERASURE_STANDING, erasureStandingOf, readRequesterErasure } from '../../../tools/requester-erasure-read';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { SupportViewForbidden } from '../../shared/support-view-forbidden';
import type { RequestConfirmation } from '../shared/unconfirmed-request';
import { RequesterErasureConfirmation } from './requester-erasure-confirmation';
import { RequesterErasureReview } from './requester-erasure-review';
import { RequesterErasureUnavailable } from './requester-erasure-unavailable';

const STEP = { REVIEWING: 'reviewing', CONFIRMING: 'confirming', REFUSED: 'refused' } as const;

/** Where the operator is: reading the plan, asked to confirm it, or told why the last confirmation did nothing. */
type Step =
  | { readonly kind: typeof STEP.REVIEWING }
  | { readonly kind: typeof STEP.CONFIRMING }
  | { readonly kind: typeof STEP.REFUSED; readonly failure: ApiFailure };

const REVIEWING: Step = { kind: STEP.REVIEWING };

/**
 * The erasure of a requester's account data, opened from the request's row (task 197; FR-207, UC-182;
 * `architecture.md` §12.5.6's task-197 row). **It is given the request's reference and no person**: whose data is meant
 * is the api's to say from the request, so there is nothing here to aim wrongly.
 *
 * **It reads before it offers** — what would go, what would stay, and what stands in the way — and offers the erasure
 * only where nothing does, behind a consequence dialogue over this one (§5.2's preamble). A refusal reads the plan
 * again, since what it was decided on has changed: a colleague demoted meanwhile, or another operator's erasure.
 *
 * **An erasure carried out takes focus to the page's content**, as a record written by hand does: the row that opened
 * this is left behind for the list that holds the record (UX-113).
 */
export function RequesterErasureDialog({
  reference,
  onClose,
  onErased,
}: {
  readonly reference: string;
  readonly onClose: () => void;
  /** The data is erased and the record written: the caller closes this on the list that now holds it. */
  readonly onErased: () => void;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.erasure`);
  const tChrome = useTranslations('chrome.dialog');
  const queryClient = useQueryClient();
  const formId = useId();
  const erased = useRef(false);
  const [step, setStep] = useState<Step>(REVIEWING);
  const { control, handleSubmit } = useForm<RequestConfirmation>({ defaultValues: { confirmed: false } });
  const query = useQuery(requesterErasureQuery(reference));
  const read = query.data === undefined ? null : readRequesterErasure(query.data);
  const ready = read?.kind === REALM_READ.READY && erasureStandingOf(read.preview) === ERASURE_STANDING.READY;

  const { mutate: erase, isPending } = useMutation({
    mutationFn: eraseRequester,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setStep({ kind: STEP.REFUSED, failure: outcome });
        await query.refetch();
        return;
      }
      await queryClient.invalidateQueries({ queryKey: DATA_SUBJECT_REQUESTS_QUERY_KEY });
      erased.current = true;
      onErased();
    },
  });

  const body = () => {
    switch (read?.kind) {
      case undefined:
        return query.isError ? (
          <RequesterErasureUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <p role="status" className="t-body text-[var(--text-muted)]">
            {t('loading')}
          </p>
        );
      case REALM_READ.SIGNED_OUT:
        return <SessionEnded />;
      case REALM_READ.FORBIDDEN:
        return <SupportViewForbidden messages={DATA_REQUESTS_MESSAGES} />;
      case REALM_READ.UNAVAILABLE:
        return <RequesterErasureUnavailable onRetry={() => void query.refetch()} />;
      case REALM_READ.READY:
        return <RequesterErasureReview preview={read.preview} control={control} />;
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={tChrome('close')}
      title={t('title')}
      description={t('lede', { reference })}
      onCloseAutoFocus={(event) => {
        if (!erased.current) return;
        event.preventDefault();
        document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
      }}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClose}>
            {ready ? t('cancel') : t('close')}
          </Button>
          {ready ? (
            <Button type="submit" form={formId} variant={BUTTON_VARIANT.DESTRUCTIVE}>
              {t('submit')}
            </Button>
          ) : null}
        </>
      }
    >
      {step.kind === STEP.REFUSED ? (
        <ExpiringRefusal
          failure={step.failure}
          title={t('refusedTitle')}
          fallback={t('refusedBody')}
          onDismiss={() => setStep(REVIEWING)}
        />
      ) : null}

      <form
        id={formId}
        method="post"
        noValidate
        className="flex flex-col gap-[var(--space-4)]"
        onSubmit={(event) => void handleSubmit(() => setStep({ kind: STEP.CONFIRMING }))(event)}
      >
        {body()}
      </form>

      {read?.kind === REALM_READ.READY ? (
        <RequesterErasureConfirmation
          preview={read.preview}
          open={step.kind === STEP.CONFIRMING}
          busy={isPending}
          onConfirm={() => erase({ reference })}
          onCancel={() => setStep(REVIEWING)}
        />
      ) : null}
    </Dialog>
  );
}
