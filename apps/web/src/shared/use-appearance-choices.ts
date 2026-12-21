import { APPEARANCE, type Appearance } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';

/** One appearance as a control offers it. */
export interface AppearanceOption {
  readonly value: Appearance;
  readonly label: string;
}

/**
 * The three appearances, worded, in the order both controls draw them (task 288) — the account menu's submenu and the
 * compact drawer's rows. **In `shared/` because the two are siblings there**, as `use-locale-names.ts` is. The key is
 * typed over the contract's union, so an appearance the catalogue does not word fails the type check here.
 */
export function useAppearanceChoices(): readonly AppearanceOption[] {
  const t = useTranslations('chrome.appearance.options');
  return Object.values(APPEARANCE).map((value) => ({ value, label: t(value) }));
}
