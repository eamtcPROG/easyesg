import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * How the interface is drawn for an account, consumer side (task 288; FR-9; `design_spec.md` §4.2) — the mirror of
 * `apps/api`'s `APPEARANCE`, which the api derives its contract enum from and may not import from here
 * (`membership.ts`'s reason). **What it adds over the generated union is the runtime value**: the account menu draws one
 * choice per member and words each by it. Held to the generated enum at compile time.
 */
export const APPEARANCE = {
  LIGHT: 'light',
  DARK: 'dark',
  /** As the device prefers — what every account starts with. */
  AUTOMATIC: 'automatic',
} as const;

export type Appearance = (typeof APPEARANCE)[keyof typeof APPEARANCE];

const APPEARANCES: readonly string[] = Object.values(APPEARANCE);

/** Is this unvalidated value one of them — a sealed session's, or a menu's. */
export const isAppearance = (value: unknown): value is Appearance =>
  typeof value === 'string' && APPEARANCES.includes(value);

export const APPEARANCE_MIRRORS_WIRE: SameSet<
  Appearance,
  components['schemas']['ChooseAppearanceRequestDto']['appearance']
> = true;
