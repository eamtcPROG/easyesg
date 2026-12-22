import { UnboundedText } from './unbounded-text';

/**
 * An address in a table's column (task 294): where it does not fit, it breaks before its `@` first, so the name stays
 * whole and the domain stands beneath it. Left alone a browser breaks an address at a hyphen or not at all.
 *
 * **A break opportunity rather than a character**, so the address is copied, searched and read aloud as it is written.
 *
 * **In `shared/` on that folder's admission test**: both contexts' lists name people by their addresses.
 */
export function EmailAddress({ email }: { readonly email: string }) {
  const at = Math.max(email.lastIndexOf('@'), 0);
  return (
    <UnboundedText>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </UnboundedText>
  );
}
