import { BrowserContext, expect, Page } from '@playwright/test';
import { envConfig } from '@config/env.config';
import { ROUTES } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { CleanupOptions, CleanupReport } from '@app-types/cleanup.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class TestDataCleaner {
  private readonly actions: HighlightedActions;
  private postCleanupDone = false;

  constructor(
    private readonly page: Page,
    private readonly context: BrowserContext,
    private readonly highlighter: ElementHighlighter,
    private readonly registry?: HighlighterRegistry,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
  }

  public get hasCompletedPostCleanup(): boolean {
    return this.postCleanupDone;
  }

  public async ensureCleanPreTestState(): Promise<CleanupReport> {
    this.postCleanupDone = false;
    return this.runCleanup({
      phase: 'pre-test',
      preferUiCartRemoval: false,
      clearStorage: true,
      clearCookies: true,
      closeExtraTabs: false,
    });
  }

  public async cleanupAfterTest(options?: CleanupOptions): Promise<CleanupReport> {
    const report = await this.runCleanup({
      phase: 'post-test',
      preferUiCartRemoval: true,
      clearStorage: true,
      clearCookies: true,
      // Let Playwright's browserContext teardown close popup pages so trace files finalize cleanly.
      closeExtraTabs: false,
      ...options,
    });
    this.postCleanupDone = true;
    return report;
  }

  private async runCleanup(options: Required<CleanupOptions>): Promise<CleanupReport> {
    let cartItemsBefore = 0;
    let cartItemsAfter = 0;
    let removedViaUi = false;
    let localStorageKeysCleared = 0;
    let sessionStorageKeysCleared = 0;
    let cookiesCleared = 0;
    let extraTabsClosed = 0;

    const openPages = this.context.pages().filter((p) => !p.isClosed());
    const activePage = openPages[openPages.length - 1] ?? this.page;
    const canAccessMyntra =
      !activePage.isClosed() && /^https:\/\/(www\.)?myntra\.com/i.test(activePage.url());

    if (canAccessMyntra) {
      cartItemsBefore = await this.readCartCount(activePage);

      if (cartItemsBefore > 0 && options.preferUiCartRemoval) {
        if (!/\/checkout\/cart/i.test(activePage.url())) {
          const cartUrl = new URL(ROUTES.cart, envConfig.baseUrl).toString();
          await activePage.goto(cartUrl, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
        }
        removedViaUi = await this.removeItemsViaCartUi(activePage);
      }

      if (options.clearStorage) {
        for (const p of openPages) {
          if (!p.isClosed() && /^https:\/\/(www\.)?myntra\.com/i.test(p.url())) {
            const counts = await this.clearBrowserStorage(p);
            localStorageKeysCleared += counts.localCount;
            sessionStorageKeysCleared += counts.sessionCount;
          }
        }
      }

      cartItemsAfter = await this.readCartCount(activePage);
    }

    if (options.clearCookies) {
      try {
        const existingCookies = await this.context.cookies();
        cookiesCleared = existingCookies.length;
        if (cookiesCleared > 0) {
          await this.context.clearCookies();
        }
      } catch {
        // Ignore if browser context is already closing.
      }
    }

    if (options.closeExtraTabs) {
      extraTabsClosed = await this.closeSecondaryPages();
    }

    return {
      phase: options.phase,
      cartItemsBefore,
      cartItemsAfter,
      removedViaUi,
      localStorageKeysCleared,
      sessionStorageKeysCleared,
      cookiesCleared,
      extraTabsClosed,
      timestamp: new Date().toISOString(),
    };
  }

  private async readCartCount(targetPage: Page): Promise<number> {
    try {
      const cardCount = await targetPage.locator(SELECTORS.cart.itemCard).count();
      if (cardCount > 0) {
        return cardCount;
      }
      const badge = targetPage.locator(SELECTORS.header.bagCountBadge).first();
      if (await badge.isVisible().catch(() => false)) {
        const raw = (await badge.innerText()).trim();
        return Number.parseInt(raw, 10) || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  }

  private async removeItemsViaCartUi(targetPage: Page): Promise<boolean> {
    const pageHighlighter = this.registry
      ? this.registry.forPage(targetPage)
      : this.highlighter.forPage(targetPage);
    this.actions.bindPage(targetPage, pageHighlighter);

    let removedAny = false;
    try {
      await this.actions.withWaitBanner('Cleaning Up Bag Items via UI', async () => {
        const itemCloseIcons = targetPage.locator(SELECTORS.cart.itemRemoveIcon);
        let safetyLimit = 10;

        while (safetyLimit > 0) {
          const itemCount = await targetPage.locator(SELECTORS.cart.itemCard).count();
          if (itemCount === 0) break;

          const closeIcon = itemCloseIcons.first();
          if (await closeIcon.isVisible().catch(() => false)) {
            await this.actions.click(closeIcon, 'Remove Bag Item Icon (Cleanup)');
            const confirmRemoveBtn = targetPage.locator(SELECTORS.cart.removeConfirmButton).first();
            await expect(confirmRemoveBtn, 'Remove confirmation modal button should appear').toBeVisible({
              timeout: 8000,
            });
            await this.actions.click(confirmRemoveBtn, 'Confirm Remove (Cleanup)');
            removedAny = true;
            await expect(targetPage.locator(SELECTORS.cart.itemCard)).toHaveCount(itemCount - 1, {
              timeout: 8000,
            });
            safetyLimit -= 1;
            continue;
          }

          const bulkRemoveBtn = targetPage.locator(SELECTORS.cart.bulkRemoveButton).first();
          if (await bulkRemoveBtn.isVisible().catch(() => false)) {
            await this.actions.click(bulkRemoveBtn, 'REMOVE Bag Item (Cleanup)');
            const confirmRemoveBtn = targetPage.locator(SELECTORS.cart.removeConfirmButton).first();
            await expect(confirmRemoveBtn, 'Remove confirmation modal button should appear').toBeVisible({
              timeout: 8000,
            });
            await this.actions.click(confirmRemoveBtn, 'Confirm Remove (Cleanup)');
            removedAny = true;
            safetyLimit -= 1;
            continue;
          }

          break;
        }

        const emptyBag = targetPage.locator(SELECTORS.cart.emptyBagContainer).first();
        await expect(emptyBag, 'Empty bag state should be visible after cleanup').toBeVisible({
          timeout: 10_000,
        });
        await expect(emptyBag).toContainText(EXPECTED_MESSAGES.cart.emptyBagText);
        await this.actions.markVerified(emptyBag, 'Cleanup Verified: Bag Empty');
      });
    } catch {
      // Allow storage and cookie cleanup to proceed even if UI removal failed.
    }

    return removedAny;
  }

  private async clearBrowserStorage(
    targetPage: Page,
  ): Promise<{ localCount: number; sessionCount: number }> {
    try {
      return await targetPage.evaluate(() => {
        const localCount = window.localStorage.length;
        const sessionCount = window.sessionStorage.length;
        window.localStorage.clear();
        window.sessionStorage.clear();
        return { localCount, sessionCount };
      });
    } catch {
      return { localCount: 0, sessionCount: 0 };
    }
  }

  private async closeSecondaryPages(): Promise<number> {
    let closedCount = 0;
    for (const p of this.context.pages()) {
      if (p !== this.page && !p.isClosed()) {
        await p.close().catch(() => undefined);
        closedCount += 1;
      }
    }
    return closedCount;
  }
}
