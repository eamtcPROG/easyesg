'use client';

import { Button, BUTTON_VARIANT, ExpiringCallout, RadioGroup, TextLink, useDismissible } from '@easyesg/ui';
import { FormSummary, FormTextField } from '@easyesg/ui/forms';
import { Building2, EyeOff, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { Link } from '@/i18n/navigation';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { EMAIL_SHAPE } from '@/lib/email-shape';
import { noticeFromOutcome } from '@/lib/notice';
import { ROUTES } from '@/lib/routes';
import { RequestCard } from '@/shared/request-card';
import { SendingSteps } from '@/shared/sending-steps';
import { requestClientAccessAction } from '../../actions/actions';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';
import styles from './request-access.module.css';

/**
 * S-41's form (task 116.7; UC-198, FR-192; `design_spec.md` S-41): how the firm identifies the client — the client's
 * Administrator's address or, since task 119.5, the access code the client generated on S-16 — what the request does,
 * and *send request*.
 *
 * **Success says the same thing for every outcome** (182/145, NFR-64). `POST /advisor/clients` answers 202 with no body
 * whether the address named a company or nothing, so there is nothing to branch on and the sentence promises nothing:
 * the details were sent, and any company they identify has been asked. **No inline message ever says an organization
 * was not found** — only the address's shape is checked here, which says nothing about whether it exists.
 *
 * **The refusals are the api's, as received** — 409 *already pending or active*, 429 *too soon*, 409 *the roster is at
 * its quota* — each three-part in the problem's `detail`, so `failureNotice` adds no *what now*. The quota's refusal is
 * drawn as any refusal is until a plan can deny one (the shipped entitlement port never does); S-41's entitlement gate
 * leading to S-17 arrives with the billing screens. Every refusal leaves the address in the field, as S-41 asks.
 *
 * **One `useState` for the outcome**, success or refusal: they are one value with a lifecycle, never true at once — held
 * with the way the request was sent, since a code's success also says the code is spent. The way is a second
 * `useState`: the reader moves it, and nothing else moves with it. The field is cleared on a success, so the form is
 * ready for the next client. **Only the field of the way chosen is in the form** (`shouldUnregister`): a code is never
 * sent beside an address, which the api refuses.
 *
 * **The code's shape is the api's to judge** — its alphabet and length are the platform's, and a malformed code comes
 * back as a refusal rendered as received; this form asks only that something was typed.
 */
interface RequestFields {
  email: string;
  code: string;
}

/** How the firm identifies the client (task 119.5): one of the two, chosen above the field. */
const REQUEST_WAY = {
  EMAIL: 'email',
  CODE: 'code',
} as const;

type RequestWay = (typeof REQUEST_WAY)[keyof typeof REQUEST_WAY];

const isRequestWay = (value: string): value is RequestWay =>
  (Object.values(REQUEST_WAY) as readonly string[]).includes(value);

export function RequestAccessForm({
  counter,
}: {
  /** The client counter, drawn by the section on the server; absent where its read failed, the form usable without it. */
  readonly counter: ReactNode;
}) {
  const t = useTranslations(REQUEST_ACCESS_MESSAGES);
  const tForms = useTranslations('forms');
  const [pending, startTransition] = useTransition();
  const [way, setWay] = useState<RequestWay>(REQUEST_WAY.EMAIL);
  const [outcome, setOutcome] = useState<{ readonly result: ApiOutcome<null>; readonly way: RequestWay } | null>(null);
  // Leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next press's outcome is a new object.
  const [shown, dismiss] = useDismissible(outcome);

  const { control, handleSubmit, reset } = useForm<RequestFields>({
    mode: 'onTouched',
    shouldUnregister: true,
    defaultValues: { email: '', code: '' },
  });

  const submit = handleSubmit((fields) => {
    setOutcome(null);
    startTransition(async () => {
      const result = await answerOrUnreachable(requestClientAccessAction(
        way === REQUEST_WAY.CODE ? { code: fields.code.trim() } : { email: fields.email.trim() },
      ));
      setOutcome({ result, way });
      if (result.status !== API_OUTCOME.Ok) return;
      reset();
    });
  });

  const notice =
    shown === null
      ? null
      : noticeFromOutcome({
          outcome: shown.result,
          success: { title: t('sent.title'), body: shown.way === REQUEST_WAY.CODE ? t('sent.bodyCode') : t('sent.body') },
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
            // A request sent is on the roster now, as *pending* (task 118.1): the success's way on is there.
            shown?.result.status === API_OUTCOME.Ok ? (
              <TextLink asChild>
                <Link href={ROUTES.CLIENTS}>{t('sent.action')}</Link>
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
          // What the request does, stated before it is sent (S-41): asked, nothing readable until granted, none opened
          // until chosen.
          <SendingSteps
            title={t('consequences.title')}
            steps={[
              { key: 'asked', icon: Send, text: t('consequences.asked') },
              { key: 'nothingUntilGranted', icon: EyeOff, text: t('consequences.nothingUntilGranted') },
              { key: 'noneUntilChosen', icon: Building2, text: t('consequences.noneUntilChosen') },
            ]}
          />
        }
        actions={
          <>
            <Button type="submit" busy={pending}>
              {t('submit')}
            </Button>
            <Button asChild variant={BUTTON_VARIANT.SUBTLE}>
              <Link href={ROUTES.CLIENTS}>{t('cancel')}</Link>
            </Button>
          </>
        }
        note={counter}
      >
        <RadioGroup
          label={t('way')}
          value={way}
          onValueChange={(value) => {
            if (isRequestWay(value)) setWay(value);
          }}
          options={[
            { value: REQUEST_WAY.EMAIL, label: t('wayEmail'), description: t('wayEmailDetail') },
            { value: REQUEST_WAY.CODE, label: t('wayCode'), description: t('wayCodeDetail') },
          ]}
        />
        {way === REQUEST_WAY.CODE ? (
          <FormTextField
            control={control}
            name="code"
            label={t('codeLabel')}
            help={t('codeHelp')}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            rules={{ required: t('codeRequired') }}
          />
        ) : (
          <FormTextField
            control={control}
            name="email"
            type="email"
            label={t('emailLabel')}
            help={t('emailHelp')}
            autoComplete="email"
            inputMode="email"
            rules={{
              required: t('emailRequired'),
              pattern: { value: EMAIL_SHAPE, message: t('emailInvalid') },
            }}
          />
        )}
      </RequestCard>
    </form>
  );
}
