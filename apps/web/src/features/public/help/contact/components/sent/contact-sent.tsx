'use client';

import { CALLOUT_INTENT, Callout, TextLink } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/**
 * S-34's `ready — sent` (task 77): the reference the reader quotes — a reference shown on purpose, which the
 * user-facing-text rule permits — where its copy went (task 236), that its files are being checked (task 237), and the way back to the library. **Focus moves to it** when it replaces the form, so a
 * keyboard or screen-reader reader is told the request went rather than left on a field that is gone.
 */
export function ContactSent({
  reference,
  copiedTo,
  withFiles,
  grantedAccess,
}: {
  readonly reference: string;
  /** The address the sender's copy goes to (task 236). */
  readonly copiedTo: string;
  /** Whether files went with the request (task 237), which are checked before support can open them. */
  readonly withFiles: boolean;
  /** Whether support was let into the named report with it (task 238). */
  readonly grantedAccess: boolean;
}) {
  const t = useTranslations(CONTACT_MESSAGES);
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => region.current?.focus(), []);

  return (
    <div ref={region} tabIndex={-1}>
      <Callout
        intent={CALLOUT_INTENT.SUCCESS}
        title={t('sent.title')}
        action={
          <TextLink asChild>
            <Link href={ROUTES.HELP_CENTRE}>{t('sent.action')}</Link>
          </TextLink>
        }
      >
        {`${t('sent.body', { reference })} ${t('copy', { email: copiedTo })}`}
        {withFiles ? <p className={styles.sentFiles}>{t('sent.files')}</p> : null}
        {grantedAccess ? <p className={styles.sentFiles}>{t('sent.access')}</p> : null}
      </Callout>
    </div>
  );
}
