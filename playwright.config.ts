import { defineConfig } from '@playwright/test';

// The layout check: every page of the shell at phone and desktop width, over the fake transport (e2e/). Chromium only.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173', browserName: 'chromium' },
  webServer: { command: 'yarn vite --config e2e/vite.config.mts e2e', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
