/**
 * A-05 — Validation rule definitions · PA · UC-82 · Editor
 *
 * **Not a screen of its own**: the rules are A-05's third view (task 294; `design_spec.md` §4.7). The scaffold's
 * address leads to it, so nothing that ever pointed at it is a dead link.
 */
import { createFileRoute, redirect } from '@tanstack/react-router';
import { RULES_VIEW } from '~/features/platform/configuration/tools/address/rules-search';

export const Route = createFileRoute('/_realm/rules/validation')({
  beforeLoad: () => {
    throw redirect({ to: '/rules', search: { view: RULES_VIEW.VALIDATION } });
  },
});
