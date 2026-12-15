import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { BasePage } from '@pages/base.page';
import { FilterPanelComponent } from '@components/filter-panel.component';
import { HeaderComponent } from '@components/header.component';
import { ProductGridComponent } from '@components/product-grid.component';
import { SortDropdownComponent } from '@components/sort-dropdown.component';
import { ProductTileSnapshot } from '@app-types/product.types';
import {
  assertAllTilesBrand,
  assertAllTilesMinDiscount,
  assertNonDecreasingTilePrices,
  assertNonIncreasingDiscountPercents,
  assertPlpTilesIntegrity,
} from '@utils/assertions/plp-grid.assert';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';
import { parseItemCount } from '@utils/parsers/price.parser';

export class SearchResultsPage extends BasePage {
  public header: HeaderComponent;
  public filterPanel: FilterPanelComponent;
  public sortDropdown: SortDropdownComponent;
  public productGrid: ProductGridComponent;
  public titleHeading: Locator;
  public countLabel: Locator;

  constructor(page: Page, highlighter: ElementHighlighter, registry?: HighlighterRegistry) {
    super(page, highlighter, registry);
    this.header = new HeaderComponent(page, highlighter);
    this.filterPanel = new FilterPanelComponent(page, highlighter);
    this.sortDropdown = new SortDropdownComponent(page, highlighter);
    this.productGrid = new ProductGridComponent(page, highlighter);
    this.titleHeading = page.locator(SELECTORS.plp.titleHeading).first();
    this.countLabel = page.locator(SELECTORS.plp.countText).first();
  }

  protected override onPageBound(newPage: Page, newHighlighter: ElementHighlighter): void {
    this.header = new HeaderComponent(newPage, newHighlighter);
    this.filterPanel = new FilterPanelComponent(newPage, newHighlighter);
    this.sortDropdown = new SortDropdownComponent(newPage, newHighlighter);
    this.productGrid = new ProductGridComponent(newPage, newHighlighter);
    this.titleHeading = newPage.locator(SELECTORS.plp.titleHeading).first();
    this.countLabel = newPage.locator(SELECTORS.plp.countText).first();
  }

  public async waitForSearchResultsLoaded(
    expectedTitlePattern: RegExp = EXPECTED_MESSAGES.plp.titlePattern,
  ): Promise<{ title: string; itemCount: number }> {
    await this.actions.withWaitBanner('Loading Search Results', async () => {
      await expect(this.titleHeading).toBeVisible();
      await expect(this.countLabel).toBeVisible();
      await expect(this.productGrid.tiles.first()).toBeVisible();
    });

    await this.actions.showNavigationToast(`NAVIGATED · ${new URL(this.page.url()).pathname}`);

    return this.actions.runWithErrorHighlight(
      async () => {
        const title = (await this.titleHeading.innerText()).trim();
        const countRaw = (await this.countLabel.innerText()).trim();
        expect(title).toMatch(expectedTitlePattern);
        expect(countRaw).toMatch(EXPECTED_MESSAGES.plp.countPattern);

        const itemCount = parseItemCount(countRaw);
        expect(itemCount).toBeGreaterThan(0);

        await this.actions.markVerified(this.titleHeading, `Title: "${title}"`);
        await this.actions.markVerified(this.countLabel, `Count: ${itemCount} items`);
        return { title, itemCount };
      },
      'Search Results Title & Count',
      this.titleHeading,
    );
  }

  public async scrollAndVerifyAllGridTiles(maxTiles: number): Promise<{
    totalChecked: number;
    discountedCount: number;
    nonDiscountedCount: number;
    ratedCount: number;
    unratedCount: number;
  }> {
    const tiles = await this.productGrid.scrollAndInspectTiles(maxTiles);
    const summary = await this.actions.runWithErrorHighlight(
      async () => assertPlpTilesIntegrity(tiles),
      'Product Grid Tile Validation',
      this.productGrid.resultsList,
    );

    return {
      totalChecked: tiles.length,
      ...summary,
    };
  }

  public async verifyLeftFilterSections(): Promise<string[]> {
    return this.filterPanel.verifyFilterSectionsPresent();
  }

  public async applyBrandFilterAndVerify(
    brandName: string,
    previousCount: number,
  ): Promise<number> {
    await this.filterPanel.selectBrandCheckbox(brandName);

    let updatedCount = previousCount;
    await this.actions.withWaitBanner(`Applying Brand Filter (${brandName})`, async () => {
      await expect
        .poll(
          async () => {
            const urlMatches = this.page.url().includes(`Brand%3A${encodeURIComponent(brandName)}`);
            const chipVisible = await this.filterPanel.activeFilterChips
              .filter({ hasText: new RegExp(`^${brandName}`, 'i') })
              .first()
              .isVisible()
              .catch(() => false);
            const countText = await this.countLabel.innerText().catch(() => '');
            const parsedCount = /(\d+)\s+items/i.test(countText.replace(/,/g, ''))
              ? parseItemCount(countText)
              : previousCount;
            updatedCount = parsedCount;

            const allBrandsMatch = await this.page.evaluate((expected) => {
              const els = [...document.querySelectorAll('ul.results-base > li.product-base .product-brand')];
              return els.length > 0 && els.every((el) => el.textContent?.trim().toLowerCase() === expected.toLowerCase());
            }, brandName);

            return urlMatches && chipVisible && parsedCount !== previousCount && allBrandsMatch;
          },
          { message: `Expected grid to filter to "${brandName}"`, timeout: 20_000 },
        )
        .toBe(true);
    });

    await this.filterPanel.verifyBrandChipAndClearAll(brandName);
    await this.actions.markVerified(this.countLabel, `Updated Count: ${updatedCount} items`);
    await this.productGrid.verifyAllVisibleTilesMatchBrand(brandName);
    return updatedCount;
  }

  public async hoverSortAndVerifyOptions(): Promise<string[]> {
    return this.sortDropdown.hoverAndVerifySortOptions();
  }

  private async applySortAndWaitForGrid(
    sortValue: string,
    displayLabel: string,
    expectedLabelPattern: RegExp,
    selectedVerifiedText?: string,
  ): Promise<void> {
    const readLeadingIds = (): Promise<string> =>
      this.page
        .evaluate(() =>
          [...document.querySelectorAll('ul.results-base > li.product-base')]
            .slice(0, 5)
            .map((el) => el.id)
            .join(','),
        )
        .catch(() => '');

    const beforeFirstIds = await readLeadingIds();
    let sortResponseSettled = false;
    void this.page
      .waitForResponse(
        (resp) => resp.url().includes('/gateway/v4/search') && resp.url().includes(`sort=${sortValue}`),
        { timeout: 20_000 },
      )
      .then(() => {
        sortResponseSettled = true;
      })
      .catch(() => {
        sortResponseSettled = true;
      });

    await this.sortDropdown.selectSortOption(sortValue, displayLabel);

    await this.actions.withWaitBanner(`Sorting (${displayLabel})`, async () => {
      await expect
        .poll(
          async () => {
            const urlSorted = this.page.url().includes(`sort=${sortValue}`);
            const labelText = (await this.sortDropdown.selectedLabel.innerText().catch(() => '')).trim();
            if (!urlSorted || !expectedLabelPattern.test(labelText)) return false;
            if (sortResponseSettled) return true;
            const afterFirstIds = await readLeadingIds();
            return afterFirstIds.length > 0 && afterFirstIds !== beforeFirstIds;
          },
          { message: `Expected sort to update to ${displayLabel}`, timeout: 20_000 },
        )
        .toBe(true);
      await this.page.waitForTimeout(400);
    });

    await this.sortDropdown.expectSelectedLabel(
      expectedLabelPattern,
      selectedVerifiedText ?? `Sort by: ${displayLabel}`,
    );
  }

  public async selectSortAndVerifyAscendingPrices(
    sortValue: string,
    displayLabel: string,
    tilesToCheck: number,
  ): Promise<ProductTileSnapshot[]> {
    await this.applySortAndWaitForGrid(
      sortValue,
      displayLabel,
      EXPECTED_MESSAGES.plp.sortLowToHighLabel,
    );

    const topTiles = await this.productGrid.readTopNTiles(tilesToCheck);
    let verifiedSortedTiles: ProductTileSnapshot[] = topTiles;
    await this.actions.runWithErrorHighlight(
      async () => {
        verifiedSortedTiles = assertNonDecreasingTilePrices(topTiles);
        await this.actions.markVerified(
          this.productGrid.tiles.nth(verifiedSortedTiles[0].index),
          `Cheapest First (Rs. ${verifiedSortedTiles[0].sellingPrice} <= Rs. ${verifiedSortedTiles[verifiedSortedTiles.length - 1].sellingPrice})`,
        );
      },
      'Ascending Price Sort Order',
      this.productGrid.resultsList,
    );

    return verifiedSortedTiles;
  }

  public async clickFirstProductAndOpenTab(): Promise<Page> {
    return this.productGrid.clickFirstProduct();
  }

  public async clickFirstOrganicProductAndOpenTab(): Promise<Page> {
    return this.productGrid.clickFirstOrganicProduct();
  }

  public async clickProductAtIndexAndOpenTab(index: number): Promise<Page> {
    return this.productGrid.clickProductAtIndex(index);
  }

  public async waitForCategoryResultsLoaded(
    expectedBreadcrumbs: readonly string[],
    expectedTitlePattern: RegExp,
  ): Promise<{ title: string; itemCount: number }> {
    await this.actions.withWaitBanner('Loading Category Listing', async () => {
      await expect(this.titleHeading).toBeVisible();
      await expect(this.countLabel).toBeVisible();
      await expect(this.productGrid.tiles.first()).toBeVisible();
    });

    await this.actions.showNavigationToast(`NAVIGATED · ${new URL(this.page.url()).pathname}`);

    return this.actions.runWithErrorHighlight(
      async () => {
        const breadcrumbEl = this.page.locator(SELECTORS.plp.breadcrumbs).first();
        await expect(breadcrumbEl).toBeVisible();
        const crumbItems = (
          await this.page.locator(SELECTORS.plp.breadcrumbItems).allInnerTexts()
        ).map((t) => t.trim().toLowerCase());
        for (const expectedCrumb of expectedBreadcrumbs) {
          expect(
            crumbItems,
            `Expected breadcrumb "${expectedCrumb}" in [${crumbItems.join(' / ')}]`,
          ).toContain(expectedCrumb.toLowerCase());
        }
        await this.actions.markVerified(breadcrumbEl, expectedBreadcrumbs.join(' / '));

        const title = (await this.titleHeading.innerText()).trim();
        const countRaw = (await this.countLabel.innerText()).trim();
        expect(title).toMatch(expectedTitlePattern);
        expect(countRaw).toMatch(EXPECTED_MESSAGES.plp.countPattern);

        const itemCount = parseItemCount(countRaw);
        expect(itemCount).toBeGreaterThan(0);

        await this.actions.markVerified(this.titleHeading, `Title: "${title}"`);
        await this.actions.markVerified(this.countLabel, `Count: ${itemCount} items`);
        return { title, itemCount };
      },
      'Category Breadcrumb, Title & Count',
      this.titleHeading,
    );
  }

  public async readCurrentItemCount(): Promise<number> {
    const raw = (await this.countLabel.innerText()).trim();
    return parseItemCount(raw);
  }

  public async waitForCountCondition(
    waitLabel: string,
    predicate: (count: number) => boolean,
    failureMessage: string,
  ): Promise<number> {
    let latestCount = 0;
    await this.actions.withWaitBanner(waitLabel, async () => {
      await expect
        .poll(
          async () => {
            const txt = (await this.countLabel.innerText().catch(() => '')).trim();
            if (!/(\d+)\s+items?/i.test(txt.replace(/,/g, ''))) return false;
            latestCount = parseItemCount(txt);
            return predicate(latestCount);
          },
          { message: failureMessage, timeout: 20_000 },
        )
        .toBe(true);
      await this.page.waitForTimeout(350);
    });
    return latestCount;
  }

  public async scrollToBottomAndVerifyPagination(expectedPageNumber: number): Promise<string> {
    const pagination = this.page.locator(SELECTORS.plp.paginationContainer).first();
    const meta = this.page.locator(SELECTORS.plp.paginationMeta).first();
    const prev = this.page.locator(SELECTORS.plp.paginationPrev).first();
    const next = this.page.locator(SELECTORS.plp.paginationNext).first();

    await pagination.scrollIntoViewIfNeeded();
    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(pagination).toBeVisible();
        await expect(meta).toHaveText(
          EXPECTED_MESSAGES.plp.casualShirts.paginationPattern(expectedPageNumber),
        );
        await expect(prev).toBeVisible();
        await expect(next).toBeVisible();
        const metaText = (await meta.innerText()).trim();
        await this.actions.markVerified(pagination, `Pagination: ${metaText} (Previous / Next)`);
        return metaText;
      },
      `Pagination Page ${expectedPageNumber}`,
      pagination,
    );
  }

  public async clickPaginationNextAndVerifyPage(expectedPageNumber: number): Promise<string> {
    const next = this.page.locator(SELECTORS.plp.paginationNext).first();
    const meta = this.page.locator(SELECTORS.plp.paginationMeta).first();
    await next.scrollIntoViewIfNeeded();
    await this.actions.click(next, 'Pagination Next Button');

    await this.actions.withWaitBanner(`Loading Page ${expectedPageNumber}`, async () => {
      await expect(meta).toHaveText(
        EXPECTED_MESSAGES.plp.casualShirts.paginationPattern(expectedPageNumber),
        { timeout: 15_000 },
      );
      await this.page.waitForTimeout(350);
    });

    const metaText = (await meta.innerText()).trim();
    await this.actions.markVerified(meta, `Pagination Updated: ${metaText}`);
    return metaText;
  }

  public async applyColorFilterAndVerify(
    colorName: string,
    previousCount: number,
  ): Promise<number> {
    await this.filterPanel.selectColorCheckbox(colorName);
    const updatedCount = await this.waitForCountCondition(
      `Applying Color Filter (${colorName})`,
      (count) => count > 0 && count < previousCount && this.page.url().includes(`Color%3A${colorName}`),
      `Expected count to drop below ${previousCount} after selecting Color: ${colorName}`,
    );
    await this.filterPanel.verifyChipsAndClearAll([new RegExp(`^${colorName}$`, 'i')]);
    await this.actions.markVerified(this.countLabel, `Count Dropped: ${updatedCount} items`);
    return updatedCount;
  }

  public async applyDiscountFilterAndVerify(
    minPct: number,
    previousCount: number,
    expectedChipPatterns: RegExp[],
  ): Promise<number> {
    await this.filterPanel.selectDiscountRangeRadio(minPct);
    const updatedCount = await this.waitForCountCondition(
      `Applying Discount Filter (${minPct}% and above)`,
      (count) => count > 0 && count < previousCount && this.page.url().includes(`Discount%20Range%3A${minPct}`),
      `Expected count to drop below ${previousCount} after selecting ${minPct}% and above`,
    );
    await this.filterPanel.verifyChipsAndClearAll(expectedChipPatterns);
    await this.actions.markVerified(this.countLabel, `Count Dropped: ${updatedCount} items`);
    return updatedCount;
  }

  public async applyBrandFilterWithChipsAndVerify(
    brandName: string,
    previousCount: number,
    expectedChipPatterns: RegExp[],
  ): Promise<number> {
    await this.filterPanel.selectBrandCheckbox(brandName);
    const updatedCount = await this.waitForCountCondition(
      `Applying Brand Filter (${brandName})`,
      (count) => count > 0 && count < previousCount && this.page.url().includes(`Brand%3A${encodeURIComponent(brandName)}`),
      `Expected count to drop below ${previousCount} after selecting Brand: ${brandName}`,
    );
    await this.filterPanel.verifyChipsAndClearAll(expectedChipPatterns);
    await this.actions.markVerified(this.countLabel, `Count Dropped: ${updatedCount} items`);
    return updatedCount;
  }

  public async verifyVisibleTilesDiscountAtLeast(
    minPercent: number,
    countToCheck: number,
  ): Promise<ProductTileSnapshot[]> {
    const tiles = await this.productGrid.readTopNTiles(countToCheck);
    await this.actions.runWithErrorHighlight(
      async () => {
        assertAllTilesMinDiscount(tiles, minPercent);
        await this.actions.markVerified(
          this.productGrid.tiles.first(),
          `Checked ${tiles.length} Cards >= ${minPercent}% OFF`,
        );
      },
      `All Tiles >= ${minPercent}% OFF`,
      this.productGrid.resultsList,
    );
    return tiles;
  }

  public async verifyVisibleTilesBrand(
    brandName: string,
    countToCheck: number,
  ): Promise<ProductTileSnapshot[]> {
    const tiles = await this.productGrid.readTopNTiles(countToCheck);
    await this.actions.runWithErrorHighlight(
      async () => {
        assertAllTilesBrand(tiles, brandName);
        await this.actions.markVerified(
          this.productGrid.tiles.first(),
          `Checked ${tiles.length} Cards Are "${brandName}"`,
        );
      },
      `All Tiles Brand = ${brandName}`,
      this.productGrid.resultsList,
    );
    return tiles;
  }

  public async selectSortByBetterDiscountAndVerify(
    sortValue: string,
    displayLabel: string,
    countToCheck: number,
  ): Promise<ProductTileSnapshot[]> {
    await this.applySortAndWaitForGrid(
      sortValue,
      displayLabel,
      EXPECTED_MESSAGES.plp.sortBetterDiscountLabel,
      `Sort by: ${displayLabel}`,
    );

    const topTiles = await this.productGrid.readTopNTiles(countToCheck);
    await this.actions.runWithErrorHighlight(
      async () => {
        assertNonIncreasingDiscountPercents(topTiles);
        await this.actions.markVerified(
          this.productGrid.tiles.first(),
          `Highest Discount First (${topTiles[0].discountPercent}% -> ${topTiles[topTiles.length - 1].discountPercent}%)`,
        );
      },
      'Better Discount Sort Order',
      this.productGrid.resultsList,
    );

    return topTiles;
  }

  public async removeFilterChipAndVerify(
    filterValue: string,
    label: string,
    previousCount: number,
    remainingChipPatterns: RegExp[],
    sortPattern: RegExp,
  ): Promise<number> {
    await this.filterPanel.removeChipByValue(filterValue, label);

    const updatedCount = await this.waitForCountCondition(
      `Removing "${label}" Filter`,
      (count) => count > previousCount,
      `Expected count to rise above ${previousCount} after removing "${label}"`,
    );

    await this.filterPanel.verifyChipsAndClearAll(remainingChipPatterns);
    await this.sortDropdown.expectSelectedLabel(sortPattern, 'Sort Maintained After Chip Removal');
    await this.actions.markVerified(this.countLabel, `Count Increased: ${updatedCount} items`);
    return updatedCount;
  }

  public async verifyChipsSortAndCount(
    expectedChipPatterns: RegExp[],
    sortPattern: RegExp,
    expectedCount: number,
  ): Promise<void> {
    await this.filterPanel.verifyChipsAndClearAll(expectedChipPatterns);
    await this.sortDropdown.expectSelectedLabel(sortPattern, 'Sort Maintained');
    const currentCount = await this.readCurrentItemCount();
    expect(currentCount).toBe(expectedCount);
    await this.actions.markVerified(this.countLabel, `Item Count Unchanged (${currentCount})`);
  }

  public async clearAllFiltersAndVerifyCategoryTotal(
    initialCategoryCount: number,
    filteredCount: number,
  ): Promise<number> {
    await this.filterPanel.clickClearAllAndVerifyReset();

    const restoredCount = await this.waitForCountCondition(
      'Restoring Full Category Results',
      (count) => count > filteredCount && count >= Math.floor(initialCategoryCount * 0.98),
      `Expected count to return near full category total (${initialCategoryCount})`,
    );
    await this.actions.markVerified(
      this.countLabel,
      `Category Total Restored: ${restoredCount} items`,
    );
    return restoredCount;
  }
}
