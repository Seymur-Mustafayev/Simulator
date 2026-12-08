import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:5173',
    // PW_CHANNEL=msedge (or chrome) uses an installed browser; otherwise run `npx playwright install chromium` once
    channel: process.env.PW_CHANNEL,
  },
  webServer: { command: 'npm run dev -w @scope/web', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
});
