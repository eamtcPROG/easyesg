import type { TaxonomyConsole } from '@easyesg/contracts';
import { Button } from '@easyesg/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { RUNS_MESSAGES } from '../shared/runs-messages';
import { StartRunDialog } from './start-run-dialog';

/**
 * The start of a run over the open pair (task 67.7): its button, and UX-123's blast radius in `StartRunDialog` while it
 * is open. The templates offered are the newer version's, which the run pins the moved reports to.
 */
export function RunsStart({
  console,
  pair,
}: {
  readonly console: TaxonomyConsole;
  readonly pair: { readonly from: string; readonly to: string };
}) {
  const t = useTranslations(RUNS_MESSAGES);
  const [starting, setStarting] = useState(false);
  const templates = console.versions.find((version) => version.version === pair.to)?.templateVersions ?? [];

  return (
    <>
      <div>
        <Button type="button" onClick={() => setStarting(true)}>
          {t('start', pair)}
        </Button>
      </div>
      {starting ? <StartRunDialog pair={pair} templates={templates} onClose={() => setStarting(false)} /> : null}
    </>
  );
}
