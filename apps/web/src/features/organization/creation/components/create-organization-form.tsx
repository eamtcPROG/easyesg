'use client';

import { Button, CALLOUT_INTENT, ExpiringCallout, Panel, RadioGroup, useDismissible } from '@easyesg/ui';
import { FormSelect, FormSummary, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import {
  ORGANIZATION_TYPE,
  isOrganizationType,
  type CreateOrganizationRequest,
  type OrganizationType,
} from '@easyesg/contracts';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';
import { useRouter } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { createOrganizationAction } from '../actions/actions';
import styles from './create-organization.module.css';
import { EMAIL_SHAPE } from '@/lib/email-shape';

/**
 * S-04's form — UC-49, FR-13, D-1: creating grants the creator the Organization Administrator
 * role in the same transaction.
 *
 * **Four fields, and which four is a closed decision rather than a reading of the prototype**
 * (`design_spec.md` OQ-20, closed 29 Aug 2026). UC-49's own step 1 says *"legal name, country,
 * contact details"*; §5's Content row says the same; `CreateOrganizationRequestDto` accepts
 * exactly those. The Workspace artboard draws five different ones — IDNO, VAT code, primary
 * activity, reporting currency — and each has an owner elsewhere or none at all: VAT code is
 * FR-106's billing account, IDNO is FR-16's on the reporting entity (S-13, since task 175), activity is FR-17's there,
 * and reporting currency is in no document in the set. OQ-20 carries the evidence.
 *
 * **The organization's first reporting entity is created with it** (UC-49 as amended, task 175), named after it, so
 * a single company never adds the entity it already is — which is why nothing here asks for one.
 *
 * **The country is a select even though the vocabulary holds one entry at MVP.** It is
 * configuration (AD-4) that moves without a redeploy, it selects the legal-form vocabulary the API
 * refuses a request without, and it prints on the report — so hiding it while there is one would
 * make the form silently grow a required field the day a second country registers.
 *
 * **Since task 116.5 it asks what is being set up first** — a company that reports, or an advisory firm that reports
 * for its clients (FR-190; `architecture.md` §12.5.6's task-116 row (8)). The answer is the request's `type`; a firm is
 * founded with no reporting entity and its creator is its Administrator, and its exit is its *Clients* entry, S-41,
 * rather than S-05's overview of periods it does not hold. **Held beside the form rather than in it**, S-39's scope
 * reading: one value with a default and nothing to validate, which the option cards cannot leave unchosen. Only the
 * types this app gives a behaviour of their own are offered — a type the platform registers later arrives as data and
 * as an option here when a screen behaves for it. **Since task 245.3 the third is a monitoring organization** — one that
 * follows its clients' reporting, a lender or a buyer (FR-213; `architecture.md` §12.5.6's task-245 row (6), (9)) —
 * founded as the firm is, with no reporting entity, its exit S-44.
 *
 * States (§5's list for this screen, from §8.1): **loading — initial** is the country read, which
 * is the page's and resolves before this renders · **submitting** (busy button) · **invalid**
 * (inline errors plus the UX-111 summary) · **error — recoverable** (the problem document as
 * received, or the bundled unreachable copy) · **success**, which is the exit to S-05 rather than
 * a message — the next screen states the organization by name, and a toast before a navigation is
 * a message nobody reads (UX-67).
 */
/** What each type's name field and closing note say, and where its founding exits (tasks 116.5, 245.3). */
const TYPE_WORDS = {
  [ORGANIZATION_TYPE.DIRECT_SME]: { nameLabel: 'nameLabel', nameHelp: 'nameHelp', note: 'oneIsEnough' },
  [ORGANIZATION_TYPE.ADVISOR]: { nameLabel: 'firmNameLabel', nameHelp: 'firmNameHelp', note: 'firmNote' },
  [ORGANIZATION_TYPE.MONITOR]: { nameLabel: 'monitorNameLabel', nameHelp: 'monitorNameHelp', note: 'monitorNote' },
} as const satisfies Record<OrganizationType, Record<'nameLabel' | 'nameHelp' | 'note', string>>;

/** A firm's landing is S-40 and a monitor's S-44 (tasks 118.1, 245.3); `/home` would send either there, a redirect later. */
const TYPE_EXIT = {
  [ORGANIZATION_TYPE.DIRECT_SME]: ROUTES.HOME,
  [ORGANIZATION_TYPE.ADVISOR]: ROUTES.CLIENTS,
  [ORGANIZATION_TYPE.MONITOR]: ROUTES.MONITOR_CLIENTS,
} as const satisfies Record<OrganizationType, string>;

export interface CountryOption {
  /** ISO 3166-1 alpha-2, as the API answers it. */
  readonly code: string;
  /** The country's name in the reader's language, resolved by the page from the catalogue. */
  readonly label: string;
}

export interface CreateOrganizationFormProps {
  /** From `GET /organizations/legal-forms` — the countries this route accepts. */
  readonly countries: readonly CountryOption[];
}

/**
 * What the form holds. Contact fields are optional to the API and optional here; `countryCode`
 * carries no empty member, because "not yet chosen" is an absence and `useBoundField` already
 * normalises that to the empty string Radix reserves for its placeholder.
 */
interface CreateOrganizationFields {
  name: string;
  countryCode: string;
  contactEmail: string;
  contactPhone: string;
}

export function CreateOrganizationForm({ countries }: CreateOrganizationFormProps) {
  const t = useTranslations('organization.create');
  const tCommon = useTranslations('identity');
  const tForms = useTranslations('forms');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // A company, until the reader chooses the firm (task 116.5): the type an omitted one means on the api too.
  const [type, setType] = useState<OrganizationType>(ORGANIZATION_TYPE.DIRECT_SME);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next attempt's is a new
  // object and shows again.
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { control, handleSubmit } = useForm<CreateOrganizationFields>({
    mode: 'onTouched',
    // Preselected when there is one, which is the honest reading of a vocabulary with a single
    // member: the field still says which country the organization is being created in, and the
    // reader is not asked to choose from a list of one. With two it opens unchosen and the
    // `required` rule applies.
    defaultValues: {
      name: '',
      countryCode: countries.length === 1 ? countries[0].code : '',
      contactEmail: '',
      contactPhone: '',
    },
  });

  const submit = handleSubmit((fields) => {
    setFailure(null);
    startTransition(async () => {
      // Trimmed and emptied here so the API sees an ABSENT optional field rather than `''`:
      // task 29.1's review found that validating before normalising is how a blank name reaches
      // storage, and the same order applies from this side of the wire.
      const request: CreateOrganizationRequest = {
        name: fields.name.trim(),
        countryCode: fields.countryCode,
        type,
        ...(fields.contactEmail.trim() ? { contactEmail: fields.contactEmail.trim() } : {}),
        ...(fields.contactPhone.trim() ? { contactPhone: fields.contactPhone.trim() } : {}),
      };
      const result = await createOrganizationAction(request);
      if (result.status === API_OUTCOME.Ok) {
        // §5's exit. The API made this organization the session's active one in the same
        // transaction (task 29.1), so `/home` resolves it without this screen naming it in a
        // query string (AD-2, UX-2). The global tier picks up the new name because the action
        // revalidated the `(app)` layout — see `createOrganizationAction`, and note that a
        // `router.refresh()` here would refresh the screen being left rather than the layout
        // above the one being entered.
        router.push(TYPE_EXIT[type]);
        return;
      }
      setFailure(result);
    });
  });

  return (
    <form method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.stack}>
      <FormSummary control={control} title={tForms('summaryTitle')} />

      {shownFailure?.status === API_OUTCOME.Problem ? (
        // The API's own three-part text, as received. `action` is null on purpose: the one refusal
        // this route has — country-not-supported — states its own remedy, and no step here
        // navigates anywhere the detail cannot describe.
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissFailure}
          title={shownFailure.problem.title ?? t('problemTitle')}
          action={null}
        >
          {shownFailure.problem.detail ?? t('problemBody')}
        </ExpiringCallout>
      ) : null}

      {shownFailure?.status === API_OUTCOME.Unreachable ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissFailure}
          title={tCommon('unreachable.title')}
          action={tCommon('unreachable.action')}
        >
          {tCommon('unreachable.body')}
        </ExpiringCallout>
      ) : null}

      <Panel className={styles.panel}>
        {/* What is being set up — §11.5's option cards, as S-39 draws its scope. */}
        <RadioGroup
          label={t('typeLabel')}
          value={type}
          onValueChange={(value) => {
            if (isOrganizationType(value)) setType(value);
          }}
          options={[
            {
              value: ORGANIZATION_TYPE.DIRECT_SME,
              label: t('typeCompany'),
              description: t('typeCompanyDescription'),
            },
            {
              value: ORGANIZATION_TYPE.ADVISOR,
              label: t('typeFirm'),
              description: t('typeFirmDescription'),
            },
            {
              value: ORGANIZATION_TYPE.MONITOR,
              label: t('typeMonitor'),
              description: t('typeMonitorDescription'),
            },
          ]}
        />
        <div className={styles.fields}>
          <FormTextField
            control={control}
            name="name"
            label={t(TYPE_WORDS[type].nameLabel)}
            help={t(TYPE_WORDS[type].nameHelp)}
            autoComplete="organization"
            rules={{
              required: t('nameRequired'),
              maxLength: { value: 200, message: t('nameTooLong') },
            }}
          />
          <FormSelect
            control={control}
            name="countryCode"
            label={t('countryLabel')}
            help={t('countryHelp')}
            placeholder={t('countryPlaceholder')}
            options={countries.map((country) => ({ value: country.code, label: country.label }))}
            rules={{ required: t('countryRequired') }}
          />
          <FormTextField
            control={control}
            name="contactEmail"
            type="email"
            label={t('contactEmailLabel')}
            help={t('contactEmailHelp')}
            autoComplete="email"
            inputMode="email"
            rules={{ pattern: { value: EMAIL_SHAPE, message: t('contactEmailInvalid') } }}
          />
          <FormTextField
            control={control}
            name="contactPhone"
            type="tel"
            label={t('contactPhoneLabel')}
            help={t('contactPhoneHelp')}
            autoComplete="tel"
            inputMode="tel"
            rules={{ maxLength: { value: 40, message: t('contactPhoneTooLong') } }}
          />
        </div>

        <p className={`t-caption ${styles.reassurance}`}>
          {t(TYPE_WORDS[type].note)}
        </p>

        <Button type="submit" busy={pending}>
          {t('submit')}
        </Button>
      </Panel>
    </form>
  );
}
