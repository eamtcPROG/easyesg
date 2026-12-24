'use client';

import type { Organization } from '@easyesg/contracts';
import { RecordAsideSection } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { HISTORY_SUBJECT } from '@/client/history/history-subject';
import { HistoryLink } from '@/features/history/components/trigger/history-link';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/**
 * FR-15's attribution — who last changed the record, and when — with the way into S-12 for the organization's own fields
 * (task 84). The link is drawn beside every arm, *nothing recorded yet* included, since the panel says so itself.
 *
 * **Three sentences for three states**, because "nobody has changed it" and "we cannot say who did"
 * are different facts: `lastChange` is null when the trail holds nothing for this record, and its
 * `email` is null when the acting account has since been erased — the trail carries no foreign key
 * by design, so an attribution outlives the person it names (NFR-28). Neither is an error and
 * neither may be rendered as one.
 *
 * The moment is the catalogue's `stamp` format, whose own declaration names audit surfaces as its
 * consumers — a date and a time, from the active locale, with no pattern written here (NFR-26).
 */
export function ProfileHistory({
  lastChange,
  name,
}: {
  readonly lastChange: Organization['lastChange'];
  /** The organization's name, as stored — what the history's panel names under its title. */
  readonly name: string;
}) {
  const t = useTranslations(`${PROFILE_MESSAGES}.attribution`);
  const format = useFormatter();

  const sentence = (): string => {
    if (lastChange === null) return t('unknown');
    const at = format.dateTime(new Date(lastChange.at), 'stamp');
    return lastChange.email ? t('by', { email: lastChange.email, at }) : t('anonymous', { at });
  };

  return (
    <RecordAsideSection id="profile-history" heading={t('title')}>
      <p>{sentence()}</p>
      <HistoryLink request={{ subject: { kind: HISTORY_SUBJECT.ORGANIZATION }, naming: name }} />
    </RecordAsideSection>
  );
}
