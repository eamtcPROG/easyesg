/**
 * A-24 — The platform's status · PA · Record (task 233)
 *
 * What S-32 reports about the platform — its state, a message in each language and planned maintenance — kept as store
 * data an operations administrator publishes with no release (`architecture.md` §12.5.6's task-233 row). The screen is
 * `features/platform/admin/platform-status/`; this route holds no addressable state, the record being the whole screen.
 *
 * **The realm guard admits any operator; the api decides who reads.** An operator whose roles do not hold
 * `platform_status.publish` who follows a link here sees §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { PlatformStatusSection } from '~/features/platform/admin/platform-status/components/record/section/platform-status-section';
import { platformStatusQuery } from '~/features/platform/admin/platform-status/queries/platform-status';
import { ScreenWords } from '~/i18n/screen-words';
import names from '~/messages/ro/names.json';
import platformStatus from '~/messages/ro/platform-status.json';

export const Route = createFileRoute('/_realm/platform-status')({
  staticData: { reads: () => [openingRead(platformStatusQuery())] },
  component: PlatformStatusRoute,
});

const WORDS = { names, platformStatus };

function PlatformStatusRoute() {
  return (
    <ScreenWords platform={WORDS}>
      <PlatformStatusSection />
    </ScreenWords>
  );
}
