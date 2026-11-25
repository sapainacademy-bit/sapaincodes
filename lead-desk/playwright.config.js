import { defineConfig, devices } from '@playwright/test';

// Runs the smoke tests against a local copy of the Lead Desk.
// Opened locally, the page saves to the browser, so no team data is touched.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Optional: use an installed Chrome instead of downloading one, e.g. CHROME_PATH=/usr/bin/google-chrome
    ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {}),
  },
  webServer: {
    command: 'npx serve public --listen 4173 --no-clipboard',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
