import { expect, type Locator } from '../../support/test';

/**
 * A site's map as a journey finds it (tasks 292, 315, 316), on the report's card, on the company's record and in the larger
 * one's dialogue alike — read by both screens' journeys.
 */
export const siteMap = (within: Locator): Locator => within.getByRole('group', { name: 'Harta amplasamentului 1' });

/**
 * Drawn once its canvas is there and nothing says it is still on its way. **Scrolled to until it holds**: coming near is
 * what fetches the map, and the place kept for it is replaced by it in the middle of the scroll.
 */
export async function untilDrawn(within: Locator): Promise<void> {
  await expect(async () => {
    await siteMap(within).scrollIntoViewIfNeeded({ timeout: 2_000 });
  }).toPass();
  await expect(siteMap(within).locator('canvas')).toBeVisible();
  await expect(siteMap(within).getByText('Se încarcă harta')).toHaveCount(0);
}
