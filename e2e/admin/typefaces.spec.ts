import { expect, test } from '../support/test';

/**
 * The console's two typefaces, as files it serves (UX-82, UX-84; task 285).
 *
 * The cascade names Onest and IBM Plex Mono and delivers neither: each app imports the faces itself. The console did
 * not, and fell back to the operating system's font with nothing failing — a missing face is not an error to a
 * browser, to TypeScript or to the build. So this asks the built bundle for each delivered weight, and for one letter
 * of each script the product is read in: a weight that is not declared answers no face, a file that is not served
 * rejects — which is how the first repair failed, every face declared and no file in the bundle — and a subset left
 * out, UX-84's silent failure, answers fewer than three.
 */
const DELIVERED = [
  { family: 'Onest', weights: [400, 500, 600, 700] },
  { family: 'IBM Plex Mono', weights: [400, 500] },
] as const;

/** Latin, the comma-below *ș* of Romanian's extended Latin, and Cyrillic — a subset each. */
const ONE_LETTER_PER_SUBSET = 'așЖ';

test('the console serves its typefaces, in every delivered weight and script', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Autentificare operator' })).toHaveCSS('font-family', /^Onest/);

  for (const { family, weights } of DELIVERED) {
    for (const weight of weights) {
      const loaded = await page.evaluate(
        async ({ font, text }) => (await document.fonts.load(font, text)).map((face) => face.status),
        { font: `${weight} 16px "${family}"`, text: ONE_LETTER_PER_SUBSET },
      );
      expect(loaded, `${family} ${weight}`).toEqual(['loaded', 'loaded', 'loaded']);
    }
  }
});
