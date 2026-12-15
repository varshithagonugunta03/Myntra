// spec: specs/tc-02-manage-items-in-bag.plan.md
// seed: tests/seed.spec.ts
import { Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { TC_02_DATA } from '@data/tc-02-manage-bag.data';
import { expect, test } from '@fixtures/pages.fixture';
import { CartPriceBreakdown } from '@app-types/cart.types';
import { ProductDetailSnapshot } from '@app-types/product.types';
import { assertCartPriceMath } from '@utils/assertions/cart-math.assert';

interface PickedProductRecord {
  tileIndex: number;
  productId: string | null;
  snapshot: ProductDetailSnapshot;
  selectedSize: string;
}

test.describe('Bag Management (Logged-Out User)', () => {
  test(
    `${TC_02_DATA.testCaseId}: ${TC_02_DATA.title}`,
    async (
      {
        homePage,
        searchResultsPage,
        productDetailPage,
        cartPage,
        switchActiveTab,
        testDataCleaner,
      },
      testInfo,
    ) => {
      const data = TC_02_DATA;

      let searchTab!: Page;
      let productA!: PickedProductRecord;
      let productB!: PickedProductRecord;
      let productACurrentSize = '';
      let step9Breakdown!: CartPriceBreakdown;
      let step11Breakdown!: CartPriceBreakdown;
      let step12Breakdown!: CartPriceBreakdown;

      // 1. Open https://www.myntra.com/checkout/cart
      await test.step('Step 1: Open empty bag URL and verify empty state and wishlist CTA', async () => {
        await cartPage.openCartDirectly(data.cartUrl);
        await cartPage.verifyEmptyBagScreen();
      });

      // 2. Click Myntra logo at top left, click search bar, type "men tshirts" and press Enter
      await test.step('Step 2: Navigate to homepage via logo and search "men tshirts"', async () => {
        await cartPage.clickMyntraLogoToHome();
        await homePage.header.verifyHomepageHeaderChrome();
        await homePage.clickSearchBarAndVerifyFocus();
        await homePage.searchForKeyword(data.searchKeyword);
        const resultsHeader = await searchResultsPage.waitForSearchResultsLoaded();
        searchTab = searchResultsPage.currentPage;
        testInfo.annotations.push({
          type: 'Step 2 - Search Results',
          description: `${resultsHeader.title} (${resultsHeader.itemCount} items)`,
        });
      });

      // Helper to dynamically find an eligible product with non-low-stock sizes
      const pickEligibleProduct = async (options: {
        startIndex: number;
        minNonLowStockSizes: number;
        excludeProduct?: PickedProductRecord;
        tabLabel: string;
      }): Promise<PickedProductRecord> => {
        const tiles = await searchResultsPage.productGrid.readTopNTiles(data.maxCandidatesToProbe);

        for (let idx = options.startIndex; idx < tiles.length; idx += 1) {
          const tile = tiles[idx];
          if (
            options.excludeProduct &&
            (tile.productId === options.excludeProduct.productId ||
              (tile.brand === options.excludeProduct.snapshot.brand &&
                tile.name === options.excludeProduct.snapshot.name))
          ) {
            continue;
          }

          const candidateTab = await searchResultsPage.clickProductAtIndexAndOpenTab(idx);
          if (candidateTab.url().startsWith('chrome-error://')) {
            await candidateTab.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
          }

          await switchActiveTab(candidateTab, options.tabLabel);
          await expect(productDetailPage.sizeSelector.container).toBeVisible({ timeout: 15_000 });

          const sizes = await productDetailPage.sizeSelector.readSizeButtons();
          const eligibleSizes = sizes.filter((s) => !s.isOutOfStock && !s.lowStockText);
          if (eligibleSizes.length < options.minNonLowStockSizes) {
            await switchActiveTab(searchTab, 'Search Results Tab');
            continue;
          }

          const snapshot = await productDetailPage.verifyDetailsAndDiscountRule();
          return {
            tileIndex: idx,
            productId: tile.productId,
            snapshot,
            selectedSize: '',
          };
        }

        throw new Error(
          `Could not find an eligible product with >= ${options.minNonLowStockSizes} non-low-stock sizes.`,
        );
      };

      // 3. In results grid, click first product with available non-low-stock sizes (Product A)
      await test.step('Step 3: Open Product A in a new tab and verify price, MRP/discount rule & sizes', async () => {
        productA = await pickEligibleProduct({
          startIndex: 0,
          minNonLowStockSizes: 2,
          tabLabel: 'Product A Tab',
        });
        expect(searchTab.isClosed(), 'Search results tab should remain open').toBe(false);
        testInfo.annotations.push({
          type: 'Step 3 - Product A',
          description: `${productA.snapshot.brand} - ${productA.snapshot.name} (Price=₹${productA.snapshot.sellingPrice}, MRP=₹${productA.snapshot.mrpValue})`,
        });
      });

      // 4. Pick first available size under SELECT SIZE, click ADD TO BAG -> Bag count = 1
      await test.step('Step 4: Pick Product A size, click ADD TO BAG and verify toast, GO TO BAG & count = 1', async () => {
        productA.selectedSize = await productDetailPage.selectFirstNonLowStockSize();
        const refreshedPricingA = await productDetailPage.readDisplayedPricing();
        productA.snapshot = { ...productA.snapshot, ...refreshedPricingA };
        productACurrentSize = productA.selectedSize;
        await productDetailPage.addToBagAndVerifyToastAndButton(1);
      });

      // 5. Switch back to Search Results tab, open Product B in third tab, pick size & ADD TO BAG -> Bag count = 2
      await test.step('Step 5: Switch to search tab, open Product B in third tab, pick size & ADD TO BAG (count = 2)', async () => {
        await switchActiveTab(searchTab, 'Search Results Tab (Men T-Shirts)');
        await expect(searchTab).toHaveTitle(/Buy Latest Men's T-shirts/i);

        productB = await pickEligibleProduct({
          startIndex: productA.tileIndex + 1,
          minNonLowStockSizes: 1,
          excludeProduct: productA,
          tabLabel: 'Product B Tab',
        });
        productB.selectedSize = await productDetailPage.selectFirstNonLowStockSize();
        const refreshedPricingB = await productDetailPage.readDisplayedPricing();
        productB.snapshot = { ...productB.snapshot, ...refreshedPricingB };
        await productDetailPage.addToBagAndVerifyToastAndButton(2);
        testInfo.annotations.push({
          type: 'Step 5 - Product B',
          description: `${productB.snapshot.brand} - ${productB.snapshot.name} (Size=${productB.selectedSize}, Price=₹${productB.snapshot.sellingPrice}, MRP=₹${productB.snapshot.mrpValue})`,
        });
      });

      // 6. Click GO TO BAG -> "2/2 Items Selected" and both items shown
      await test.step('Step 6: Open Bag page and verify "2/2 ITEMS SELECTED" with both items, sizes and Qty 1', async () => {
        await productDetailPage.clickGoToBag();
        await cartPage.waitForBagLoadedAndVerifyChrome();
        await cartPage.itemCard.verifySelectionHeader(2, 2);

        await cartPage.itemCard.readAndVerifyItemCard({
          brand: productA.snapshot.brand,
          name: productA.snapshot.name,
          size: productACurrentSize,
          sellingPrice: productA.snapshot.sellingPrice,
          quantity: 1,
        });
        await cartPage.itemCard.readAndVerifyItemCard({
          brand: productB.snapshot.brand,
          name: productB.snapshot.name,
          size: productB.selectedSize,
          sellingPrice: productB.snapshot.sellingPrice,
          quantity: 1,
        });
      });

      // 7. Check Price Details -> "(2 Items)", Total MRP = sum of MRPs, Total Amount math
      await test.step('Step 7: Verify Price Details shows (2 Items), combined MRP sum and Total Amount math', async () => {
        const breakdown = await cartPage.verifyPriceDetailsMath();
        expect(breakdown.headerText).toMatch(EXPECTED_MESSAGES.cart.priceHeaderPattern(2));
        const expectedMrpSum =
          (productA.snapshot.mrpValue ?? productA.snapshot.sellingPrice) +
          (productB.snapshot.mrpValue ?? productB.snapshot.sellingPrice);
        expect(breakdown.totalMrp).toBe(expectedMrpSum);
      });

      // 8 & 9. Click "Qty: 1" under Product A, pick 2, click DONE -> Qty 2, price doubles, totals update
      await test.step('Step 8 & 9: Open Select Quantity popup for Product A, choose 2, click DONE and verify updated price/totals', async () => {
        const cardA = cartPage.itemCard.cardFor(productA.snapshot.brand, productA.snapshot.name);
        await cartPage.itemCard.openQuantityPopupAndChange(
          cardA,
          1,
          data.targetQuantityForProductA,
          'Product A',
        );

        const updatedA = await cartPage.itemCard.readSnapshot(cardA);
        expect(updatedA.quantity).toBe(data.targetQuantityForProductA);
        expect(updatedA.sellingPrice).toBe(
          productA.snapshot.sellingPrice * data.targetQuantityForProductA,
        );

        step9Breakdown = await cartPage.verifyPriceDetailsMath();
        const expectedUpdatedMrp =
          (productA.snapshot.mrpValue ?? productA.snapshot.sellingPrice) *
            data.targetQuantityForProductA +
          (productB.snapshot.mrpValue ?? productB.snapshot.sellingPrice);
        expect(step9Breakdown.totalMrp).toBe(expectedUpdatedMrp);
      });

      // 10 & 11. Click "Size" under Product A, inspect popup, switch size, click DONE -> Qty stays 2, Total unchanged
      await test.step('Step 10 & 11: Open Select Size popup for Product A, change size, verify Qty=2 and Total Amount unchanged', async () => {
        const cardA = cartPage.itemCard.cardFor(productA.snapshot.brand, productA.snapshot.name);
        productACurrentSize = await cartPage.itemCard.openSizePopupAndPickDifferentSize(
          cardA,
          productACurrentSize,
          'Product A',
        );

        const updatedA = await cartPage.itemCard.readSnapshot(cardA);
        expect(updatedA.size.toUpperCase()).toBe(productACurrentSize.toUpperCase());
        expect(updatedA.quantity).toBe(data.targetQuantityForProductA);

        step11Breakdown = await cartPage.verifyPriceDetailsMath();
        expect(step11Breakdown.totalAmount).toBe(step9Breakdown.totalAmount);
      });

      // 12. Untick Product B checkbox -> "1/2 Items Selected", Price Details only counts Product A
      await test.step('Step 12: Untick Product B checkbox and verify "1/2 ITEMS SELECTED" with only Product A totals', async () => {
        const cardB = cartPage.itemCard.cardFor(productB.snapshot.brand, productB.snapshot.name);
        await cartPage.itemCard.toggleCardSelection(cardB, false, 'Product B');
        await cartPage.itemCard.verifySelectionHeader(1, 2);

        step12Breakdown = await cartPage.verifyPriceDetailsMath();
        expect(step12Breakdown.headerText).toMatch(EXPECTED_MESSAGES.cart.priceHeaderPattern(1));
        expect(step12Breakdown.totalMrp).toBe(
          (productA.snapshot.mrpValue ?? productA.snapshot.sellingPrice) *
            data.targetQuantityForProductA,
        );
        expect(step12Breakdown.totalAmount).toBeLessThan(step11Breakdown.totalAmount);
      });

      // 13. Untick "ITEMS SELECTED" bulk checkbox -> "0/2 Items Selected", ₹0, no Platform Fee
      await test.step('Step 13: Untick ITEMS SELECTED checkbox and verify "0/2 ITEMS SELECTED", ₹0 totals & no Platform Fee', async () => {
        await cartPage.itemCard.toggleBulkSelection(0, 2, 'Untick ITEMS SELECTED Checkbox');
        const zeroBreakdown = await cartPage.priceDetails.readBreakdown();
        expect(zeroBreakdown.totalMrp).toBe(0);
        expect(zeroBreakdown.totalAmount).toBe(0);
        expect(zeroBreakdown.hasPlatformFeeRow).toBe(false);
      });

      // 14. Tick "ITEMS SELECTED" again -> "2/2 Items Selected", totals restored to Step 11
      await test.step('Step 14: Tick ITEMS SELECTED checkbox again and verify "2/2 ITEMS SELECTED" restores Step 11 totals', async () => {
        await cartPage.itemCard.toggleBulkSelection(2, 2, 'Tick ITEMS SELECTED Checkbox');
        const restoredBreakdown = await cartPage.verifyPriceDetailsMath();
        expect(restoredBreakdown.totalMrp).toBe(step11Breakdown.totalMrp);
        expect(restoredBreakdown.discountOnMrp).toBe(step11Breakdown.discountOnMrp);
        expect(restoredBreakdown.totalAmount).toBe(step11Breakdown.totalAmount);
      });

      // 15 & 16. Click × on Product B -> Move from Bag popup -> close popup with × -> B remains in bag
      await test.step('Step 15 & 16: Click × on Product B, verify "Move from Bag" popup, dismiss with × and verify B stays', async () => {
        const cardB = cartPage.itemCard.cardFor(productB.snapshot.brand, productB.snapshot.name);
        await cartPage.itemCard.clickRemoveIconAndVerifyMoveModal(cardB, 'Product B');
        await cartPage.itemCard.dismissActiveModalWithCloseX();

        await expect(cardB).toBeVisible();
        await cartPage.itemCard.verifySelectionHeader(2, 2);
      });

      // 17. Click × on Product B again and click REMOVE -> "1/1 Items Selected", Price Details (1 Item)
      await test.step('Step 17: Click × on Product B again, confirm REMOVE and verify "1/1 ITEMS SELECTED" & (1 Item)', async () => {
        const cardB = cartPage.itemCard.cardFor(productB.snapshot.brand, productB.snapshot.name);
        await cartPage.itemCard.clickRemoveIconAndVerifyMoveModal(cardB, 'Product B');
        await cartPage.itemCard.confirmRemoveInMoveModal(1);

        await expect(cardB).toHaveCount(0);
        await cartPage.itemCard.verifySelectionHeader(1, 1);
        const singleItemBreakdown = await cartPage.verifyPriceDetailsMath();
        expect(singleItemBreakdown.headerText).toMatch(EXPECTED_MESSAGES.cart.priceHeaderPattern(1));
        assertCartPriceMath(singleItemBreakdown);
        expect(singleItemBreakdown.totalAmount).toBe(step12Breakdown.totalAmount);
      });

      // 18. Reload page (F5) -> Product A persists with same size, Qty 2, Total Amount
      await test.step('Step 18: Reload page with F5 and verify Product A persists without login', async () => {
        await cartPage.refreshWithF5();
        await cartPage.itemCard.verifySelectionHeader(1, 1);
        await cartPage.itemCard.readAndVerifyItemCard({
          brand: productA.snapshot.brand,
          name: productA.snapshot.name,
          size: productACurrentSize,
          sellingPrice: productA.snapshot.sellingPrice * data.targetQuantityForProductA,
          quantity: data.targetQuantityForProductA,
        });
        const reloadedBreakdown = await cartPage.verifyPriceDetailsMath();
        expect(reloadedBreakdown.totalAmount).toBe(step12Breakdown.totalAmount);
      });

      // 19. Click × on Product A and click REMOVE -> Empty bag page shows again
      await test.step('Step 19: Click × on Product A, confirm REMOVE and verify empty bag screen returns', async () => {
        const cardA = cartPage.itemCard.cardFor(productA.snapshot.brand, productA.snapshot.name);
        await cartPage.itemCard.clickRemoveIconAndVerifyMoveModal(cardA, 'Product A');
        await cartPage.itemCard.confirmRemoveInMoveModal(0);
        await cartPage.verifyEmptyBagScreen();
      });

      // 20. Click Myntra logo at top left -> Home page opens and Bag icon shows empty count
      await test.step('Step 20: Click Myntra logo to return to homepage and verify empty Bag icon', async () => {
        await cartPage.clickMyntraLogoToHome();
        await homePage.verifyReturnedToHomepageWithEmptyBag();
      });

      // Post-test data cleanup: clear storage and cookies across all open tabs
      await test.step('Cleanup: Reset guest session storage, cookies and verify empty bag state', async () => {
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
