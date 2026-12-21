'use client';

import { MEMBERSHIP_ROLE, ORGANIZATION_TYPE } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ACCESS_ROW_KIND } from '../../../tools/access';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { CLIENTS_DIALOG, CLIENTS_STATE, FIRM_ARM, clientsOf, followsEveryClient } from '../../../tools/firm-staff';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { usePeople } from '../../shared/people-context';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { ClientsForm } from '../form/clients-form';
import { OfficerClientsForm } from '../form/officer-clients-form';
import { ClientsNotice } from '../states/clients-notice';

/**
 * An advisory firm's colleague's clients (task 116.6; FR-191, UC-197; `design_spec.md` S-16's firm half) — a dialogue
 * over the list, open while the address names it with the colleague's account (`?panel=clients&person=…`, UX-4).
 * This picks its arm; the form is the one with something to press.
 *
 * **Drawn for a firm alone**, and only from what the section read: the person is looked for among the rows on this
 * page, since a row's control is how the dialogue is opened, and an address naming anyone else — an administrator,
 * whom no scope binds, an invitation, or someone not on the page — opens the state saying so rather than a form the
 * api would refuse. **The firm with no client yet** is told where clients come from.
 *
 * **Since task 245.3 a monitoring organization's officer too** (FR-214): the same dialogue in the officer's words, its
 * form offering *all clients* first (`architecture.md` §12.5.6's task-245 row (9)) — `OfficerClientsForm`, since its
 * anatomy differs by that first choice.
 */
export function ClientsMember() {
  const { panel, clientsPerson } = useAccess();
  const { firm, page } = usePeople();
  const dialog = firm.arm === FIRM_ARM.NOT_FIRM ? CLIENTS_DIALOG[ORGANIZATION_TYPE.ADVISOR] : CLIENTS_DIALOG[firm.follower];
  const t = useTranslations(`${ACCESS_MESSAGES}.${dialog}`);

  if (firm.arm === FIRM_ARM.NOT_FIRM) return null;

  const person = page.rows.find(
    (row) =>
      row.kind === ACCESS_ROW_KIND.MEMBER &&
      row.accountId === clientsPerson &&
      row.role !== MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  );

  let body: ReactNode;
  if (firm.arm === FIRM_ARM.UNREADABLE) body = <ClientsNotice state={CLIENTS_STATE.UNAVAILABLE} dialog={dialog} />;
  else if (person === undefined || person.kind !== ACCESS_ROW_KIND.MEMBER) body = <ClientsNotice state={CLIENTS_STATE.UNKNOWN_PERSON} dialog={dialog} />;
  else if (firm.clients.length === 0) body = <ClientsNotice state={CLIENTS_STATE.NO_CLIENTS} dialog={dialog} />;
  else {
    // Keyed on the opening and the person, so each opening starts from their scope as the page was read: the form lives
    // outside the dialogue's content, which unmounts on close, and its choice is read once, at mount.
    const opening = panel === ACCESS_PANEL.CLIENTS ? `open:${person.accountId}` : 'closed';
    if (firm.follower === ORGANIZATION_TYPE.MONITOR) {
      return (
        <OfficerClientsForm
          key={opening}
          accountId={person.accountId}
          name={person.displayName}
          clients={firm.clients}
          everyClient={followsEveryClient({ region: firm, accountId: person.accountId })}
          chosen={clientsOf({ region: firm, accountId: person.accountId }).map((client) => client.id)}
        />
      );
    }
    return (
      <ClientsForm
        key={opening}
        accountId={person.accountId}
        name={person.displayName}
        clients={firm.clients}
        chosen={clientsOf({ region: firm, accountId: person.accountId }).map((client) => client.id)}
      />
    );
  }

  return (
    <AccessDialog panel={ACCESS_PANEL.CLIENTS} title={t('headingAnyone')}>
      {body}
    </AccessDialog>
  );
}
