'use client';

import { Button, BUTTON_VARIANT, Fieldset } from '@easyesg/ui';
import { FormCheckbox } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import { setStaffClientsAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import type { FirmClient } from '../../../tools/firm-staff';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

interface ClientsFields {
  /** Each open client by id, chosen or not. */
  chosen: Record<string, boolean>;
}

/**
 * UC-197's choice: which of the firm's open clients one colleague may enter (task 116.6; FR-191; §12.5.6's task-116
 * row (7)). Every open client is a choice, a client still waiting for its answer marked so — a scope may be prepared
 * while the request waits, and entry still needs the grant (117.1).
 *
 * **It starts from the colleague's scope as the page was read**, which for a colleague just invited is none: the
 * default is the api's (FR-191 AC-5), and the dialogue adds nothing to it. *Save* replaces the scope with exactly what
 * is ticked, an empty choice included — that is how a colleague is taken off every client.
 *
 * **A saved choice closes the dialogue and is reported at the list's head**; a refusal is the api's, rendered as
 * received above the choice it refused, as the reminder's are.
 */
export function ClientsForm({
  accountId,
  name,
  clients,
  chosen,
}: {
  readonly accountId: string;
  readonly name: string;
  readonly clients: readonly FirmClient[];
  readonly chosen: readonly string[];
}) {
  const t = useTranslations(`${ACCESS_MESSAGES}.clientsDialog`);
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const formId = useId();
  const { starting, report, closePanel } = useAccess();

  const { control, handleSubmit } = useForm<ClientsFields>({
    defaultValues: { chosen: Object.fromEntries(clients.map((client) => [client.id, chosen.includes(client.id)])) },
  });

  const submit = handleSubmit((fields) => {
    starting();
    startTransition(async () => {
      const result = await answerOrUnreachable(setStaffClientsAction({
        accountId,
        // In the firm's order of its clients, which is the order the column names them in.
        clientOrganizationIds: clients.filter((client) => fields.chosen[client.id]).map((client) => client.id),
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
      </form>
    </AccessDialog>
  );
}
