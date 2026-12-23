'use client';

import { CREDENTIALS_SECTION } from '../../tools/credentials-state';
import { RowNotice } from '../shared/row-notice';
import { FactorStepBody } from './factor-step-body';

/**
 * The factor row, open: what just happened, then whichever of its five steps the screen's stage names, so a refusal is
 * read beside its form.
 *
 * **Which step this is, is the row's to draw** (task 289): its strip stands between the row's summary and this.
 */
export function FactorStep() {
  return (
    <>
      <RowNotice section={CREDENTIALS_SECTION.FACTOR} />
      <FactorStepBody />
    </>
  );
}
