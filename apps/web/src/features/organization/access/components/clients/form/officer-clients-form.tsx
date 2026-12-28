'use client';

import { Button, BUTTON_VARIANT, Fieldset } from '@easyesg/ui';
import { FormCheckbox } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import { setOfficerClientsAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import type { FirmClient } from '../../../tools/firm-staff';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

interface OfficerClientsFields {
  /** Every client, now and as the monitor adds them — FR-214's default, and the first choice. */
  everyClient: boolean;
  /** Each assignable client by id, chosen or not; read only when `everyClient` is not ticked. */
  chosen: Record<string, boolean>;
}

/**
 * UC-217 step 2's choice: which of a monitoring organization's clients one officer follows (task 245.3; FR-214;
 * `architecture.md` §12.5.6's task-245 row (8), (9)). **The firm's clients dialogue with *all clients* as its first
 * choice**: ticked, the officer follows every client, those added later included, and the list beneath is not offered;
 * cleared, exactly the clients ticked beneath it — none included, which leaves the officer following nobody.
 *
 * **It starts from the officer's limit as the page was read**, which for an officer no limit names is *all clients*. A
 * client still waiting for its company's answer is offered and marked so — the request names its organization; a
 * request waiting for a company to register names none and is not offered (row (8)).
 *
 * **A saved choice closes the dialogue and is reported at the list's head**; a refusal is the api's, rendered as received
 * above the choice it refused, as the firm's are. Its own form rather than a flag on `ClientsForm`, since the first
 * choice changes its anatomy (UX-89).
 */
export function OfficerClientsForm({
  accountId,
  name,
  clients,
  everyClient,
  chosen,
}: {
  readonly accountId: string;
  readonly name: string;
  readonly clients: readonly FirmClient[];
  readonly everyClient: boolean;
  readonly chosen: readonly string[];
}) {
  const t = useTranslations(`${ACCESS_MESSAGES}.officerDialog`);
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const formId = useId();
  const { starting, report, closePanel } = useAccess();

  const { control, handleSubmit } = useForm<OfficerClientsFields>({
    defaultValues: {
      everyClient,
      chosen: Object.fromEntries(clients.map((client) => [client.id, chosen.includes(client.id)])),
    },
  });
  const following = useWatch({ control, name: 'everyClient' });

  const submit = handleSubmit((fields) => {
    starting();
    startTransition(async () => {
      const result = await answerOrUnreachable(setOfficerClientsAction({
        accountId,
        // `null` lifts the limit; otherwise the monitor's order of its clients, which is the order the column names them.
        clientOrganizationIds: fields.everyClient
          ? null
          : clients.filter((client) => fields.chosen[client.id]).map((client) => client.id),
      }));
      if (result.status === API_OUTCOME.Ok) {
        // Reported first, then closed: the dialogue's closing clears only a notice of its own region.
        report({
          region: NOTICE_REGION.LIST,
          ...successNotice({ copy: { title: t('saved', { name }), body: t('savedBody') } }),
        });
        closePanel();
        return;
      }
      report({
        region: NOTICE_REGION.CLIENTS,
        ...failureNotice({
          outcome: result,
          unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
        }),
      });
    });
  });

  return (
    <AccessDialog
      panel={ACCESS_PANEL.CLIENTS}
      title={t('heading', { name })}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>{t('intro')}</p>
      <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
        <FormCheckbox control={control} name="everyClient" label={t('all')} help={t('allHelp')} />
        {following ? null : (
          <Fieldset legend={t('legend')}>
            {clients.map((client) => (
              <FormCheckbox
                key={client.id}
                control={control}
                name={`chosen.${client.id}`}
                label={client.name ?? t('unnamed')}
                help={client.waiting ? t('waiting') : undefined}
              />
            ))}
          </Fieldset>
        )}
      </form>
    </AccessDialog>
  );
}
