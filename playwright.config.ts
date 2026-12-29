import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { trace: 'retain-on-failure' },
  webServer: [
    { command: 'node scripts/serve.mjs', url: 'http://localhost:4175/', reuseExistingServer: !process.env.CI, env: { PORT: '4175' } },
    { command: 'npx vite preview site --port 4275 --strictPort', url: 'http://localhost:4275/', reuseExistingServer: !process.env.CI },
  ],
});
