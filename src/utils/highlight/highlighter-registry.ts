import { Page } from '@playwright/test';
import { HighlightRuntimeConfig } from '@config/env.config';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';

/**
 * Tracks ElementHighlighter instances across multi-tab / popup Page objects in a single test.
 */
export class HighlighterRegistry {
  private readonly highlighters = new Map<Page, ElementHighlighter>();
  private activePage: Page;

  constructor(
    initialPage: Page,
    private readonly isHeaded: boolean,
    private readonly config: HighlightRuntimeConfig,
  ) {
    this.activePage = initialPage;
    this.highlighters.set(initialPage, new ElementHighlighter(initialPage, isHeaded, config));
  }

  public get current(): ElementHighlighter {
    return this.forPage(this.activePage);
  }

  public forPage(page: Page): ElementHighlighter {
    let instance = this.highlighters.get(page);
    if (!instance) {
      instance = new ElementHighlighter(page, this.isHeaded, this.config);
      this.highlighters.set(page, instance);
    }
    return instance;
  }

  public async switchToPage(newPage: Page, tabLabel?: string): Promise<ElementHighlighter> {
    const previous = this.highlighters.get(this.activePage);
    if (previous && this.activePage !== newPage) {
      await previous.clear();
    }
    this.activePage = newPage;
    const nextHighlighter = this.forPage(newPage);
    await newPage.bringToFront().catch(() => undefined);
    await nextHighlighter.showBanner({
      label: `TAB SWITCH · ${tabLabel ?? newPage.url()}`,
      kind: 'navigation',
    });
    return nextHighlighter;
  }

  public async clearAll(): Promise<void> {
    for (const [page, instance] of this.highlighters.entries()) {
      if (!page.isClosed()) {
        await instance.clear();
      }
    }
  }
}
