import { expect, Locator, Page } from '@playwright/test';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export abstract class BasePage {
  protected page: Page;
  protected highlighter: ElementHighlighter;
  protected actions: HighlightedActions;

  constructor(
    page: Page,
    highlighter: ElementHighlighter,
    protected readonly registry?: HighlighterRegistry,
  ) {
    this.page = page;
    this.highlighter = highlighter;
    this.actions = new HighlightedActions(page, highlighter);
  }

  public get currentPage(): Page {
    return this.page;
  }

  /**
   * Rebinds this Page Object (and any child components via onPageBound) to a new Page/tab.
   */
  public bindPage(newPage: Page): void {
    this.page = newPage;
    this.highlighter = this.registry ? this.registry.forPage(newPage) : this.highlighter.forPage(newPage);
    this.actions.bindPage(newPage, this.highlighter);
    this.onPageBound(newPage, this.highlighter);
  }

  /**
   * Override in subclasses that compose child components to re-initialize locators on tab switch.
   */
  protected onPageBound(_newPage: Page, _newHighlighter: ElementHighlighter): void {
    // No-op by default.
  }

  public async navigateTo(url: string): Promise<void> {
    try {
      await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 });
    } catch (error) {
      const isTimeout = error instanceof Error && /Timeout/i.test(error.message);
      if (!isTimeout) {
        throw error;
      }
      await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 40_000 });
    }

    const pathname = this.safePathname(this.page.url());
    await this.actions.showNavigationToast(`NAVIGATED · ${pathname}`);
  }

  public async goBack(): Promise<void> {
    await this.page.goBack({ waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast(`BACK · ${this.safePathname(this.page.url())}`);
  }

  public async goForward(): Promise<void> {
    await this.page.goForward({ waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast(`FORWARD · ${this.safePathname(this.page.url())}`);
  }

  public async reload(): Promise<void> {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast(`RELOADED · ${this.safePathname(this.page.url())}`);
  }

  public async refreshWithF5(): Promise<void> {
    await Promise.all([
      this.page.waitForLoadState('domcontentloaded'),
      this.page.keyboard.press('F5'),
    ]);
    await this.actions.showNavigationToast(`RELOADED · ${this.safePathname(this.page.url())}`);
  }

  public async expectUrlMatches(pattern: RegExp): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.page).toHaveURL(pattern);
      },
      `URL matches ${pattern}`,
    );
  }

  protected async expectBoundingBox(
    locator: Locator,
    label: string,
  ): Promise<{ x: number; y: number; width: number; height: number }> {
    return this.actions.expectBoundingBox(locator, label);
  }

  private safePathname(rawUrl: string): string {
    try {
      const parsed = new URL(rawUrl);
      return parsed.pathname || '/';
    } catch {
      return rawUrl;
    }
  }
}
