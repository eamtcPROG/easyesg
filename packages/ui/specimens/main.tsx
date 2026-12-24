import { createRoot } from 'react-dom/client';
import '../src/styles/tokens.css';
import { BADGE_TONE, BackBar, Breadcrumb, ViewTabs } from '../src/index';
import { DocumentSpecimens } from './documents';
import { FigureAndStepSpecimens } from './figures-and-steps';
import { FormSpecimens } from './form-parts';
import { ListSpecimens } from './lists';
import { MeaningSpecimens } from './meanings';
import { QuestionSpecimens } from './questions';
import { RecordSpecimens } from './records';
import { RowControlSpecimens } from './row-controls';
import './specimens.css';

/**
 * The parts tasks 286, 288, 290, 291, 293 and 294 add, each in the states `design_spec.md` §11.5 gives it, on one page — what the browser suite
 * scans with axe in both schemes (`e2e/web/shared-parts.spec.ts`).
 *
 * **It is a test's page and nothing ships it**: no application imports this folder, and `build.ts` bundles it in
 * memory. It exists because a part may have no screen yet: each is adopted by the task that redraws its screens, and
 * until then a contrast or a name that is wrong would be nobody's to see.
 */
function Specimens() {
  return (
    <div className="region">
      <main className="page">
        <BackBar
          href="#reports"
          text="Back"
          label="Back to Reports"
          breadcrumb={<Breadcrumb label="Breadcrumb" trail={[{ href: '#reports', label: 'Reports' }]} current="Specimens" />}
        />
        <h1 className="t-heading-1">The design review’s parts</h1>
        <ViewTabs
          label="Views of the parts"
          current="all"
          tabs={[
            { key: 'all', href: '#all', name: 'Every part' },
            { key: 'waiting', href: '#waiting', name: 'Waiting', badge: { tone: BADGE_TONE.WAITING, count: 2, label: '2 waiting' } },
          ]}
        />
        <MeaningSpecimens />
        <ListSpecimens />
        <RowControlSpecimens />
        <FormSpecimens />
        <FigureAndStepSpecimens />
        <DocumentSpecimens />
        <RecordSpecimens />
        <QuestionSpecimens />
      </main>
    </div>
  );
}

const root = document.getElementById('root');
if (root === null) throw new Error('specimens: the page has no #root');
createRoot(root).render(<Specimens />);
