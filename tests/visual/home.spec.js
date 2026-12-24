import { expect, test } from '@playwright/test';

test.describe('homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('enforces the transfer limit and lets visitors exclude walking', async ({ page }) => {
    const planner = page.getByRole('form', { name: 'Trip planner' });
    await expect(planner.getByRole('button', { name: /6 stops, 1 transfer/ })).toBeVisible();
    await expect(planner.getByRole('button', { name: /7 stops, 3 transfers/ })).toBeVisible();

    await planner.getByRole('radio', { name: '0', exact: true }).check();
    await expect(planner.getByRole('paragraph').getByText('No trip with at most 0 transfers. The best takes 1.')).toBeVisible();
    await planner.getByRole('radio', { name: '1', exact: true }).check();
    await expect(planner.getByRole('button', { name: /6 stops, 1 transfer/ })).toBeVisible();
    await expect(planner.getByRole('button', { name: /3 transfers/ })).toHaveCount(0);

    await planner.getByLabel('To', { exact: true }).selectOption('job-search');
    await expect(planner.getByRole('button', { name: /Walk.*7 stops, 1 transfer/ })).toBeVisible();
    await planner.getByRole('checkbox').uncheck();
    await expect(planner.getByRole('paragraph').getByText('No route between those stops. Try allowing walking.')).toBeVisible();

    await planner.getByLabel('To', { exact: true }).selectOption('snapshots');
    await expect(planner.getByRole('paragraph').getByText('You’re already there.')).toBeVisible();
  });

  test('plays the train along the selected route and respects reduced motion', async ({ page }) => {
    const map = page.getByRole('group', { name: 'Map of posts and projects on four transit lines' });
    const planner = page.getByRole('form', { name: 'Trip planner' });
    const route = planner.getByRole('button', { name: /7 stops, 3 transfers/ });
    const showMap = planner.getByRole('button', { name: 'Show on map' });
    await route.click();
    await expect(route).toHaveAttribute('aria-pressed', 'true');
    if (await showMap.isVisible()) await showMap.click();

    const train = map.locator('g:has(animateMotion)');
    await expect(train).toHaveCount(1);
    const startingPoint = await train.evaluate(node => node.getCTM().e);
    await expect.poll(() => train.evaluate(node => node.getCTM().e)).not.toBe(startingPoint);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(train).toHaveCount(0);
    await route.click();
    if (await showMap.isVisible()) await showMap.click();
    await expect(train).toHaveCount(0);
  });

  test('filters the timetable and navigates from a station link', async ({ page }) => {
    const posts = page.getByRole('region', { name: 'Timetable' });
    await expect(posts.getByRole('link')).toHaveCount(10);
    await posts.getByRole('button', { name: 'Python Line' }).click();
    await expect(posts.getByRole('link')).toHaveCount(3);
    await expect(posts.getByRole('heading', { name: '2018' })).toHaveCount(0);
    await posts.getByRole('button', { name: 'All lines' }).click();
    await expect(posts.getByRole('link')).toHaveCount(10);

    const map = page.getByRole('group', { name: 'Map of posts and projects on four transit lines' });
    const station = map.getByRole('link', { name: 'Docker Data Container Snapshots' });
    await station.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Docker Data Container Snapshots' })).toBeVisible();
  });

  test('lets a visitor retry a wrong quiz answer', async ({ page }) => {
    const quiz = page.getByRole('region', { name: 'Guess the utility' });
    const wrong = quiz.getByRole('button', { name: 'nohup' });
    await wrong.click();
    await expect(wrong).toBeDisabled();
    await expect(quiz.getByText('Not that one. Try again.')).toBeVisible();

    const right = quiz.getByRole('button', { name: 'timeout' });
    await right.press('Enter');
    await expect(right).toHaveAttribute('aria-pressed', 'true');
    await expect(quiz.getByText('It cancels the command when the clock runs out.')).toBeVisible();
    await expect(quiz.getByRole('button', { name: 'sleep' })).toBeDisabled();
  });
});
