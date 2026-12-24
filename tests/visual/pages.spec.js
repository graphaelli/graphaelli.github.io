import { expect, test } from '@playwright/test';
import { screenshot } from '@visualtests/playwright';

const pages = [
  { name: 'home', path: '/', title: 'g.raphaelli.com' },
  { name: 'posts', path: '/posts/', title: 'Posts' },
  { name: 'about', path: '/about/', title: 'About' },
  {
    name: 'post-with-code',
    path: '/posts/2015-11-13-docker-data-container-snapshots/',
    title: 'Docker Data Container Snapshots',
  },
  {
    name: 'post-with-image',
    path: '/posts/2016-07-21-routetable-transit-gtfs/',
    title: 'Routetable - transit scheduling with GTFS',
  },
];

for (const { name, path, title } of pages) {
  test(name, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    await expect(page).toHaveTitle(path === '/' ? title : `${title} - g.raphaelli.com`);
    await expect(page.getByRole('main')).toBeVisible();
    if (name === 'home') {
      await expect(page.getByRole('group', { name: 'Map of posts and projects on four transit lines' }).getByRole('link')).toHaveCount(14);
    }
    if (name === 'post-with-code') {
      await expect(page.getByRole('button', { name: 'Copy docker code' }).first()).toBeVisible();
    }
    await screenshot(page, name, { testInfo, fullPage: true });
  });
}
