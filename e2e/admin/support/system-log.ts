import type { Locator, Page } from '@playwright/test';

/**
 * A-08's *Jurnalul de sistem*, reached as an operator reaches it: the screen from the navigation, then its second view
 * by its tab (task 294). Answers the log's table.
 *
 * The log is append-only and shared by every suite, so what a journey looks for in it is filtered to its own operator.
 */
export async function openSystemLog(page: Page): Promise<Locator> {
  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Conturi de administrator' })
    .click();
  await page.waitForURL('**/accounts');
  await openView(page, 'Jurnalul de sistem');
  await page.waitForURL(/\/accounts\?view=log$/u);
  return page.getByRole('table', { name: 'Intrările jurnalului de sistem, cele mai noi primele' });
}

/** Another view of the open screen, by its tab. */
export async function openView(page: Page, name: string): Promise<void> {
  const tab = page.getByRole('navigation', { name: 'Părțile paginii' }).getByRole('link', { name, exact: true });
  await tab.click();
  await tab.and(page.locator('[aria-current="page"]')).waitFor();
}
