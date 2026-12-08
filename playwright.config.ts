import { defineConfig } from '@playwright/test';

// PW_BASE_URL points the suite at an already-running site (e.g. `vite preview` or a Vercel preview) instead of the dev server
const baseURL = process.env.PW_BASE_URL;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: 1, // the browser occasionally aborts a page load under parallel runs (net::ERR_ABORTED); retry shows it as flaky
  use: {
    baseURL: baseURL ?? 'http://localhost:5173',
    // PW_CHANNEL=msedge (or chrome) uses an installed browser; otherwise run `npx playwright install chromium` once
    channel: process.env.PW_CHANNEL,
  },
  webServer: baseURL ? undefined : { command: 'npm run dev -w @scope/web', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
});
