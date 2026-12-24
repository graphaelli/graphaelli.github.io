import { expect, test } from '@playwright/test';

test('follows an article stop and copies the original code', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/posts/2015-11-13-docker-data-container-snapshots/');
  const stops = page.getByRole('complementary', { name: 'Stops in this post' });
  const setup = stops.getByRole('link', { name: 'Setup' });
  await setup.click();
  await expect(page).toHaveURL(/#setup$/);
  await expect(page.getByRole('heading', { name: 'Setup' })).toBeInViewport();
  await expect(setup).toHaveAttribute('aria-current', 'location');

  await page.getByRole('button', { name: 'Copy docker code' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Code copied.' })).toHaveCount(1);
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('FROM debian:jessie');
  expect(text).toContain('RUN groupadd -r -g 999 postgres');
});
