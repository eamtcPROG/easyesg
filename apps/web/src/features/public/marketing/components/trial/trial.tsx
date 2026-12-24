'use client';

import { useState, type ReactNode } from 'react';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { TRIAL_ANSWER, type TrialAnswer } from '../../tools/trial-answer';
import { TrialChoices } from './trial-choices';
import { TrialQuestion } from './trial-question';
import { TrialReport } from './trial-report';
import styles from './trial.module.css';

/**
 * The question and the report it writes into, side by side: choosing an answer asks its question, and the report marks
 * the lines that answer fills.
 *
 * Client state and nothing else — what is typed here leaves the page with the reader. The heading arrives rendered,
 * since the choices stand on its line.
 */
export function Trial({ title }: { readonly title: ReactNode }) {
  const [answer, setAnswer] = useState<TrialAnswer>(TRIAL_ANSWER.NUMBER);
  const [typed, setTyped] = useState(String(SAMPLE_REPORT.kilowattHours));

  return (
    <>
      <div className={styles.head}>
        {title}
        <TrialChoices answer={answer} onChoose={setAnswer} />
      </div>
      <div className={styles.demo}>
        <TrialQuestion answer={answer} typed={typed} onType={setTyped} />
        <TrialReport answer={answer} kilowattHours={Number(typed)} />
      </div>
    </>
  );
}
