'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HISTORY_SUBJECT } from '@/client/history/history-subject';
import { useHistory } from '@/features/history/components/provider/history-context';
import { HistoryLink } from '@/features/history/components/trigger/history-link';
import { FIELD_MESSAGES, SITE_MESSAGES } from '../shared/step-messages';
import styles from '../styles/site.module.css';

/**
 * S-12's way in from a site (task 292; UX-68): one line for the card, which opens on the fields that changed — a trail is
 * a field's, so each leads to its own. A single changed field needs no list, and a reader who may not read the trail is
 * offered neither.
 */
export function SiteHistory({ reportId, fields }: { readonly reportId: string; readonly fields: readonly DisclosureField[] }) {
  const t = useTranslations(SITE_MESSAGES);
  const tField = useTranslations(FIELD_MESSAGES);
  const history = useHistory();
  const changed = fields.filter((field) => field.changeCount > 0);
  if (history === null || changed.length === 0) return null;

  const trail = changed.map((field) => {
    const naming = field.label ?? tField('unnamed');
    const { elementKey, dimensionKey, ordinal } = field;
    return {
      elementKey,
      naming,
      link: (
        <HistoryLink
          count={field.changeCount}
          request={{ subject: { kind: HISTORY_SUBJECT.VALUE, reportId, elementKey, dimensionKey, ordinal }, naming }}
        />
      ),
    };
  });
  if (trail.length === 1) return trail[0]?.link;

  return (
    <details className={styles.changed}>
      <summary>
        <History aria-hidden="true" />
        <span>{t('changed', { count: trail.length })}</span>
      </summary>
      <ul>
        {trail.map(({ elementKey, naming, link }) => (
          <li key={elementKey}>
            <span>{naming}</span>
            {link}
          </li>
        ))}
      </ul>
    </details>
  );
}
