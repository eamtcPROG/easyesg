import { getMessages } from 'next-intl/server';
import { readEntityRecord } from '@/server/data/entities';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { HistoryScope } from '@/features/history/components/provider/history-scope';
import { countryOptions } from '../../tools/countries';
import { legalFormOptions } from '../../tools/legal-forms';
import { EntityRecordForm } from '../form/entity-record-form';
import { EntitiesHeading } from '../heading/entities-heading';
import { EntitiesNotPermitted } from '../states/entities-not-permitted';
import { EntityNotFound } from '../states/entity-not-found';
import styles from '../styles/entities.module.css';

/**
 * S-13's record in its **edit** mode (UC-52 … UC-55; cut out of the route by task 137, `shell-composes-only`): the read,
 * and which of §8.1's arms applies — refused, not found, or the record's form. A failed read is the second
 * (`EntityNotFound` says why). **The first two stand under the list's heading**, there being no entity to name the page
 * by.
 */
export async function EntityRecordSection({ entityId }: { readonly entityId: string }) {
  const [read, messages] = await Promise.all([readEntityRecord(entityId), getMessages()]);

  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    return (
      <div className={styles.screen} data-sunken-ground>
        <EntitiesHeading />
        <EntitiesNotPermitted />
      </div>
    );
  }

  if (read.status === TENANT_READ.UNREACHABLE) {
    return (
      <div className={styles.screen} data-sunken-ground>
        <EntitiesHeading />
        <EntityNotFound />
      </div>
    );
  }

  // The organization's country's forms, and no other's (task 168).
  const legalForms = legalFormOptions({
    vocabulary: read.countries,
    countryCode: read.countryCode,
    labels: messages.vocabulary.legalForms,
  });
  // The countries a site may be in (tasks 180.1, 316) — the same set B1's `CountryOfSite` offers.
  const countries = countryOptions({ home: read.countryCode, labels: messages.vocabulary.countries });

  return (
    <div className={styles.screen} data-sunken-ground>
      {/* The record's change history (S-12; task 84), offered in its side column to a member who may read the trail. */}
      <HistoryScope>
        <EntityRecordForm
          entity={read.entity}
          activity={read.activity}
          suggestions={read.suggestions}
          legalForms={legalForms}
          countries={countries}
          periods={read.periods}
        />
      </HistoryScope>
    </div>
  );
}
