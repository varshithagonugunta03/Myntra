import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class SortDropdownComponent {
  private readonly actions: HighlightedActions;
  public readonly container: Locator;
  public readonly selectedLabel: Locator;
  public readonly optionsList: Locator;
  public readonly optionLabels: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.container = page.locator(SELECTORS.plp.sortDropdown).first();
    this.selectedLabel = page.locator(SELECTORS.plp.sortSelectedLabel).first();
    this.optionsList = page.locator(SELECTORS.plp.sortOptionsList).first();
    this.optionLabels = page.locator(SELECTORS.plp.sortOptionLabels);
  }

  public async hoverAndVerifySortOptions(): Promise<string[]> {
    await this.container.scrollIntoViewIfNeeded().catch(() => undefined);
    await this.actions.hover(this.container, 'Sort by: Recommended');

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.optionsList, 'Sort options list should open on hover').toBeVisible();
        const actualOptions = (await this.optionLabels.allInnerTexts()).map((t) => t.trim());

        for (const expectedOption of EXPECTED_MESSAGES.plp.sortOptions) {
          expect(actualOptions, `Expected sort option "${expectedOption}"`).toContain(expectedOption);
        }

        await this.actions.markVerified(this.optionsList, 'All 7 Sort Options Visible');
        return actualOptions;
      },
      'Sort Options List',
      this.optionsList,
    );
  }

  public async selectSortOption(optionValue: string, displayLabel: string): Promise<void> {
    const optionLabel = this.page.locator(SELECTORS.plp.sortOptionByValue(optionValue)).first();
    const optionInput = this.page.locator(SELECTORS.plp.sortOptionInputByValue(optionValue)).first();

    const ensureSortMenuOpen = async (): Promise<void> => {
      await this.container.scrollIntoViewIfNeeded().catch(() => undefined);
      await this.container.hover();
      await expect(this.optionsList).toBeVisible();
    };

    await this.actions.tickCustomControl(
      optionLabel,
      optionInput,
      `Sort: ${displayLabel}`,
      'SELECT RADIO',
      ensureSortMenuOpen,
    );
  }

  public async expectSelectedLabel(
    pattern: RegExp,
    verifiedText = 'Sort by: Price: Low to High',
  ): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.selectedLabel).toHaveText(pattern);
        await this.actions.markVerified(this.container, verifiedText);
      },
      'Selected Sort Label',
      this.container,
    );
  }
}
