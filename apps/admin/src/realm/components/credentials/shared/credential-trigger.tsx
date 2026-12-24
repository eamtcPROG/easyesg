import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { cardMayOpen, type CredentialsSection, type OpenableStage } from '../../../tools/credentials-state';
import { useCredentials } from './credentials-context';
import { useFocusOnArrival } from './use-focus-on-arrival';

export interface CredentialTriggerProps {
  readonly label: string;
  readonly stage: OpenableStage;
}

/**
 * **Admission test** (`shared-admission-test`): the card every region folder draws carries it.
 *
 * A credential's one act at rest, at the end of its card's heading: the press that opens the card.
 *
 * **It is inert while another card's write runs or its codes are on screen** (`cardMayOpen`), said by the control
 * rather than by a press that does nothing. **It takes the focus back when its card closes.**
 */
export function CredentialTrigger({ section, label, stage }: CredentialTriggerProps & { readonly section: CredentialsSection }) {
  const credentials = useCredentials();
  const ref = useFocusOnArrival<HTMLButtonElement>(credentials.returnTo === section);

  return (
    <Button
      ref={ref}
      type="button"
      variant={BUTTON_VARIANT.SECONDARY}
      disabled={!cardMayOpen(credentials)}
      onClick={() => credentials.open(stage)}
    >
      {label}
    </Button>
  );
}
