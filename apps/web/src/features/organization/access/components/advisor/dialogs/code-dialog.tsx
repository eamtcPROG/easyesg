'use client';

import type { AccessCode } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { generateAccessCodeAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';

/**
 * UC-198's access code (task 119.5; FR-192): **generated only when asked**, inside the dialogue, since a new code
 * replaces the unused one and opening the dialogue must spend nothing. **The code is shown once** — the api keeps only
 * its hash — with when it stops working and that it works once; closing forgets it, and the next opening is a new
 * dialogue that generates a new one.
 *
 * One `useState`, the code this opening was answered: nothing else moves with it, and the wait is the transition's.
 */
export function CodeDialog() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.code`);
  const tCommon = useTranslations('identity');
  const format = useFormatter();
  const { starting, report, closePanel } = useAccess();
  const [pending, startTransition] = useTransition();
  const [code, setCode] = useState<AccessCode | null>(null);

  const generate = () => {
    starting();
    startTransition(async () => {
      const result = await answerOrUnreachable(generateAccessCodeAction());
      if (result.status === API_OUTCOME.Ok) {
        setCode(result.value);
        return;
      }
      report({
        region: NOTICE_REGION.CODE,
        ...failureNotice({
          outcome: result,
          unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
        }),
      });
    });
  };

  return (
    <AccessDialog
      panel={ACCESS_PANEL.CODE}
      title={t('heading')}
      footer={
        code === null ? (
          <Button type="button" busy={pending} onClick={generate}>
            {t('generate')}
          </Button>
        ) : (
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('close')}
          </Button>
        )
      }
    >
      <p className={`t-body ${styles.lede}`}>{t('intro')}</p>
      {code === null ? (
        <p className={`t-body ${styles.lede}`}>{t('replaces')}</p>
      ) : (
        <div className={styles.code}>
          <p className="t-body">{t('label')}</p>
          <output className={`t-heading-2 ${styles.codeValue}`}>{code.code}</output>
          <p className="t-body">{t('once', { time: format.dateTime(code.expiresAt, 'stamp') })}</p>
          <p className="t-body">{t('shownOnce')}</p>
        </div>
      )}
    </AccessDialog>
  );
}
