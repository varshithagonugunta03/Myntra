import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class FilterPanelComponent {
  private readonly actions: HighlightedActions;
  public readonly panel: Locator;
  public readonly sectionHeaders: Locator;
  public readonly activeFilterChips: Locator;
  public readonly clearAllButton: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.panel = page.locator(SELECTORS.plp.leftFiltersPanel).first();
    this.sectionHeaders = page.locator(SELECTORS.plp.filterSectionHeaders);
    this.activeFilterChips = page.locator(SELECTORS.plp.activeFilterChips);
    this.clearAllButton = page.locator(SELECTORS.plp.clearAllButton).first();
  }

  public async verifyFilterSectionsPresent(): Promise<string[]> {
    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.panel, 'Left Filters panel should be visible').toBeVisible();
        const headerTexts = (await this.sectionHeaders.allInnerTexts()).map((t) => t.trim());

        for (const requiredSection of EXPECTED_MESSAGES.plp.requiredFilterSections) {
          const matched = headerTexts.some(
            (text) => text.toLowerCase() === requiredSection.toLowerCase(),
          );
          expect(
            matched,
            `Expected filter section "${requiredSection}" in [${headerTexts.join(', ')}]`,
          ).toBe(true);
        }

        await this.actions.markVerified(
          this.panel,
          'Filters: Categories, Brand, Price, Color, Discount Range',
        );
        return headerTexts;
      },
      'Left Filters Panel Sections',
      this.panel,
    );
  }

  public async selectBrandCheckbox(brandName: string): Promise<void> {
    let brandLabel = this.page.locator(SELECTORS.plp.brandCheckboxLabel(brandName)).first();
    let brandInput = this.page.locator(SELECTORS.plp.brandCheckboxInput(brandName)).first();

    const isVisibleInitially = await brandLabel.isVisible().catch(() => false);
    if (!isVisibleInitially) {
      const searchIcon = this.page.locator(SELECTORS.plp.brandSearchIcon).first();
      await this.actions.click(searchIcon, 'Brand Filter Search Icon');
      const searchInput = this.page.locator(SELECTORS.plp.brandSearchInput).first();
      await this.actions.type(searchInput, brandName, 'Brand Filter Search');
      brandLabel = this.page.locator(SELECTORS.plp.brandCheckboxLabel(brandName)).first();
      brandInput = this.page.locator(SELECTORS.plp.brandCheckboxInput(brandName)).first();
    }

    await this.actions.tickCustomControl(brandLabel, brandInput, `Brand: ${brandName}`, 'CHECK');
  }

  public async verifyBrandChipAndClearAll(brandName: string): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        const chip = this.activeFilterChips
          .filter({ hasText: new RegExp(`^${brandName}`, 'i') })
          .first();
        await expect(chip, `Expected "${brandName} ×" chip to appear`).toBeVisible();
        await expect(chip.locator(SELECTORS.plp.activeChipRemoveIcon)).toBeVisible();
        await this.actions.markVerified(chip, `Active Chip: ${brandName} ×`);

        await expect(this.clearAllButton, 'CLEAR ALL button should appear').toBeVisible();
        await expect(this.clearAllButton).toHaveText(EXPECTED_MESSAGES.plp.clearAllLabel);
        await this.actions.markVerified(this.clearAllButton, 'CLEAR ALL Action');
      },
      `Brand Chip & CLEAR ALL (${brandName})`,
    );
  }

  public async verifyCasualShirtsFilterBars(): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.panel).toBeVisible();
        const leftTexts = (await this.sectionHeaders.allInnerTexts()).map((t) => t.trim());
        for (const section of EXPECTED_MESSAGES.plp.casualShirts.leftSections) {
          const found = leftTexts.some((t) => t.toLowerCase() === section.toLowerCase());
          expect(found, `Expected left filter "${section}" in [${leftTexts.join(', ')}]`).toBe(
            true,
          );
        }

        const priceSection = this.page.locator(SELECTORS.plp.priceFilterSection).first();
        await expect(priceSection).toContainText(
          EXPECTED_MESSAGES.plp.casualShirts.priceSliderRangePattern,
        );

        const discountList = this.page.locator('.discount-list').first();
        await expect(discountList).toContainText(
          EXPECTED_MESSAGES.plp.casualShirts.discountRangeOptionsPattern,
        );

        await this.actions.markVerified(
          this.panel,
          'Left Filters: BRAND, PRICE (₹100-₹10,100+), COLOR, DISCOUNT RANGE',
        );

        const topBar = this.page.locator(SELECTORS.plp.topFilterBarList).first();
        await expect(topBar).toBeVisible();
        const topBarText = (await topBar.innerText()).trim();
        for (const barItem of EXPECTED_MESSAGES.plp.casualShirts.topBarFilters) {
          expect(topBarText).toContain(barItem);
        }
        expect(topBarText).toMatch(EXPECTED_MESSAGES.plp.casualShirts.moreFiltersPattern);
        await this.actions.markVerified(topBar, 'Top Filter Bar (+ N more)');
      },
      'Casual Shirts Left & Top Filter Bars',
      this.panel,
    );
  }

  public async selectColorCheckbox(colorName: string): Promise<void> {
    const colorLabel = this.page.locator(SELECTORS.plp.colorCheckboxLabel(colorName)).first();
    const colorInput = this.page.locator(SELECTORS.plp.colorCheckboxInput(colorName)).first();
    await this.actions.tickCustomControl(colorLabel, colorInput, `Color: ${colorName}`, 'CHECK');
  }

  public async selectDiscountRangeRadio(minPct: number): Promise<void> {
    const discountLabel = this.page.locator(SELECTORS.plp.discountRadioLabel(minPct)).first();
    const discountInput = this.page.locator(SELECTORS.plp.discountRadioInput(minPct)).first();
    await this.actions.tickCustomControl(
      discountLabel,
      discountInput,
      `Discount: ${minPct}% and above`,
      'SELECT RADIO',
    );
  }

  public async verifyChipsAndClearAll(expectedPatterns: RegExp[]): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.activeFilterChips).toHaveCount(expectedPatterns.length);
        const texts = (await this.activeFilterChips.allInnerTexts()).map((t) => t.trim());
        for (const pattern of expectedPatterns) {
          expect(
            texts.some((t) => pattern.test(t)),
            `Expected chip matching ${pattern} in [${texts.join(', ')}]`,
          ).toBe(true);
        }

        await expect(this.clearAllButton).toBeVisible();
        await expect(this.clearAllButton).toHaveText(EXPECTED_MESSAGES.plp.clearAllLabel);
        await this.actions.markVerified(
          this.activeFilterChips.first().locator('..'),
          `${expectedPatterns.length} Active Filter Chip(s)`,
        );
      },
      'Active Filter Chips',
      this.panel,
    );
  }

  public async removeChipByValue(filterValue: string, label: string): Promise<void> {
    const removeBtn = this.page.locator(SELECTORS.plp.activeChipRemoveByValue(filterValue)).first();
    await this.actions.click(removeBtn, `Remove "${label}" Chip ×`);
    await expect(
      this.activeFilterChips.filter({ hasText: new RegExp(label, 'i') }),
    ).toHaveCount(0);

    const relatedInput = this.page
      .locator(`.condition-render-verticalFilters input[value="${filterValue}"]`)
      .first();
    if ((await relatedInput.count()) > 0) {
      await expect(relatedInput, `"${label}" checkbox should be unticked`).not.toBeChecked();
      await this.actions.markVerified(
        relatedInput.locator('..'),
        `"${label}" Unticked Under Filters`,
      );
    }
  }

  public async clickClearAllAndVerifyReset(): Promise<void> {
    await this.actions.click(this.clearAllButton, 'CLEAR ALL Filters');
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.activeFilterChips).toHaveCount(0, { timeout: 15_000 });
        await expect(this.clearAllButton).toBeHidden();
        const checkedCount = await this.page.locator(SELECTORS.plp.allCheckedFilterInputs).count();
        expect(checkedCount, 'Expected no checked Brand, Color or Discount filter inputs').toBe(0);
        await this.actions.markVerified(this.panel, 'All Filters Cleared (0 Selected)');
      },
      'CLEAR ALL Filter Reset',
      this.panel,
    );
  }
}
