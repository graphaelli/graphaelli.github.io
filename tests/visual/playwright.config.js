import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const baseURL = `http://127.0.0.1:${port}`;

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
      `hugo server --environment production --minify --baseURL ${baseURL}/ --port ${port}` +
      ' --appendPort=false --renderToMemory --watch=false --disableLiveReload',
    env: { TZ: 'America/New_York' },
    url: baseURL,
  },
});
