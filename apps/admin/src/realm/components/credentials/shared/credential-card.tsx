import type { ReactNode } from 'react';
import { SCREEN_CARD_HEADING, ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { stageSection, type CredentialsSection } from '../../../tools/credentials-state';
import { CredentialTrigger, type CredentialTriggerProps } from './credential-trigger';
import { useCredentials } from './credentials-context';
import { SectionNotice } from './section-notice';

/**
 * **Admission test** (`shared-admission-test`): every one of A-19's three region folders draws one.
 *
 * One of the operator's credentials as a card (task 294; `design_spec.md` §5.2 A-19), S-28's row in the console's own
 * card: its heading with a pill saying whether it is in order, what it is, its one act at the end — and beneath, what the
 * last write said and whatever the act opened.
 *
 * **The trigger is drawn at rest and gives way to what it opens**, whose own submit commits it, so one card never shows
 * two controls for one act. Focus follows: the opened form takes it, and the trigger takes it back when the card closes.
 */
export function CredentialCard({
  section,
  title,
  description,
  state,
  trigger,
  children,
}: {
  readonly section: CredentialsSection;
  readonly title: ReactNode;
  readonly description: ReactNode;
  /** A `StatusChip`; absent where whether the credential is in order is not known. */
  readonly state?: ReactNode;
  /** `null` where the card has nothing to offer yet — its read has no answer. */
  readonly trigger: CredentialTriggerProps | null;
  /** What the act opened, or what the card says at rest beneath its heading. */
  readonly children?: ReactNode;
}) {
  const { stage } = useCredentials();
  const isOpen = stageSection(stage) === section;

  return (
    <ScreenCard
      id={`${section}-heading`}
      title={title}
      heading={SCREEN_CARD_HEADING.MINOR}
      description={description}
      state={state}
      action={isOpen || trigger === null ? undefined : <CredentialTrigger section={section} {...trigger} />}
    >
      <SectionNotice section={section} />
      {children === undefined || children === null ? null : (
        <ScreenCardBody>
          {isOpen ? (
            <div className="border-t border-[var(--border-default)] pt-[var(--space-6)]">{children}</div>
          ) : (
            children
          )}
        </ScreenCardBody>
      )}
    </ScreenCard>
  );
}
