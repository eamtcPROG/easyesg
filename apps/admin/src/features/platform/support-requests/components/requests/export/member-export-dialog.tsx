import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type ConsoleSupportRequest } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Dialog, MAIN_CONTENT_ID, useDismissible } from '@easyesg/ui';
import { useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { DATA_SUBJECT_REQUESTS_QUERY_KEY, exportMemberData } from '../../../queries/data-subject-requests';
import { saveMemberExport } from '../../../tools/save-member-export';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { UnconfirmedRequest, type RequestConfirmation } from '../shared/unconfirmed-request';
import { MemberExportContents } from './member-export-contents';

/**
 * The export of a requester's account data, opened from the request's row (task 198; FR-207, NFR-28, UC-182;
 * `architecture.md` §12.5.6's task-198 row): what the file holds and leaves out, then the file, saved by the browser for
 * the operator to attach to their reply. **The api is sent the reference and no person**, as an erasure is.
 *
 * **Nothing is confirmed twice**: making the file takes nothing from the person and may be repeated, so there is no
 * consequence dialogue — only the confirmation a request sent signed out waits for.
 *
 * **A file made writes the request's record**, so this closes on the list that holds it and takes focus to the page's
 * content, the row that opened it being left behind (UX-113).
 */
export function MemberExportDialog({
  request,
  onClose,
  onExported,
}: {
  readonly request: ConsoleSupportRequest;
  readonly onClose: () => void;
  /** The file is saved and the request on record: the caller closes this on the list that now holds it. */
  readonly onExported: () => void;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.export`);
  const tChrome = useTranslations('chrome.dialog');
  const queryClient = useQueryClient();
  const formId = useId();
  const exported = useRef(false);
  const { control, handleSubmit } = useForm<RequestConfirmation>({ defaultValues: { confirmed: false } });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: make, isPending } = useMutation({
    mutationFn: exportMemberData,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      saveMemberExport(outcome.value);
      await queryClient.invalidateQueries({ queryKey: DATA_SUBJECT_REQUESTS_QUERY_KEY });
      exported.current = true;
      onExported();
    },
  });

  const submit = handleSubmit(() => {
    setFailure(null);
    make({ reference: request.reference });
  });

  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={tChrome('close')}
      title={t('title')}
      description={t('lede', { reference: request.reference })}
      onCloseAutoFocus={(event) => {
        if (!exported.current) return;
        event.preventDefault();
        document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
      }}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={isPending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      {shownFailure === null ? null : (
        <ExpiringRefusal
          failure={shownFailure}
          title={t('refusedTitle')}
          fallback={t('refusedBody')}
          onDismiss={dismissFailure}
        />
      )}

      <form
        id={formId}
        method="post"
        noValidate
        className="flex flex-col gap-[var(--space-4)]"
        onSubmit={(event) => void submit(event)}
      >
        <MemberExportContents />
        {request.sentSignedIn ? null : (
          <UnconfirmedRequest control={control} body={t('unconfirmed.body')} missing={t('unconfirmed.missing')} />
        )}
      </form>
    </Dialog>
  );
}
