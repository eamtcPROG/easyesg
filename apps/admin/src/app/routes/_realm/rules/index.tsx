/**
 * A-05 — Factor sets, thresholds, validation rules · PA · UC-80 … UC-82 · Editor (task 67.8)
 *
 * The calculation and rule layer held as configuration (AD-4): emission factor sets per country and window, the
 * conditional-applicability thresholds and the validation rule set, each published for the window it was read in. A
 * factor set replaced in its window and a threshold change each tell the organizations they reach (FR-166). The screen
 * is `features/platform/configuration/`; this route owns which of its three views is open (UX-4, task 294). **The api
 * decides who reads.**
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { RulesConsoleSection } from '~/features/platform/configuration/components/section/rules-console-section';
import { rulesConsoleQuery } from '~/features/platform/configuration/queries/rules-console';
import { readRulesSearch } from '~/features/platform/configuration/tools/rules-search';
import { ScreenWords } from '~/i18n/screen-words';
import rules from '~/messages/ro/rules.json';

export const Route = createFileRoute('/_realm/rules/')({
  validateSearch: readRulesSearch,
  staticData: { reads: () => [openingRead(rulesConsoleQuery())] },
  component: RulesRoute,
});

const WORDS = { rules };

function RulesRoute() {
  return (
    <ScreenWords platform={WORDS}>
      <RulesConsoleSection search={Route.useSearch()} />
    </ScreenWords>
  );
}
