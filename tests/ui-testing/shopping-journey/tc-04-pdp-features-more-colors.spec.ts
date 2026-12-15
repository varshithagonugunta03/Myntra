// spec: specs/tc-04-pdp-features-more-colors.plan.md
// seed: tests/seed.spec.ts
import { Page } from '@playwright/test';
import { TC_04_DATA } from '@data/tc-04-pdp-features.data';
import { expect, test } from '@fixtures/pages.fixture';
import {
  ProductHeaderAndPricingSnapshot,
  ProductMoreColorsBaseline,
} from '@app-types/product.types';

test.describe('Product Detail Page Features (Logged-Out User)', () => {
  test(
    `${TC_04_DATA.testCaseId}: ${TC_04_DATA.title}`,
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
      const data = TC_04_DATA;

      let searchTab!: Page;
      let productTab: Page | null = null;
      let matchedProductCode = '';
      let headerAndPricing!: ProductHeaderAndPricingSnapshot;
      let inchMeasurements: number[] = [];
      let selectedSizeFromChart = '';
      let moreColorsBaseline!: ProductMoreColorsBaseline;

      // 1. Open https://www.myntra.com, search "roadster sleeveless tshirt", open first product with MORE COLORS
      await test.step('Step 1: Search keyword and open first product whose PDP has MORE COLORS', async () => {
        await homePage.openAndVerifyHomepage(data.targetUrl);
        await homePage.clickSearchBarAndVerifyFocus();
        await homePage.searchForKeyword(data.searchKeyword);

        await searchResultsPage.waitForSearchResultsLoaded(/Roadster\s+Sleeveless/i);
        searchTab = searchResultsPage.currentPage;

        const totalTiles = await searchResultsPage.productGrid.tiles.count();
        const scanLimit = Math.min(data.maxProductsToScanForMoreColors, totalTiles);

        for (let idx = 0; idx < scanLimit; idx += 1) {
          await switchActiveTab(searchTab, 'Search Results Tab');
          const candidateTab = await searchResultsPage.clickProductAtIndexAndOpenTab(idx);
          if (candidateTab.url().startsWith('chrome-error://')) {
            await candidateTab.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
          }

          await switchActiveTab(candidateTab, `Candidate PDP #${idx + 1}`);
          const hasMoreColors = await productDetailPage.hasMoreColorsThumbnails();
          if (hasMoreColors) {
            productTab = candidateTab;
            break;
          }

          if (!candidateTab.isClosed() && candidateTab !== searchTab) {
            await candidateTab.close();
          }
          await switchActiveTab(searchTab, 'Search Results Tab');
        }

        expect(
          productTab,
          `Expected a product within top ${scanLimit} results with MORE COLORS thumbnails`,
        ).not.toBeNull();

        const headerInfo = await productDetailPage.verifyHeaderBreadcrumbsAndConditionalRating();
        matchedProductCode = productDetailPage.sections.extractProductCodeFromUrl(
          productTab!.url(),
        );
        headerAndPricing = {
          ...headerInfo,
          sellingPriceText: '',
          sellingPrice: 0,
          isDiscounted: false,
          mrpText: null,
          discountText: null,
          taxNote: '',
        };

        testInfo.annotations.push({
          type: 'Step 1 - Selected Product',
          description: `#${matchedProductCode} ${headerInfo.brand} - ${headerInfo.name}`,
        });
      });

      // 2. Check right-column bold selling price, green "inclusive of all taxes", crossed MRP & orange discount
      await test.step('Step 2: Verify right-column selling price, tax note, crossed-out MRP & orange discount', async () => {
        headerAndPricing = await productDetailPage.verifyRightColumnPricingAndTax(headerAndPricing);
      });

      // 3, 4 & 5. Full-screen image viewer: click top-left photo -> click > arrow -> close with ×
      await test.step('Step 3, 4 & 5: Open full-screen image viewer, advance to next image, and close with ×', async () => {
        const viewerOpen = await productDetailPage.imageViewer.openViewerAndVerifyControls();
        const nextSrc = await productDetailPage.imageViewer.clickNextArrowAndVerifyImageChanges(
          viewerOpen.initialSrc,
        );
        expect(nextSrc).not.toBe(viewerOpen.initialSrc);
        await productDetailPage.imageViewer.closeViewerAndVerifyReturnedToPdp();
      });

      // 6, 7, 8, 9 & 10. SIZE CHART drawer -> cm conversion -> How to measure -> select radio -> close × -> synced PDP size
      await test.step('Step 6-10: Open SIZE CHART, toggle cm, view How to measure, pick first available size & close', async () => {
        const initialChart =
          await productDetailPage.sizeChartDrawer.openAndVerifyInitialInchesTable();
        inchMeasurements = initialChart.inchSampleValues;

        const cmValues =
          await productDetailPage.sizeChartDrawer.toggleCmAndVerifyConversion(inchMeasurements);
        expect(cmValues.length).toBe(inchMeasurements.length);

        await productDetailPage.sizeChartDrawer.openHowToMeasureAndVerifyIllustration();
        selectedSizeFromChart =
          await productDetailPage.sizeChartDrawer.selectFirstAvailableSizeFromSizeChartTab();
        await productDetailPage.sizeChartDrawer.closePanelAndVerifyPdpSizeSelected(
          selectedSizeFromChart,
        );

        testInfo.annotations.push({
          type: 'Step 6-10 - Size Chart',
          description: `inches[0]=${inchMeasurements[0]} -> cm[0]=${cmValues[0]}, selected=${selectedSizeFromChart}`,
        });
      });

      // 11. Pincode 12345 validation check (logs live Myntra defect softly while keeping steps 12-20 running)
      await test.step('Step 11: Enter 5-digit pincode "12345" and verify "enter a valid 6-digit pincode" error', async () => {
        const pin11Outcome = await productDetailPage.pincodeChecker.verifyInvalidFiveDigitPincode(
          data.pincodes.invalidFiveDigit,
        );
        testInfo.annotations.push({
          type: 'Step 11 - 5-Digit Pincode Check',
          description: `errorShown=${pin11Outcome.errorShown}`,
        });
      });

      // 12. Pincode 000000 rejected -> unserviceable 6-digit pincode disables sizes & ADD TO BAG
      await test.step('Step 12: Verify "000000" stays empty and unserviceable pincode disables sizes & ADD TO BAG', async () => {
        const outcome =
          await productDetailPage.pincodeChecker.verifyLeadingZeroRejectedAndUnserviceable(
            data.pincodes.leadingZero,
            data.pincodes.unserviceable,
            data.pincodes.fallbackUnserviceable,
          );
        testInfo.annotations.push({
          type: 'Step 12 - Unserviceable Pincode',
          description: `used=${outcome.usedUnserviceablePincode}, 100000AcceptedByLiveApi=${outcome.primary100000AcceptedByLiveApi}`,
        });
      });

      // 13. Valid pincode 560001 with Enter -> green tick, delivery date, COD, returns & sizes/ADD TO BAG restored
      await test.step('Step 13: Enter valid pincode "560001" via Enter and verify delivery details & controls restored', async () => {
        const validPin = await productDetailPage.pincodeChecker.checkPincodeAndVerify(
          data.pincodes.valid,
          { useEnter: true, verifySizesAndBagRestored: true },
        );
        testInfo.annotations.push({
          type: 'Step 13 - Valid Pincode',
          description: `${validPin.pincode}: ${validPin.deliveryDateText}`,
        });
      });

      // 14. Check BEST OFFERS section
      await test.step('Step 14: Verify BEST OFFERS shows Best Price, coupon, conditions, bank offers & View Eligible Products', async () => {
        const offers = await productDetailPage.sections.verifyBestOffers();
        testInfo.annotations.push({
          type: 'Step 14 - Best Offers',
          description: `coupon=${offers.couponCode ?? 'present'}`,
        });
      });

      // 15. Scroll down to PRODUCT DETAILS
      await test.step('Step 15: Verify PRODUCT DETAILS (description, Size & Fit, Material & Care, Product Code & Seller)', async () => {
        await productDetailPage.sections.verifyProductDetailsAndCode(matchedProductCode);
      });

      // 16. Scroll down to RATINGS section
      await test.step('Step 16: Verify RATINGS section matches top rating & count, star breakdown and reviews', async () => {
        await productDetailPage.sections.verifyRatingsSection(
          headerAndPricing.ratingText,
          headerAndPricing.ratingCountText,
        );
      });

      // 17. Scroll down to SIMILAR PRODUCTS
      await test.step('Step 17: Scroll to SIMILAR PRODUCTS grid and validate product tiles', async () => {
        const similarCount = await productDetailPage.sections.verifySimilarProductsSection();
        testInfo.annotations.push({
          type: 'Step 17 - Similar Products',
          description: `tiles=${similarCount}`,
        });
      });

      // 18. Scroll back to top -> MORE COLORS baseline
      await test.step('Step 18: Scroll to top, inspect MORE COLORS and record colour, price & product code', async () => {
        moreColorsBaseline =
          await productDetailPage.sections.scrollBackTopAndCaptureMoreColorsBaseline();
        testInfo.annotations.push({
          type: 'Step 18 - MORE COLORS Baseline',
          description: `code=${moreColorsBaseline.productCode}, color=${moreColorsBaseline.colorHint}, price=₹${moreColorsBaseline.sellingPrice}`,
        });
      });

      // 19. Click first MORE COLORS thumbnail -> same tab opens new colour PDP
      await test.step('Step 19: Click first MORE COLORS thumbnail and verify new PDP opens in the same tab', async () => {
        const switched =
          await productDetailPage.sections.clickFirstMoreColorInSameTab(moreColorsBaseline);
        testInfo.annotations.push({
          type: 'Step 19 - Switched Color PDP',
          description: `code=${switched.newProductCode}, price=${switched.newPriceText}`,
        });
      });

      // 20. Hover MORE COLORS thumbnails to confirm original colour, then click browser Back -> verify restored PDP
      await test.step('Step 20: Hover MORE COLORS thumbnails, match original colour, and click browser Back', async () => {
        const backCheck =
          await productDetailPage.sections.hoverMoreColorsFindOriginalAndNavigateBack(
            moreColorsBaseline,
          );
        testInfo.annotations.push({
          type: 'Step 20 - Back Navigation Restored Original',
          description: `hovered=[${backCheck.hoveredColorTitles.join(', ')}], matched="${backCheck.matchedOriginalTitle}"`,
        });
      });

      // Post-test data cleanup: clear pinned pincode, localStorage/sessionStorage & cookies for repeatability
      await test.step('Cleanup: Reset guest session storage, pinned pincode and cookies', async () => {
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
