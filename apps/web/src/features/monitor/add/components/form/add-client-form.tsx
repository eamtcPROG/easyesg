'use client';

import { MONITOR_REQUEST_OUTCOME, type MonitorRequestAnswer } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, ExpiringCallout, TextLink, useDismissible } from '@easyesg/ui';
import { FormSummary, FormTextField } from '@easyesg/ui/forms';
import { EyeOff, Mail, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { Link } from '@/i18n/navigation';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { EMAIL_SHAPE } from '@/lib/email-shape';
import { noticeFromOutcome } from '@/lib/notice';
import { ROUTES } from '@/lib/routes';
import { RequestCard } from '@/shared/request-card';
import { SendingSteps } from '@/shared/sending-steps';
import { addMonitorClientAction } from '../../actions/actions';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';
import styles from './add-client.module.css';

interface AddClientFields {
  name: string;
  email: string;
}

/** How long a name the api admits, `RequestMonitorAccessRequestDto`'s `@Length(1, 200)`, said at the field first. */
const NAME_MAX = 200;

/**
 * S-45's form (task 245.3; UC-218, FR-215; `design_spec.md` S-45): the company's organization name as easyESG holds it
 * and an Organization Administrator's address — **both must match** (`architecture.md` §12.5.6's task-245 row (1)) —
 * what the request does, and *send request*.
 *
 * **The answer says which happened** (row (5)): the request reached the company, or the company was invited to
 * register and the request waits. Only the address's shape is checked here, which says nothing of whether a company
 * matches; the name is compared by the api, folded.
 *
 * **The refusals are the api's, as received** — 409 *already open*, 429 *too soon* or *today's invitations spent* — each
 * three-part in the problem's `detail`, so `failureNotice` adds no *what now*; every refusal leaves both fields as typed.
 * **One `useState` for the outcome**, success or refusal, never both; the fields are cleared on a success, ready for the
 * next client — emptied, and not put back to the name *ask again* filled in, which has been asked.
 */
export function AddClientForm({
  name,
}: {
  /** The company's name, where S-44's *ask again* led here (task 293); empty otherwise. */
  readonly name: string;
}) {
  const t = useTranslations(ADD_CLIENT_MESSAGES);
  const tForms = useTranslations('forms');
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<ApiOutcome<MonitorRequestAnswer> | null>(null);
  // Leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next press's outcome is a new object.
  const [shown, dismiss] = useDismissible(outcome);

  const { control, handleSubmit, reset } = useForm<AddClientFields>({
    mode: 'onTouched',
    defaultValues: { name, email: '' },
  });

  const submit = handleSubmit((fields) => {
    setOutcome(null);
    startTransition(async () => {
      const sent = addMonitorClientAction({ name: fields.name.trim(), email: fields.email.trim() });
      const result = await answerOrUnreachable(sent);
      setOutcome(result);
      if (result.status === API_OUTCOME.Ok) reset({ name: '', email: '' });
    });
  });

  // Which happened names the words: the catalogue's `requested` and `invited` are the answer's two values.
  const answered = shown?.status === API_OUTCOME.Ok ? shown.value.outcome : MONITOR_REQUEST_OUTCOME.REQUESTED;
  const notice =
    shown === null
      ? null
      : noticeFromOutcome({
          outcome: shown,
          success: { title: t(`${answered}.title`), body: t(`${answered}.body`) },
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        });

  return (
    <form method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.form}>
      <FormSummary control={control} title={tForms('summaryTitle')} />

      {notice === null ? null : (
        <ExpiringCallout
          intent={notice.intent}
          title={notice.title}
          action={
            // Either way the client is on S-44 now, pending or *not registered*: the success's way on is there.
            shown?.status === API_OUTCOME.Ok ? (
              <TextLink asChild>
                <Link href={ROUTES.MONITOR_CLIENTS}>{t('sentAction')}</Link>
              </TextLink>
            ) : (
              notice.action
            )
          }
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismiss}
        >
          {notice.body}
        </ExpiringCallout>
      )}

      <RequestCard
        steps={
          // What the request does, stated before it is sent (S-45): asked, nothing readable until granted, and a company
          // not on the platform invited to register while the request waits.
          <SendingSteps
            title={t('consequences.title')}
            steps={[
              { key: 'asked', icon: Send, text: t('consequences.asked') },
              { key: 'nothingUntilGranted', icon: EyeOff, text: t('consequences.nothingUntilGranted') },
              { key: 'notRegistered', icon: Mail, text: t('consequences.notRegistered') },
            ]}
          />
        }
        actions={
          <>
            <Button type="submit" busy={pending}>
              {t('submit')}
            </Button>
            <Button asChild variant={BUTTON_VARIANT.SUBTLE}>
              <Link href={ROUTES.MONITOR_CLIENTS}>{t('cancel')}</Link>
            </Button>
          </>
        }
      >
        <FormTextField
          control={control}
          name="name"
          label={t('nameLabel')}
          help={t('nameHelp')}
          autoComplete="off"
          rules={{
            required: t('nameRequired'),
            maxLength: { value: NAME_MAX, message: t('nameTooLong') },
          }}
        />
        <FormTextField
          control={control}
          name="email"
          type="email"
          label={t('emailLabel')}
          help={t('emailHelp')}
          autoComplete="off"
          inputMode="email"
          rules={{
            required: t('emailRequired'),
            pattern: { value: EMAIL_SHAPE, message: t('emailInvalid') },
          }}
        />
      </RequestCard>
    </form>
  );
}
