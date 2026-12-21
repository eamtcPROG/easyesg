import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readEntityList } from '@/server/data/entities';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { applyEntityView, readEntityView } from '../../tools/entities';
import { EntitiesHeading } from '../heading/entities-heading';
import { EntitiesNotPermitted } from '../states/entities-not-permitted';
import { EntitiesUnreachable } from '../states/entities-unreachable';
import styles from '../styles/entities.module.css';
import { EntitiesList } from './entities-list';

/**
 * S-13's index region: the reads, and which of §8.1's arms applies (UC-52 … UC-55; cut
 * out of the route by task 134's parent-close review). The query string is in hand and the read is
 * an API round trip, so they run together (`async-parallel`). **The screen never computes the
 * caller's role** — the writes are `@RequiresRole(ORGANIZATION_ADMINISTRATOR)` and the reads are
 * open to every member, so this renders what it is given and the record's own refusal names the
 * boundary. Legal-form keys are resolved to words here, where the catalogue object can be indexed
 * — S-04's page records why a translator call cannot take a value configuration supplies.
 */
export async function EntitiesSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, messages] = await Promise.all([searchParams, readEntityList(), getMessages()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <EntitiesNotPermitted />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <EntitiesUnreachable />;
  } else {
    const view = readEntityView(query);
    const page = applyEntityView({ rows: read.rows, view });
    const legalForms: Readonly<Record<string, string>> = messages.vocabulary.legalForms;
    body = <EntitiesList page={page} view={view} legalForms={legalForms} />;
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      <EntitiesHeading />
      {body}
    </div>
  );
}
