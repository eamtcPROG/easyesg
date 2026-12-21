'use client';

import { ORGANIZATION_TYPE, isOrganizationType, type OrganizationType } from '@easyesg/contracts';
import { RadioMark } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { CREATE_ORGANIZATION_MESSAGES } from './create-organization-messages';
import styles from './create-organization.module.css';

/**
 * Only the types this app gives a behaviour of their own: a type the platform registers later arrives as data, and as a
 * row here when a screen behaves for it.
 */
const KINDS = [
  { type: ORGANIZATION_TYPE.DIRECT_SME, label: 'typeCompany', description: 'typeCompanyDescription' },
  { type: ORGANIZATION_TYPE.ADVISOR, label: 'typeFirm', description: 'typeFirmDescription' },
  { type: ORGANIZATION_TYPE.MONITOR, label: 'typeMonitor', description: 'typeMonitorDescription' },
] as const;

/**
 * What S-04 is setting up — a company, a firm or a monitor — as one list across the top of the card (task 287).
 *
 * **Its own component, over the inventory's radio**, and not `RadioGroup`: that draws an answer per card, which S-39 and
 * S-41 keep, and one question drawn two ways by a prop is what its docblock refuses. Only this screen joins them into a
 * list, so the list is this screen's (UX-89) — the platform's radios under one name, so the arrow keys and *"2 of 3"* are
 * the browser's as they are there.
 */
export function OrganizationKinds({
  value,
  onValueChange,
}: {
  readonly value: OrganizationType;
  readonly onValueChange: (value: OrganizationType) => void;
}) {
  const t = useTranslations(CREATE_ORGANIZATION_MESSAGES);
  const id = useId();
  const labelId = `${id}-label`;

  return (
    <div className={styles.kinds}>
      <span id={labelId} className={styles.kindsLabel}>
        {t('typeLabel')}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className={styles.kindList}>
        {KINDS.map((kind) => (
          <label key={kind.type} htmlFor={`${id}-${kind.type}`} className={styles.kind}>
            <RadioMark
              id={`${id}-${kind.type}`}
              name={id}
              value={kind.type}
              checked={kind.type === value}
              onChange={(event) => {
                if (isOrganizationType(event.target.value)) onValueChange(event.target.value);
              }}
            />
            <span className={styles.kindWords}>
              <span className={styles.kindName}>{t(kind.label)}</span>
              <span className={styles.kindDescription}>{t(kind.description)}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
