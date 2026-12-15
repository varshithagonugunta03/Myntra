import { defineConfig } from '@playwright/test';
import { envConfig } from './src/config/env.config';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: envConfig.timeouts.test,
  expect: {
    timeout: envConfig.timeouts.assertion,
  },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: envConfig.baseUrl,
    viewport: envConfig.viewport,
    headless: envConfig.headless,
    actionTimeout: envConfig.timeouts.action,
    navigationTimeout: envConfig.timeouts.navigation,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: {
      slowMo: envConfig.slowMo,
      args: [
        '--disable-blink-features=AutomationControlled',
        ...(process.env.DISPLAY ? ['--ozone-platform=x11'] : []),
      ],
    },
  },
  projects: [
    {
      name: 'chrome-desktop-1440x900',
      use: {
        browserName: 'chromium',
        viewport: envConfig.viewport,
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      },
    },
  ],
});
