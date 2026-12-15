import { test as baseTest } from '@playwright/test';
import { envConfig } from '@config/env.config';
import { TestDataCleaner } from '@utils/cleanup/test-data-cleaner';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';

export interface BaseFixtures {
  highlighterRegistry: HighlighterRegistry;
  highlighter: ElementHighlighter;
  testDataCleaner: TestDataCleaner;
}

export const test = baseTest.extend<BaseFixtures>({
  highlighterRegistry: async ({ page }, use, testInfo) => {
    const isHeaded = testInfo.project.use.headless === false || process.argv.includes('--headed');
    const registry = new HighlighterRegistry(page, isHeaded, envConfig.highlight);
    await use(registry);
    await registry.clearAll();
  },

  highlighter: async ({ highlighterRegistry }, use) => {
    await use(highlighterRegistry.current);
  },

  testDataCleaner: [
    async ({ page, context, highlighter, highlighterRegistry }, use, testInfo) => {
      const cleaner = new TestDataCleaner(page, context, highlighter, highlighterRegistry);
      await cleaner.ensureCleanPreTestState();

      try {
        await use(cleaner);
      } finally {
        const report = cleaner.hasCompletedPostCleanup
          ? null
          : await cleaner.cleanupAfterTest({
              phase: 'post-test',
              preferUiCartRemoval: true,
            });
        await highlighterRegistry.clearAll();
        if (report) {
          await testInfo.attach('post-test-cleanup-report', {
            body: JSON.stringify(report, null, 2),
            contentType: 'application/json',
          });
        }
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
