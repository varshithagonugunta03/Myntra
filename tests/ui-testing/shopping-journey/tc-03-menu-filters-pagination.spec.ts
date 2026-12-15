// spec: specs/tc-03-menu-filters-pagination.plan.md
// seed: tests/seed.spec.ts
import { Page } from '@playwright/test';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { TC_03_DATA } from '@data/tc-03-menu-filters-pagination.data';
import { expect, test } from '@fixtures/pages.fixture';

test.describe('Menu Browse, Filters, Sort & Pagination (Logged-Out User)', () => {
  test(
    `${TC_03_DATA.testCaseId}: ${TC_03_DATA.title}`,
    async (
      {
        homePage,
        searchResultsPage,
        productDetailPage,
        switchActiveTab,
        testDataCleaner,
      },
      testInfo,
    ) => {
      const data = TC_03_DATA;

      let resultsTab!: Page;
      let initialCategoryCount = 0;
      let countAfterColor = 0;
      let countAfterDiscount = 0;
      let countAfterBrand = 0;
      let countAfterRemovingColor = 0;

      const blueChip = new RegExp(`^${data.colorFilter}$`, 'i');
      const discountChip = EXPECTED_MESSAGES.plp.casualShirts.discountChip50Pattern;
      const roadsterChip = new RegExp(`^${data.brandFilter}$`, 'i');
      const betterDiscountSort = EXPECTED_MESSAGES.plp.sortBetterDiscountLabel;

      // 1. Open https://www.myntra.com
      await test.step('Step 1: Open Myntra homepage and verify top menu categories', async () => {
        await homePage.openAndVerifyHomepage(data.targetUrl);
      });

      // 2. Hover over MEN in the top menu
      await test.step('Step 2: Hover over MEN in the top menu and verify mega-menu columns', async () => {
        await homePage.hoverMenMenuAndVerifyColumns();
      });

      // 3. Click Casual Shirts under Topwear
      await test.step('Step 3: Click Casual Shirts under Topwear and verify breadcrumb, title & count', async () => {
        await homePage.openCasualShirtsFromMenMenu();
        await searchResultsPage.expectUrlMatches(ROUTE_PATTERNS.casualShirts);
        resultsTab = searchResultsPage.currentPage;

        const header = await searchResultsPage.waitForCategoryResultsLoaded(
          EXPECTED_MESSAGES.plp.casualShirts.breadcrumbs,
          EXPECTED_MESSAGES.plp.casualShirts.titlePattern,
        );
        initialCategoryCount = header.itemCount;
        testInfo.annotations.push({
          type: 'Step 3 - Category Total',
          description: `${header.title} (${initialCategoryCount} items)`,
        });
      });

      // 4. Check Filters panel on left and filter bar above grid
      await test.step('Step 4: Verify left Filters panel, top filter bar and Sort by Recommended', async () => {
        await searchResultsPage.filterPanel.verifyCasualShirtsFilterBars();
        await searchResultsPage.sortDropdown.expectSelectedLabel(
          /Recommended/i,
          'Sort by: Recommended',
        );
      });

      // 5. Scroll to bottom of grid
      await test.step('Step 5: Scroll to bottom and verify "Page 1 of N" with Previous and Next', async () => {
        const meta = await searchResultsPage.scrollToBottomAndVerifyPagination(1);
        testInfo.annotations.push({
          type: 'Step 5 - Initial Pagination',
          description: meta,
        });
      });

      // 6. Under COLOR, tick Blue
      await test.step('Step 6: Under COLOR tick Blue and verify chip, lower count & CLEAR ALL', async () => {
        countAfterColor = await searchResultsPage.applyColorFilterAndVerify(
          data.colorFilter,
          initialCategoryCount,
        );
        expect(countAfterColor).toBeLessThan(initialCategoryCount);
      });

      // 7. Under DISCOUNT RANGE, select 50% and above
      await test.step('Step 7: Under DISCOUNT RANGE select 50% and above and verify chip & lower count', async () => {
        countAfterDiscount = await searchResultsPage.applyDiscountFilterAndVerify(
          data.minDiscountPercent,
          countAfterColor,
          [blueChip, discountChip],
        );
        expect(countAfterDiscount).toBeLessThan(countAfterColor);
      });

      // 8. Check discount % on product cards
      await test.step('Step 8: Verify visible product cards show 50% OFF or more', async () => {
        await searchResultsPage.verifyVisibleTilesDiscountAtLeast(
          data.minDiscountPercent,
          data.tilesToCheckPerStep,
        );
      });

      // 9. Under BRAND, tick Roadster
      await test.step('Step 9: Under BRAND tick Roadster and verify 3 chips & lower count', async () => {
        countAfterBrand = await searchResultsPage.applyBrandFilterWithChipsAndVerify(
          data.brandFilter,
          countAfterDiscount,
          [blueChip, discountChip, roadsterChip],
        );
        expect(countAfterBrand).toBeLessThan(countAfterDiscount);
      });

      // 10. Check brand name on product cards
      await test.step('Step 10: Verify every inspected card brand is Roadster', async () => {
        await searchResultsPage.verifyVisibleTilesBrand(
          data.brandFilter,
          data.tilesToCheckPerStep,
        );
      });

      // 11. Hover Sort by: Recommended and choose Better Discount
      await test.step('Step 11: Sort by Better Discount and verify highest discount % appears first', async () => {
        await searchResultsPage.hoverSortAndVerifyOptions();
        const sortedTiles = await searchResultsPage.selectSortByBetterDiscountAndVerify(
          data.sortValue,
          data.sortDisplayLabel,
          data.tilesToCheckPerStep,
        );
        testInfo.annotations.push({
          type: 'Step 11 - Better Discount',
          description: `Top discount=${sortedTiles[0].discountPercent}%, #${sortedTiles.length}=${sortedTiles[sortedTiles.length - 1].discountPercent}%`,
        });
      });

      // 12. Click × on Blue chip
      await test.step('Step 12: Click × on Blue chip and verify Blue unticks, count rises & other 2 chips + sort stay', async () => {
        countAfterRemovingColor = await searchResultsPage.removeFilterChipAndVerify(
          data.colorFilter,
          data.colorFilter,
          countAfterBrand,
          [discountChip, roadsterChip],
          betterDiscountSort,
        );
        expect(countAfterRemovingColor).toBeGreaterThan(countAfterBrand);
      });

      // 13. Scroll to bottom and click Next
      await test.step('Step 13: Scroll to bottom, click Next and verify Page 2 with chips & sort intact', async () => {
        const page2Meta = await searchResultsPage.clickPaginationNextAndVerifyPage(2);
        await searchResultsPage.verifyChipsSortAndCount(
          [discountChip, roadsterChip],
          betterDiscountSort,
          countAfterRemovingColor,
        );
        testInfo.annotations.push({
          type: 'Step 13 - Page 2',
          description: page2Meta,
        });
      });

      // 14. Reload the page (F5 / browser reload)
      await test.step('Step 14: Reload page and verify chips & Better Discount sort remain applied', async () => {
        const urlHadPageParam = /[?&]p=2\b/i.test(searchResultsPage.currentPage.url());
        await searchResultsPage.reload();
        await searchResultsPage.verifyChipsSortAndCount(
          [discountChip, roadsterChip],
          betterDiscountSort,
          countAfterRemovingColor,
        );

        const expectedPageAfterReload = urlHadPageParam ? 2 : 1;
        const metaAfterReload = await searchResultsPage.scrollToBottomAndVerifyPagination(
          expectedPageAfterReload,
        );
        testInfo.annotations.push({
          type: 'Step 14 - Reload Pagination',
          description: `urlHasPage2=${urlHadPageParam}, rendered="${metaAfterReload}"`,
        });
      });

      // 15 & 16. Click any product card -> new tab shows Roadster >= 50% OFF -> close tab and verify results tab
      await test.step('Step 15 & 16: Open product card in new tab (Roadster, >=50% OFF), close tab & verify results tab', async () => {
        const productTab = await searchResultsPage.clickFirstOrganicProductAndOpenTab();
        if (productTab.url().startsWith('chrome-error://')) {
          await productTab.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
        }

        await switchActiveTab(productTab, 'Roadster Casual Shirt Tab');
        const pdpCheck = await productDetailPage.verifyBrandAndMinDiscount(
          data.brandFilter,
          data.minDiscountPercent,
        );
        testInfo.annotations.push({
          type: 'Step 15 - PDP Verification',
          description: `${pdpCheck.brand} (${pdpCheck.discountPercent}% OFF)`,
        });

        await productTab.close();
        await switchActiveTab(resultsTab, 'Casual Shirts Results Tab');
        await searchResultsPage.verifyChipsSortAndCount(
          [discountChip, roadsterChip],
          betterDiscountSort,
          countAfterRemovingColor,
        );
      });

      // 17, 18 & 19. Click CLEAR ALL -> no chips, CLEAR ALL gone, full count restored, no checkboxes selected, Page 1 of N
      await test.step('Step 17, 18 & 19: Click CLEAR ALL, verify zero selected filters, restored category total & Page 1', async () => {
        const restoredCount = await searchResultsPage.clearAllFiltersAndVerifyCategoryTotal(
          initialCategoryCount,
          countAfterRemovingColor,
        );
        const resetPageMeta = await searchResultsPage.scrollToBottomAndVerifyPagination(1);
        testInfo.annotations.push({
          type: 'Step 17-19 - Reset Summary',
          description: `Count=${restoredCount} (initial=${initialCategoryCount}), Pagination="${resetPageMeta}"`,
        });
      });

      // 20. Click Myntra logo at top left -> Home page opens
      await test.step('Step 20: Click top-left Myntra logo and verify homepage opens', async () => {
        await searchResultsPage.header.clickLogoToHome();
        await homePage.verifyReturnedToHomepageWithEmptyBag();
      });

      // Post-test data cleanup: clear storage and cookies so repeated runs start fresh
      await test.step('Cleanup: Reset guest session storage and cookies', async () => {
        const cleanupReport = await testDataCleaner.cleanupAfterTest({
          phase: 'post-test',
          preferUiCartRemoval: true,
          clearStorage: true,
          clearCookies: true,
        });
        expect(cleanupReport.cartItemsAfter).toBe(0);
        await testInfo.attach('post-test-cleanup-report', {
          body: JSON.stringify(cleanupReport, null, 2),
          contentType: 'application/json',
        });
      });
    },
  );
});
