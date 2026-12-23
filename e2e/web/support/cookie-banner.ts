import { expect, type Page } from '@playwright/test';

/** The cookie banner (task 223), shown on every page of the tenant site until its reader answers it. */
export const cookieBanner = (page: Page) => page.getByRole('region', { name: 'Cookie-uri pe acest site' });

/**
 * Waits until the cookie banner stands at the window's foot (task 301), before a press on a control that is scrolled
 * into view there.
 *
 * **Why a journey needs it.** The banner is drawn once the page has hydrated, over the strip a control below the fold is
 * scrolled to. Arriving between a press and its release, it takes the release: the browser then gives the click to
 * `BODY`, no handler hears it, and the journey waits out its whole time for a screen nobody asked for. Measured on *Add
 * C1 – C9* with the processor six times slower: two presses lost in three, and none in three once it is awaited, since
 * Playwright then scrolls the control clear of it.
 *
 * Only for a browser that has not answered it: one that has shows no banner, and this would wait for nothing.
 */
export async function untilCookieBanner(page: Page): Promise<void> {
  await expect(cookieBanner(page)).toBeVisible();
}
