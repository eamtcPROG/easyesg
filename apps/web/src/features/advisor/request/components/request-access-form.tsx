'use client';

import { Button, BUTTON_VARIANT, ExpiringCallout, Panel, TextLink, useDismissible } from '@easyesg/ui';
import { FormSummary, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from '@/i18n/navigation';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { EMAIL_SHAPE } from '@/lib/email-shape';
import { noticeFromOutcome } from '@/lib/notice';
import { ROUTES } from '@/lib/routes';
import { requestClientAccessAction } from '../actions/actions';
import { REQUEST_ACCESS_MESSAGES } from './request-access-messages';
import styles from './request-access.module.css';

/**
 * S-41's form (task 116.7; UC-198, FR-192; `design_spec.md` S-41): the client's Administrator's address, what the
 * request does, and *send request*.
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
 * **One `useState` for the outcome**, success or refusal: they are one value with a lifecycle, never true at once. The
 * address is cleared on a success, so the form is ready for the next client.
 */
interface RequestFields {
  email: string;
}

export function RequestAccessForm() {
  const t = useTranslations(REQUEST_ACCESS_MESSAGES);
  const tForms = useTranslations('forms');
  const consequencesHeading = useId();
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<ApiOutcome<null> | null>(null);
  // Leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next press's outcome is a new object.
  const [shown, dismiss] = useDismissible(outcome);

  const { control, handleSubmit, reset } = useForm<RequestFields>({
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  const submit = handleSubmit((fields) => {
    setOutcome(null);
    startTransition(async () => {
      const result = await requestClientAccessAction({ email: fields.email.trim() });
      setOutcome(result);
      if (result.status !== API_OUTCOME.Ok) return;
      reset();
    });
  });

  const notice =
    shown === null
      ? null
      : noticeFromOutcome({
          outcome: shown,
          success: { title: t('sent.title'), body: t('sent.body') },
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
            shown?.status === API_OUTCOME.Ok ? (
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

      <Panel className={styles.panel}>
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

        {/* What the request does, stated before it is sent (S-41): asked, nothing readable until granted, none opened
            until chosen. */}
        <section className={styles.consequences} aria-labelledby={consequencesHeading}>
          <h2 id={consequencesHeading} className={`t-heading-3 ${styles.consequencesTitle}`}>
            {t('consequences.title')}
          </h2>
          <ul className={`t-body ${styles.consequenceList}`}>
            <li>{t('consequences.asked')}</li>
            <li>{t('consequences.nothingUntilGranted')}</li>
            <li>{t('consequences.noneUntilChosen')}</li>
          </ul>
        </section>

        <div className={styles.actions}>
          <Button type="submit" busy={pending}>
            {t('submit')}
          </Button>
          <Button asChild variant={BUTTON_VARIANT.SUBTLE}>
            <Link href={ROUTES.CLIENTS}>{t('cancel')}</Link>
          </Button>
        </div>
      </Panel>
    </form>
  );
}
