'use client';

import { PROBLEM_TYPE } from '@easyesg/contracts';
import { CALLOUT_INTENT, ExpiringCallout, TextLink, useDismissible } from '@easyesg/ui';
import { FormCheckbox, FormPasswordField, FormSummary, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { Link } from '@/i18n/navigation';
import { signInAction } from '../actions/actions';
import { rememberPendingVerification } from '../../shared/store/pending-verification-store';
import { carryResetAddress } from '../../shared/store/reset-address-store';
import type { SignInFailure } from '../actions/action-results';
import styles from '../../shared/styles/identity-screens.module.css';
import { ROUTES } from '@/lib/routes';
import { CredentialSubmit } from '@/shared/credential-submit';
import { ScriptingRequired } from '@/shared/scripting-required';
import { FocusCard } from '@/shared/focus-card';

/**
 * S-01 · Sign in (FR-4, UC-04) — email + password. Provider sign-in shares this surface per
 * S-01's content list and arrives with its adapters in task 24, exactly as registration left
 * that gap (task 20).
 *
 * States (§8.1 subset): rest · submitting · invalid (inline + UX-111 summary) · error —
 * recoverable, in four wire shapes the API distinguishes and this screen must too:
 *
 *  - the uniform 401 (unknown address and wrong password answer one document, NFR-64) and the
 *    429 throttle — rendered as received, no branch;
 *  - `email-unverified` (OQ-57: the password was CORRECT) — names verification as the blocker
 *    and routes to S-02's resend, with the address handed off the same way registration does;
 *  - `account-locked` — the reset link is the only release before Phase 8 (task 21), so the
 *    action slot routes there instead of a dead "try again".
 *
 * Both ways to S-02's reset request — that one and the password row's — carry the address the field
 * holds, so the request opens with it filled in (`design_spec.md` S-02, amended 28 Sep 2026).
 *
 * Success never renders: the action redirects (UX-38's `?return=` target, or the §4.3 landing
 * — task 25 owns the real membership branch).
 *
 * UX-108: no cognitive test, paste works, `autoComplete="username"`/`"current-password"` is
 * what hands the pair to a password manager.
 */
interface SignInInput {
  email: string;
  password: string;
  /** S-01's *Keep me signed in on this device* (§12.5.6, OQ-35 amended 4 Sep 2026). */
  remember: boolean;
}

/** Light shape check only — the API is authoritative, and NFR-64 keeps its answer uniform. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The provider choices arrive as a **slot** rather than being rendered beside this form.
 *
 * The artboard puts them inside the same card as the credential fields, below the rule — and this
 * is a Client Component while `SocialProviders` is a Server Component that reads the API, so it
 * cannot be imported here. Passing the already-rendered element (with its own `Suspense` boundary)
 * from the page keeps both properties: the artboard's single card, and the streaming the page's own
 * comment argues for — the credential form must not wait on a provider round trip.
 */
export function SignInForm({
  returnTo,
  providers,
}: {
  returnTo?: string;
  providers?: ReactNode;
}) {
  const t = useTranslations('identity.signIn');
  // The reveal toggle's accessible names. `packages/ui` owns no text (UX-79), so the app supplies
  // them — and they belong to no feature, which is why they are `forms` rather than borrowed from
  // whichever screen happened to declare them first.
  const tForms = useTranslations('forms');
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<SignInFailure>(undefined);

  const { control, handleSubmit, getValues } = useForm<SignInInput>({
    mode: 'onTouched',
    // The checkbox needs a declared starting value or its first render is uncontrolled; `false` is
    // also the wire default (§12.5.6), so the form and the API agree without either restating it.
    defaultValues: { remember: false },
  });

  // Read at the press rather than watched, so typing re-renders nothing: only the press needs it.
  const carryAddressToReset = () => carryResetAddress(getValues('email'));

  const submit = handleSubmit((input) => {
    setFailure(undefined);
    startTransition(async () => {
      const result = await answerOrUnreachable(signInAction({ ...input, returnTo }));
      // `undefined` means the redirect won and this tree is already unmounting.
      if (!result) return;
      if (
        result.status === API_OUTCOME.Problem &&
        result.problem.type === PROBLEM_TYPE.EmailUnverified
      ) {
        // OQ-57's exit: the resend challenge needs the address, handed off exactly as
        // registration hands it (session storage, never the URL — constants.ts).
        rememberPendingVerification(input.email);
      }
      setFailure(result);
    });
  });

  // The refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next attempt's is a new
  // object and shows again.
  const [shownFailure, dismissFailure] = useDismissible(failure ?? null);
  const problem = shownFailure?.status === API_OUTCOME.Problem ? shownFailure.problem : null;
  const isUnverified = problem?.type === PROBLEM_TYPE.EmailUnverified;
  const isLocked = problem?.type === PROBLEM_TYPE.AccountLocked;

  return (
    <form method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.stack}>
      <ScriptingRequired />
      <FormSummary control={control} title={tForms('summaryTitle')} />

      {problem ? (
        <ExpiringCallout
          intent={isUnverified ? 'warning' : 'error'}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissFailure}
          title={problem.title ?? t('problemTitle')}
          /* NFR-79's "what now" belongs to the API's `detail`, which always states its own remedy.
              The slot carries something only where this screen owns one the detail cannot express —
              a remedy that NAVIGATES. Until 27 Aug 2026 it fell back to a fixed sentence for every
              other problem, so the throttle refusal arrived with the API's "wait a few minutes"
              directly above this screen's "try again now". (factor-form.tsx made the same fix.) */
          action={
            isUnverified ? (
              <TextLink asChild>
                <Link href={ROUTES.VERIFY}>{t('unverifiedAction')}</Link>
              </TextLink>
            ) : isLocked ? (
              <TextLink asChild>
                <Link href={ROUTES.RESET} onClick={carryAddressToReset}>
                  {t('lockedAction')}
                </Link>
              </TextLink>
            ) : null
          }
        >
          {problem.detail ?? t('problemBody')}
        </ExpiringCallout>
      ) : null}

      {shownFailure?.status === API_OUTCOME.Unreachable ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          title={tCommon('unreachable.title')}
          action={tCommon('unreachable.action')}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissFailure}
        >
          {tCommon('unreachable.body')}
        </ExpiringCallout>
      ) : null}

      <FocusCard
        beneath={
          <p>
            {t('noAccount')}{' '}
            <TextLink asChild>
              <Link href={ROUTES.REGISTER}>{t('register')}</Link>
            </TextLink>
          </p>
        }
      >
        <FormTextField
          control={control}
          name="email"
          label={t('emailLabel')}
          type="email"
          autoComplete="username"
          inputMode="email"
          rules={{
            required: t('emailMissing'),
            pattern: { value: EMAIL_SHAPE, message: t('emailInvalid') },
          }}
        />

        <FormPasswordField
          control={control}
          name="password"
          label={t('passwordLabel')}
          autoComplete="current-password"
          revealLabel={tForms('show')}
          concealLabel={tForms('hide')}
          rules={{ required: t('passwordMissing') }}
          // On the label's row, where the artboard draws it at all three widths — beside the
          // field it concerns rather than adrift below the card (§5's S-01 Layout row, amended
          // 4 Sep 2026).
          labelAction={
            <TextLink asChild className={styles.labelLink}>
              <Link href={ROUTES.RESET} onClick={carryAddressToReset}>
                {t('forgot')}
              </Link>
            </TextLink>
          }
        />

        <FormCheckbox control={control} name="remember" label={t('remember')} />

        <CredentialSubmit busy={pending}>
          {t('submit')}
        </CredentialSubmit>

        {/* Inside the card, below the rule — the artboard's arrangement. Streamed, so an
            unreachable API leaves the credential form standing on its own. */}
        {providers}
      </FocusCard>
    </form>
  );
}
