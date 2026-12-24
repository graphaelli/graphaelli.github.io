import { expect, test } from '@playwright/test';

test.describe('homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('fits the station map in the initial viewport', async ({ page }) => {
    const map = page.getByRole('group', { name: 'Map of posts and projects on four transit lines' });
    await expect(map.getByRole('link')).toHaveCount(14);
    await expect(map).toBeInViewport({ ratio: 1 });
  });

  test('fits the map and its station labels on a 320 by 700 viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.evaluate(() => document.fonts.ready);
    const map = page.getByRole('group', { name: 'Map of posts and projects on four transit lines' });
    const stations = map.getByRole('link');
    await expect(stations).toHaveCount(14);
    await expect(map).toBeInViewport({ ratio: 1 });
    for (const station of await stations.all()) {
      await expect(station).toBeInViewport({ ratio: 1 });
    }

    const coveredLabels = await map.evaluate(svg => {
      const signs = [...svg.querySelectorAll('.line-sign')].map(sign => sign.getBoundingClientRect());
      return [...svg.querySelectorAll('a tspan')].filter(label => {
        const row = label.getBoundingClientRect();
        return signs.some(sign =>
          sign.left < row.right && sign.right > row.left && sign.top < row.bottom && sign.bottom > row.top
        );
      }).map(label => label.textContent);
    });
    expect(coveredLabels).toEqual([]);
  });

  test('runs trains on all four lines and lets visitors pause them', async ({ page }) => {
    const map = page.getByRole('group', { name: 'Map of posts and projects on four transit lines' });
    const motions = map.locator('animateMotion[repeatCount="indefinite"]');
    await expect(motions).toHaveCount(4);
    const positions = () => motions.evaluateAll(nodes => nodes.map(node => {
      const { e: x, f: y } = node.parentElement.getCTM();
      return [x, y];
    }));
    const start = await positions();
    await expect.poll(async () => (await positions()).every(([x, y], index) =>
      Math.hypot(x - start[index][0], y - start[index][1]) > 1
    )).toBe(true);

    await page.getByRole('button', { name: 'Pause trains' }).click();
    expect(await map.evaluate(node => node.animationsPaused())).toBe(true);
    await page.getByRole('button', { name: 'Resume trains' }).click();
    expect(await map.evaluate(node => node.animationsPaused())).toBe(false);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(motions).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pause trains' })).toBeHidden();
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
