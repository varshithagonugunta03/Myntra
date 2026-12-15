import { expect, Locator, Page } from '@playwright/test';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { BasePage } from '@pages/base.page';
import { HeaderComponent } from '@components/header.component';
import { PdpImageViewerComponent } from '@components/pdp-image-viewer.component';
import { PdpSectionsComponent } from '@components/pdp-sections.component';
import { PincodeCheckerComponent } from '@components/pincode-checker.component';
import { SizeChartDrawerComponent } from '@components/size-chart-drawer.component';
import { SizeSelectorComponent } from '@components/size-selector.component';
import {
  PincodeServiceabilitySnapshot,
  ProductDetailSnapshot,
  ProductHeaderAndPricingSnapshot,
} from '@app-types/product.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';
import { parseDiscountPercent, parseRupeeAmount } from '@utils/parsers/price.parser';

export class ProductDetailPage extends BasePage {
  public header: HeaderComponent;
  public imageViewer: PdpImageViewerComponent;
  public sizeChartDrawer: SizeChartDrawerComponent;
  public sizeSelector: SizeSelectorComponent;
  public pincodeChecker: PincodeCheckerComponent;
  public sections: PdpSectionsComponent;

  public brandTitle: Locator;
  public productName: Locator;
  public ratingBox: Locator;
  public sellingPrice: Locator;
  public mrpPrice: Locator;
  public discountPct: Locator;
  public vatInfo: Locator;
  public galleryContainer: Locator;
  public sellerContainer: Locator;
  public addToBagButton: Locator;
  public goToBagLink: Locator;
  public addedToast: Locator;

  constructor(page: Page, highlighter: ElementHighlighter, registry?: HighlighterRegistry) {
    super(page, highlighter, registry);
    this.header = new HeaderComponent(page, highlighter);
    this.imageViewer = new PdpImageViewerComponent(page, highlighter);
    this.sizeChartDrawer = new SizeChartDrawerComponent(page, highlighter);
    this.sizeSelector = new SizeSelectorComponent(page, highlighter);
    this.pincodeChecker = new PincodeCheckerComponent(page, highlighter);
    this.sections = new PdpSectionsComponent(page, highlighter);
    this.brandTitle = page.locator(SELECTORS.pdp.brandTitle).first();
    this.productName = page.locator(SELECTORS.pdp.productName).first();
    this.ratingBox = page.locator(SELECTORS.pdp.ratingBox).first();
    this.sellingPrice = page.locator(SELECTORS.pdp.sellingPrice).first();
    this.mrpPrice = page.locator(SELECTORS.pdp.mrpPrice).first();
    this.discountPct = page.locator(SELECTORS.pdp.discountPct).first();
    this.vatInfo = page.locator(SELECTORS.pdp.vatInfo).first();
    this.galleryContainer = page.locator(SELECTORS.pdp.galleryContainer).first();
    this.sellerContainer = page.locator(SELECTORS.pdp.sellerContainer).first();
    this.addToBagButton = page.locator(SELECTORS.pdp.addToBagButton).first();
    this.goToBagLink = page.locator(SELECTORS.pdp.goToBagLink).first();
    this.addedToast = page.locator(SELECTORS.pdp.addedToast).first();
  }

  protected override onPageBound(newPage: Page, newHighlighter: ElementHighlighter): void {
    this.header = new HeaderComponent(newPage, newHighlighter);
    this.imageViewer = new PdpImageViewerComponent(newPage, newHighlighter);
    this.sizeChartDrawer = new SizeChartDrawerComponent(newPage, newHighlighter);
    this.sizeSelector = new SizeSelectorComponent(newPage, newHighlighter);
    this.pincodeChecker = new PincodeCheckerComponent(newPage, newHighlighter);
    this.sections = new PdpSectionsComponent(newPage, newHighlighter);
    this.brandTitle = newPage.locator(SELECTORS.pdp.brandTitle).first();
    this.productName = newPage.locator(SELECTORS.pdp.productName).first();
    this.ratingBox = newPage.locator(SELECTORS.pdp.ratingBox).first();
    this.sellingPrice = newPage.locator(SELECTORS.pdp.sellingPrice).first();
    this.mrpPrice = newPage.locator(SELECTORS.pdp.mrpPrice).first();
    this.discountPct = newPage.locator(SELECTORS.pdp.discountPct).first();
    this.vatInfo = newPage.locator(SELECTORS.pdp.vatInfo).first();
    this.galleryContainer = newPage.locator(SELECTORS.pdp.galleryContainer).first();
    this.sellerContainer = newPage.locator(SELECTORS.pdp.sellerContainer).first();
    this.addToBagButton = newPage.locator(SELECTORS.pdp.addToBagButton).first();
    this.goToBagLink = newPage.locator(SELECTORS.pdp.goToBagLink).first();
    this.addedToast = newPage.locator(SELECTORS.pdp.addedToast).first();
  }

  public async verifyProductSummary(): Promise<ProductDetailSnapshot> {
    await this.expectUrlMatches(ROUTE_PATTERNS.productDetail);

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.brandTitle).toBeVisible();
        await expect(this.productName).toBeVisible();
        await expect(this.sellingPrice).toBeVisible();
        await expect(this.vatInfo).toHaveText(EXPECTED_MESSAGES.pdp.inclusiveOfAllTaxes);

        const brand = (await this.brandTitle.innerText()).trim();
        const name = (await this.productName.innerText()).trim();
        const sellingPriceText = (await this.sellingPrice.innerText()).trim();
        const sellingPrice = parseRupeeAmount(sellingPriceText);
        const taxNote = (await this.vatInfo.innerText()).trim();

        await this.actions.markVerified(this.brandTitle, `Brand: ${brand}`);
        await this.actions.markVerified(this.productName, `Product: ${name}`);

        let ratingText: string | null = null;
        let ratingCountText: string | null = null;
        if (await this.ratingBox.isVisible().catch(() => false)) {
          ratingText = (
            await this.page.locator(SELECTORS.pdp.ratingScore).first().innerText()
          ).trim();
          ratingCountText = (
            await this.page.locator(SELECTORS.pdp.ratingCount).first().innerText()
          ).trim();
          await this.actions.markVerified(this.ratingBox, `Rating: ${ratingText} (${ratingCountText})`);
        }

        let mrpText: string | null = null;
        let mrpValue: number | null = null;
        let discountText: string | null = null;
        const crossedMrpSnapshot = await this.readCrossedOutMrp();
        if (crossedMrpSnapshot) {
          mrpText = crossedMrpSnapshot.mrpText;
          mrpValue = crossedMrpSnapshot.mrpValue;
          await this.actions.markVerified(this.mrpPrice, `MRP: ${mrpText}`);
        }
        if (await this.discountPct.isVisible().catch(() => false)) {
          discountText = (await this.discountPct.innerText()).trim();
          await this.actions.markVerified(this.discountPct, `Discount: ${discountText}`);
        }

        await this.actions.markVerified(this.sellingPrice, `Price: ${sellingPriceText}`);
        await this.actions.markVerified(this.vatInfo, taxNote);

        return {
          brand,
          name,
          ratingText,
          ratingCountText,
          sellingPriceText,
          sellingPrice,
          mrpText,
          mrpValue,
          discountText,
          taxNote,
          galleryImageCount: 0,
          brokenGalleryImages: 0,
        };
      },
      'PDP Product Summary',
      this.brandTitle,
    );
  }

  public async verifyImageGalleryLoaded(): Promise<{ totalImages: number; brokenImages: number }> {
    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.galleryContainer).toBeVisible();
        const result = await this.page.evaluate(async () => {
          const nodes = [...document.querySelectorAll('.image-grid-container .image-grid-image')];
          const urls: string[] = [];

          for (const node of nodes) {
            const rect = node.getBoundingClientRect();
            const bg = getComputedStyle(node).backgroundImage;
            const match = bg.match(/url\(["']?(.*?)["']?\)/);
            if (rect.width > 0 && rect.height > 0 && match?.[1]) {
              urls.push(match[1]);
            }
          }

          const checks = await Promise.all(
            urls.map(
              (src) =>
                new Promise<boolean>((resolve) => {
                  const img = new Image();
                  img.onload = () => resolve(img.naturalWidth > 0);
                  img.onerror = () => resolve(false);
                  img.src = src;
                }),
            ),
          );

          return {
            domTiles: nodes.length,
            totalImages: urls.length,
            brokenImages: checks.filter((ok) => !ok).length,
          };
        });

        expect(result.totalImages, 'Expected several product gallery images').toBeGreaterThanOrEqual(2);
        expect(result.brokenImages, 'Expected zero broken product gallery images').toBe(0);
        await this.actions.markVerified(
          this.galleryContainer,
          `Gallery: ${result.totalImages}/${result.totalImages} Images Loaded`,
        );

        return {
          totalImages: result.totalImages,
          brokenImages: result.brokenImages,
        };
      },
      'PDP Image Gallery',
      this.galleryContainer,
    );
  }

  public async clickAddToBagWithoutSizeAndVerifyError(): Promise<void> {
    await this.actions.click(this.addToBagButton, 'ADD TO BAG (Without Size)');
    await this.sizeSelector.expectPleaseSelectSizeError();
    await this.header.verifyEmptyBagPrecondition();
  }

  public async selectSizeAndVerifySeller(preferredSize: string): Promise<{
    selectedSize: string;
    sellerName: string;
  }> {
    const selectedSize = await this.sizeSelector.selectAvailableSize(preferredSize);

    const sellerName = await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.sellerContainer, 'Seller name should be displayed').toBeVisible();
        const sellerFull = (await this.sellerContainer.innerText()).trim();
        expect(sellerFull).toMatch(EXPECTED_MESSAGES.pdp.sellerPrefixPattern);
        const sellerValue = (
          await this.page.locator(SELECTORS.pdp.sellerNameValue).first().innerText()
        ).trim();
        await this.actions.markVerified(this.sellerContainer, sellerFull);
        return sellerValue;
      },
      'Seller Name After Size Selection',
      this.sellerContainer,
    );

    return { selectedSize, sellerName };
  }

  public async verifyDeliveryPincode(pincode: string): Promise<PincodeServiceabilitySnapshot> {
    return this.pincodeChecker.checkPincodeAndVerify(pincode);
  }

  public async verifyDetailsAndDiscountRule(): Promise<ProductDetailSnapshot> {
    await this.expectUrlMatches(ROUTE_PATTERNS.productDetail);

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.brandTitle).toBeVisible();
        await expect(this.productName).toBeVisible();
        await expect(this.sellingPrice).toBeVisible();
        await expect(this.sizeSelector.container).toBeVisible();

        const brand = (await this.brandTitle.innerText()).trim();
        const name = (await this.productName.innerText()).trim();
        const sellingPriceText = (await this.sellingPrice.innerText()).trim();
        const sellingPrice = parseRupeeAmount(sellingPriceText);

        await this.actions.markVerified(this.brandTitle, `Brand: ${brand}`);
        await this.actions.markVerified(this.productName, `Product: ${name}`);
        await this.actions.markVerified(this.sellingPrice, `Price: ${sellingPriceText}`);

        const crossedMrp = await this.readCrossedOutMrp();
        const hasCrossedOutMrp = Boolean(crossedMrp);
        const hasDiscount = await this.discountPct.isVisible().catch(() => false);
        expect(
          hasCrossedOutMrp === hasDiscount,
          `Crossed-out MRP (${hasCrossedOutMrp}) and discount % (${hasDiscount}) must appear together only on discounted items`,
        ).toBe(true);

        let mrpText: string | null = null;
        let mrpValue: number | null = null;
        let discountText: string | null = null;

        if (crossedMrp) {
          mrpText = crossedMrp.mrpText;
          mrpValue = crossedMrp.mrpValue;
          discountText = (await this.discountPct.innerText()).trim();
          await this.actions.markVerified(this.mrpPrice, `Crossed MRP: ${mrpText}`);
          await this.actions.markVerified(this.discountPct, `Discount: ${discountText}`);
        }

        await this.actions.markVerified(this.sizeSelector.container, 'Sizes Under SELECT SIZE');

        return {
          brand,
          name,
          ratingText: null,
          ratingCountText: null,
          sellingPriceText,
          sellingPrice,
          mrpText,
          mrpValue: mrpValue ?? sellingPrice,
          discountText,
          taxNote: '',
          galleryImageCount: 0,
          brokenGalleryImages: 0,
        };
      },
      'PDP Details & Discount Rule',
      this.brandTitle,
    );
  }

  public async selectFirstNonLowStockSize(): Promise<string> {
    return this.sizeSelector.selectFirstAvailableNonLowStockSize();
  }

  public async readDisplayedPricing(): Promise<{ sellingPrice: number; mrpValue: number }> {
    const sellingPrice = parseRupeeAmount((await this.sellingPrice.innerText()).trim());
    const crossedMrp = await this.readCrossedOutMrp();
    const mrpValue = crossedMrp ? crossedMrp.mrpValue : sellingPrice;
    return { sellingPrice, mrpValue };
  }

  /**
   * Non-discounted Myntra PDPs render `<span class="pdp-mrp">MRP</span><strong>₹ 599</strong>`
   * without a nested `<s>` strike price; only discounted PDPs render a crossed-out `<s>` amount.
   */
  private async readCrossedOutMrp(): Promise<{ mrpText: string; mrpValue: number } | null> {
    const strikeEl = this.mrpPrice.locator('s').first();
    const hasStrike = await strikeEl.isVisible().catch(() => false);
    if (!hasStrike) {
      return null;
    }
    const rawText = (await this.mrpPrice.innerText().catch(() => '')).trim();
    if (!/\d/.test(rawText)) {
      return null;
    }
    return {
      mrpText: rawText,
      mrpValue: parseRupeeAmount(rawText),
    };
  }

  public async addToBagAndVerifyToastAndButton(expectedBagCount = 1): Promise<void> {
    await this.actions.click(this.addToBagButton, 'ADD TO BAG');

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.addedToast, '"Added to bag" toast should appear').toBeVisible({
          timeout: 10_000,
        });
        await expect(this.addedToast).toContainText(EXPECTED_MESSAGES.pdp.addedToBagToast);
        await this.actions.markVerified(this.addedToast, '"Added to bag" Toast');

        await this.header.verifyBagCount(expectedBagCount);

        await expect(this.goToBagLink, 'Button should change to GO TO BAG').toBeVisible();
        await expect(this.goToBagLink).toContainText(EXPECTED_MESSAGES.pdp.goToBagText);
        await this.actions.markVerified(this.goToBagLink, 'GO TO BAG → Button');
      },
      'Add To Bag Outcome',
      this.goToBagLink,
    );
  }

  public async clickGoToBag(): Promise<void> {
    await this.actions.click(this.goToBagLink, 'GO TO BAG');
  }

  public async verifyBrandAndMinDiscount(
    expectedBrand: string,
    minDiscountPercent: number,
  ): Promise<{ brand: string; discountPercent: number }> {
    await this.expectUrlMatches(ROUTE_PATTERNS.productDetail);

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.brandTitle).toBeVisible();
        await expect(this.sellingPrice).toBeVisible();

        const brand = (await this.brandTitle.innerText()).trim();
        expect(brand.toLowerCase()).toBe(expectedBrand.toLowerCase());
        await this.actions.markVerified(this.brandTitle, `Brand: ${brand}`);

        const priceText = (await this.sellingPrice.innerText()).trim();
        const sellingPrice = parseRupeeAmount(priceText);
        const crossedMrp = await this.readCrossedOutMrp();
        const mrpValue = crossedMrp ? crossedMrp.mrpValue : null;
        const discountText = await this.discountPct.innerText().catch(() => '');
        const discountPercent = parseDiscountPercent(
          discountText.trim() || null,
          mrpValue,
          sellingPrice,
        );

        expect(
          discountPercent,
          `Expected discount >= ${minDiscountPercent}%, got "${discountText}"`,
        ).toBeGreaterThanOrEqual(minDiscountPercent);

        if (await this.discountPct.isVisible().catch(() => false)) {
          await this.actions.markVerified(
            this.discountPct,
            `Discount: ${discountText.trim()} (>= ${minDiscountPercent}%)`,
          );
        } else {
          await this.actions.markVerified(
            this.sellingPrice,
            `Price: ${priceText} (${discountPercent}% OFF)`,
          );
        }

        return { brand, discountPercent: discountPercent! };
      },
      `PDP ${expectedBrand} >= ${minDiscountPercent}% OFF`,
      this.brandTitle,
    );
  }

  public async hasMoreColorsThumbnails(): Promise<boolean> {
    await this.expectUrlMatches(ROUTE_PATTERNS.productDetail);
    await expect(this.brandTitle).toBeVisible();
    await this.page.waitForTimeout(400);
    const thumbCount = await this.page.locator(SELECTORS.pdp.moreColorsLinks).count();
    return thumbCount > 0;
  }

  public async verifyHeaderBreadcrumbsAndConditionalRating(): Promise<{
    brand: string;
    name: string;
    breadcrumbs: string[];
    hasRatingBox: boolean;
    ratingText: string | null;
    ratingCountText: string | null;
  }> {
    await this.expectUrlMatches(ROUTE_PATTERNS.productDetail);

    return this.actions.runWithErrorHighlight(
      async () => {
        const breadcrumbBar = this.page.locator(SELECTORS.pdp.breadcrumbs).first();
        await expect(breadcrumbBar).toBeVisible();
        const breadcrumbs = (
          await this.page.locator(SELECTORS.pdp.breadcrumbItems).allInnerTexts()
        ).map((t) => t.trim());
        expect(breadcrumbs.length, 'PDP breadcrumbs should be populated').toBeGreaterThanOrEqual(3);
        await this.actions.markVerified(breadcrumbBar, `Breadcrumbs: ${breadcrumbs.slice(0, 4).join(' / ')}`);

        await expect(this.brandTitle).toBeVisible();
        await expect(this.productName).toBeVisible();
        const brand = (await this.brandTitle.innerText()).trim();
        const name = (await this.productName.innerText()).trim();
        await this.actions.markVerified(this.brandTitle, `Brand: ${brand}`);
        await this.actions.markVerified(this.productName, `Name: ${name}`);

        const hasRatingBox = await this.ratingBox.isVisible().catch(() => false);
        let ratingText: string | null = null;
        let ratingCountText: string | null = null;
        if (hasRatingBox) {
          ratingText = (await this.page.locator(SELECTORS.pdp.ratingScore).first().innerText()).trim();
          ratingCountText = (
            await this.page.locator(SELECTORS.pdp.ratingCount).first().innerText()
          ).trim();
          expect(ratingText.length).toBeGreaterThan(0);
          expect(ratingCountText).toMatch(/Ratings?/i);
          await this.actions.markVerified(this.ratingBox, `Rating Box: ${ratingText} ★ | ${ratingCountText}`);
        } else {
          await expect(this.ratingBox).toHaveCount(0);
        }

        return { brand, name, breadcrumbs, hasRatingBox, ratingText, ratingCountText };
      },
      'PDP Breadcrumbs, Brand, Name & Rating',
      this.brandTitle,
    );
  }

  public async verifyRightColumnPricingAndTax(
    headerInfo: Omit<
      ProductHeaderAndPricingSnapshot,
      'sellingPriceText' | 'sellingPrice' | 'isDiscounted' | 'mrpText' | 'discountText' | 'taxNote'
    >,
  ): Promise<ProductHeaderAndPricingSnapshot> {
    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.sellingPrice).toBeVisible();
        await expect(this.vatInfo).toBeVisible();
        await expect(this.vatInfo).toHaveText(EXPECTED_MESSAGES.pdp.inclusiveOfAllTaxes);

        const sellingPriceText = (await this.sellingPrice.innerText()).trim();
        const sellingPrice = parseRupeeAmount(sellingPriceText);
        const taxNote = (await this.vatInfo.innerText()).trim();

        const priceStrong = this.page.locator(SELECTORS.pdp.sellingPriceStrong).first();
        const fontWeight = await priceStrong.evaluate((el) =>
          Number.parseInt(getComputedStyle(el).fontWeight, 10),
        );
        expect(fontWeight, 'Selling price should be bold').toBeGreaterThanOrEqual(600);

        // Verify green-tinted tax note (G component strictly exceeds R)
        const vatColor = await this.vatInfo.evaluate((el) => getComputedStyle(el).color);
        const rgbMatch = vatColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        expect(rgbMatch, `Expected RGB tax note color, got "${vatColor}"`).toBeTruthy();
        if (rgbMatch) {
          expect(Number(rgbMatch[2]), 'Tax note color should be green-tinted').toBeGreaterThan(
            Number(rgbMatch[1]),
          );
        }

        const crossedMrp = await this.readCrossedOutMrp();
        const isDiscounted = Boolean(crossedMrp);
        let mrpText: string | null = null;
        let discountText: string | null = null;

        if (crossedMrp) {
          mrpText = crossedMrp.mrpText;
          const strikeDecor = await this.mrpPrice
            .locator('s')
            .first()
            .evaluate((el) => getComputedStyle(el).textDecorationLine);
          expect(strikeDecor).toContain('line-through');

          await expect(this.discountPct).toBeVisible();
          discountText = (await this.discountPct.innerText()).trim();
          expect(discountText).toMatch(/\(\d+%\s*OFF\)|Rs\.\s*\d+\s*OFF/i);

          const discountColor = await this.discountPct.evaluate((el) => getComputedStyle(el).color);
          expect(discountColor, 'Discount % should be orange-tinted').toMatch(
            /rgb\((2[0-5]\d|1\d\d),/,
          );

          await this.actions.markVerified(this.mrpPrice, `Crossed MRP: ${mrpText}`);
          await this.actions.markVerified(this.discountPct, `Orange Discount: ${discountText}`);
        } else {
          await expect(this.discountPct).toHaveCount(0);
        }

        await this.actions.markVerified(this.sellingPrice, `Bold Price: ${sellingPriceText}`);
        await this.actions.markVerified(this.vatInfo, `Green Tax Note: ${taxNote}`);

        return {
          ...headerInfo,
          sellingPriceText,
          sellingPrice,
          isDiscounted,
          mrpText,
          discountText,
          taxNote,
        };
      },
      'PDP Right-Column Price, MRP, Discount & Tax Note',
      this.sellingPrice,
    );
  }
}
