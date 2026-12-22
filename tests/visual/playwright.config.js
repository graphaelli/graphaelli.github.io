import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: '.',
  workers: 2,
  use: { baseURL, colorScheme: 'light' },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], deviceScaleFactor: 1 },
    },
  ],
  webServer: {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    command:
      `hugo --gc --minify --cleanDestinationDir --baseURL ${baseURL}/ --destination tests/visual/.site` +
      ' && python3 -m http.server 4173 --bind 127.0.0.1 --directory tests/visual/.site',
    env: { HUGO_ENVIRONMENT: 'production', TZ: 'America/New_York' },
    url: baseURL,
  },
});
