// spec: specs/tc-01-search-filter-sort-add-to-bag.plan.md
// seed: tests/seed.spec.ts
import { TC_01_DATA } from '@data/tc-01-search-to-bag.data';
import { expect, test } from '@fixtures/pages.fixture';
import { CartItemSnapshot, CartPriceBreakdown } from '@app-types/cart.types';
import { ProductDetailSnapshot } from '@app-types/product.types';

test.describe('Shopping Journey (Logged-Out User)', () => {
  test(
    `${TC_01_DATA.testCaseId}: ${TC_01_DATA.title}`,
    async (
      {
        homePage,
        searchResultsPage,
        productDetailPage,
        cartPage,
        loginPage,
        switchActiveTab,
        testDataCleaner,
      },
      testInfo,
    ) => {
      const data = TC_01_DATA;

      let initialProductCount = 0;
      let filteredProductCount = 0;
      let cheapestTileIndex = 0;
      let selectedSize = '';
      let pdpSnapshot!: ProductDetailSnapshot;
      let cartItemSnapshot!: CartItemSnapshot;
      let priceBreakdown!: CartPriceBreakdown;

      // 1. Open https://www.myntra.com
      await test.step('Step 1: Open Myntra homepage and verify logo, nav menu, search, Profile, Wishlist & empty Bag', async () => {
        await homePage.openAndVerifyHomepage(data.targetUrl);
      });

      // 2. Click the search bar
      await test.step('Step 2: Click the search bar and verify focus', async () => {
        await homePage.clickSearchBarAndVerifyFocus();
      });

      // 3. Type keyword "men tshirts" and press Enter
      await test.step('Step 3: Search "men tshirts" and verify "Men T-Shirts" results with count', async () => {
        await homePage.searchForKeyword(data.searchKeyword);
        const header = await searchResultsPage.waitForSearchResultsLoaded();
        initialProductCount = header.itemCount;
        testInfo.annotations.push({
          type: 'Step 3 - Initial Results',
          description: `${header.title} (${initialProductCount} items)`,
        });
      });

      // 4. Scroll through product tiles so all images load, and check each tile
      await test.step('Step 4: Scroll through product grid and validate images, brand, name, price, MRP/discount & ratings', async () => {
        const gridSummary = await searchResultsPage.scrollAndVerifyAllGridTiles(
          data.tilesToVerifyOnGrid,
        );
        testInfo.annotations.push({
          type: 'Step 4 - Grid Tiles Verified',
          description:
            `checked=${gridSummary.totalChecked}, discounted=${gridSummary.discountedCount}, ` +
            `nonDiscounted=${gridSummary.nonDiscountedCount}, rated=${gridSummary.ratedCount}, unrated=${gridSummary.unratedCount}`,
        });
      });

      // 5. Check the Filters panel on the left
      await test.step('Step 5: Verify left Filters panel shows Categories, Brand, Price, Color and Discount Range', async () => {
        await searchResultsPage.verifyLeftFilterSections();
      });

      // 6. Tick Roadster under Brand
      await test.step('Step 6: Tick brand "Roadster" and verify Roadster results, chip, updated count & CLEAR ALL', async () => {
        filteredProductCount = await searchResultsPage.applyBrandFilterAndVerify(
          data.brandFilter,
          initialProductCount,
        );
        expect(filteredProductCount).toBeLessThan(initialProductCount);
        testInfo.annotations.push({
          type: 'Step 6 - Brand Filter',
          description: `${data.brandFilter}: ${initialProductCount} -> ${filteredProductCount} items`,
        });
      });

      // 7. Hover over "Sort by: Recommended"
      await test.step('Step 7: Hover over "Sort by: Recommended" and verify all 7 sort options appear', async () => {
        await searchResultsPage.hoverSortAndVerifyOptions();
      });

      // 8. Choose "Price: Low to High"
      await test.step('Step 8: Select "Price: Low to High" and verify cheapest-to-most-expensive order', async () => {
        const sortedTiles = await searchResultsPage.selectSortAndVerifyAscendingPrices(
          data.sortValue,
          data.sortDisplayLabel,
          data.sortedTilesToCheck,
        );
        cheapestTileIndex = sortedTiles[0].index;
        testInfo.annotations.push({
          type: 'Step 8 - Price Sort',
          description: `First(${cheapestTileIndex + 1})=${sortedTiles[0].priceText}, Last=${sortedTiles[sortedTiles.length - 1].priceText}`,
        });
      });

      // 9. Click the first product
      await test.step('Step 9: Click the first product, switch to new PDP tab, and verify product details', async () => {
        const pdpTab = await searchResultsPage.clickProductAtIndexAndOpenTab(cheapestTileIndex);
        await switchActiveTab(pdpTab, 'Product Detail Tab');
        pdpSnapshot = await productDetailPage.verifyProductSummary();
        testInfo.annotations.push({
          type: 'Step 9 - PDP Opened',
          description: `${pdpSnapshot.brand} - ${pdpSnapshot.name} (₹${pdpSnapshot.sellingPrice})`,
        });
      });

      // 10. Check the image gallery
      await test.step('Step 10: Verify product image gallery loads multiple images with zero broken images', async () => {
        const gallery = await productDetailPage.verifyImageGalleryLoaded();
        pdpSnapshot = {
          ...pdpSnapshot,
          galleryImageCount: gallery.totalImages,
          brokenGalleryImages: gallery.brokenImages,
        };
      });

      // 11. Click ADD TO BAG without picking a size
      await test.step('Step 11: Click ADD TO BAG without size and verify red "Please select a size" error & empty bag', async () => {
        await productDetailPage.clickAddToBagWithoutSizeAndVerifyError();
      });

      // 12 & 13. Check size buttons & pick an available size (L)
      await test.step('Step 12 & 13: Verify size states (OOS crossed out, low-stock badge) and pick size L', async () => {
        const sizeOutcome = await productDetailPage.selectSizeAndVerifySeller(data.preferredSize);
        selectedSize = sizeOutcome.selectedSize;
        testInfo.annotations.push({
          type: 'Step 13 - Size & Seller',
          description: `Size=${selectedSize}, Seller=${sizeOutcome.sellerName}`,
        });
      });

      // 14. Enter pincode 560001 and click Check
      await test.step('Step 14: Enter pincode 560001, click Check, and verify tick, Change link, delivery date, COD & returns', async () => {
        const serviceability = await productDetailPage.verifyDeliveryPincode(data.pincode);
        testInfo.annotations.push({
          type: 'Step 14 - Pincode Serviceability',
          description: `${serviceability.pincode}: ${serviceability.deliveryDateText}`,
        });
      });

      // 15. Click ADD TO BAG
      await test.step('Step 15: Click ADD TO BAG and verify "Added to bag" toast, Bag count = 1, and GO TO BAG', async () => {
        await productDetailPage.addToBagAndVerifyToastAndButton();
      });

      // 16. Click GO TO BAG
      await test.step('Step 16: Click GO TO BAG and verify checkout steps BAG → ADDRESS → PAYMENT & 100% SECURE', async () => {
        await productDetailPage.clickGoToBag();
        await cartPage.waitForBagLoadedAndVerifyChrome();
      });

      // 17. Check the item card
      await test.step('Step 17: Verify item card brand, name, size, price, ticked state, and 1/1 ITEMS SELECTED header', async () => {
        cartItemSnapshot = await cartPage.verifyItemCard({
          brand: pdpSnapshot.brand,
          name: pdpSnapshot.name,
          size: selectedSize,
          sellingPrice: pdpSnapshot.sellingPrice,
          quantity: 1,
        });
      });

      // 18. Check Price Details
      await test.step('Step 18: Verify Total MRP - Discount on MRP + Platform Fee equals Total Amount', async () => {
        priceBreakdown = await cartPage.verifyPriceDetailsMath();
      });

      // 19. Click PLACE ORDER
      await test.step('Step 19: Click PLACE ORDER and verify Login or Signup page elements', async () => {
        await cartPage.clickPlaceOrder();
        await loginPage.verifyLoginOrSignupPage();
      });

      // 20. Click the Bag icon at the top right without logging in
      await test.step('Step 20: Click top-right Bag icon without logging in and verify cart state persists', async () => {
        await loginPage.clickTopRightBagWithoutLoggingIn();
        await cartPage.waitForBagLoadedAndVerifyChrome();

        const returnedItem = await cartPage.verifyItemCard({
          brand: cartItemSnapshot.brand,
          name: cartItemSnapshot.name,
          size: cartItemSnapshot.size,
          sellingPrice: cartItemSnapshot.sellingPrice,
          quantity: cartItemSnapshot.quantity,
        });
        const returnedPrice = await cartPage.verifyPriceDetailsMath();

        expect(returnedItem).toEqual(cartItemSnapshot);
        expect(returnedPrice.totalAmount).toBe(priceBreakdown.totalAmount);
      });

      // Cleanup: Remove added product from bag and reset guest session storage & cookies
      await test.step('Cleanup: Remove added items from bag and reset session test data', async () => {
        const cleanupReport = await testDataCleaner.cleanupAfterTest({
          phase: 'post-test',
          preferUiCartRemoval: true,
          clearStorage: true,
          clearCookies: true,
        });
        expect(cleanupReport.cartItemsBefore).toBe(1);
        expect(cleanupReport.removedViaUi).toBe(true);
        expect(cleanupReport.cartItemsAfter).toBe(0);

        await testInfo.attach('post-test-cleanup-report', {
          body: JSON.stringify(cleanupReport, null, 2),
          contentType: 'application/json',
        });
      });
    },
  );
});
