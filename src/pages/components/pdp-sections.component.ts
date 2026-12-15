import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { ProductMoreColorsBaseline } from '@app-types/product.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';
import { parseRupeeAmount } from '@utils/parsers/price.parser';

/**
 * Verifies lower and right-column PDP discovery sections:
 * BEST OFFERS, PRODUCT DETAILS, RATINGS, SIMILAR PRODUCTS, and MORE COLORS navigation.
 */
export class PdpSectionsComponent {
  private readonly actions: HighlightedActions;
  public readonly offersContainer: Locator;
  public readonly offersHeading: Locator;
  public readonly detailsContainer: Locator;
  public readonly supplierInfo: Locator;
  public readonly ratingsContainer: Locator;
  public readonly similarContainer: Locator;
  public readonly moreColorsContainer: Locator;
  public readonly moreColorsLinks: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.offersContainer = page.locator(SELECTORS.pdp.offersContainer).first();
    this.offersHeading = page.locator(SELECTORS.pdp.offersHeading).first();
    this.detailsContainer = page.locator(SELECTORS.pdp.detailsContainer).first();
    this.supplierInfo = page.locator(SELECTORS.pdp.supplierDesktopInfo).first();
    this.ratingsContainer = page.locator(SELECTORS.pdp.ratingsContainer).first();
    this.similarContainer = page.locator(SELECTORS.pdp.similarContainer).first();
    this.moreColorsContainer = page.locator(SELECTORS.pdp.moreColorsContainer).first();
    this.moreColorsLinks = page.locator(SELECTORS.pdp.moreColorsLinks);
  }

  public async verifyBestOffers(): Promise<{ couponCode: string | null }> {
    await this.offersContainer.scrollIntoViewIfNeeded().catch(() => undefined);

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.offersContainer).toBeVisible();
        await expect(this.offersHeading).toContainText(EXPECTED_MESSAGES.pdp.bestOffersHeading);

        const offersText = (await this.offersContainer.innerText()).trim();
        expect(offersText).toMatch(/Best Price/i);
        expect(offersText).toMatch(/Applicable on|Max Discount|Coupon code/i);

        const eligibleLink = this.page.locator(SELECTORS.pdp.offersEligibleLink).first();
        await expect(eligibleLink).toBeVisible();
        expect(offersText).toMatch(EXPECTED_MESSAGES.pdp.viewEligibleProducts);

        const bankOffersVisible = await this.page
          .locator(SELECTORS.pdp.offersBankSection)
          .first()
          .isVisible()
          .catch(() => false);
        expect(bankOffersVisible || /Bank|Credit Card|Discount/i.test(offersText)).toBe(true);

        const couponCode = (
          await this.page
            .locator(SELECTORS.pdp.offersCouponCode)
            .first()
            .innerText()
            .catch(() => '')
        ).trim() || null;

        await this.actions.markVerified(
          this.offersContainer,
          `BEST OFFERS${couponCode ? ` (Coupon: ${couponCode})` : ''}`,
        );
        return { couponCode };
      },
      'PDP Best Offers Section',
      this.offersContainer,
    );
  }

  public async verifyProductDetailsAndCode(expectedProductCode: string): Promise<void> {
    await this.detailsContainer.scrollIntoViewIfNeeded().catch(() => undefined);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.detailsContainer).toBeVisible();
        const detailsText = (await this.detailsContainer.innerText()).trim();
        expect(detailsText).toMatch(/PRODUCT DETAILS/i);
        expect(detailsText).toMatch(/Size & Fit/i);
        expect(detailsText).toMatch(/Material & Care/i);

        const descriptionEl = this.page.locator(SELECTORS.pdp.detailsDescription).first();
        await expect(descriptionEl).toBeVisible();

        const supplierSection = this.supplierInfo;
        await supplierSection.scrollIntoViewIfNeeded().catch(() => undefined);
        await expect(supplierSection).toBeVisible();
        const supplierText = (await supplierSection.innerText()).trim();
        expect(supplierText).toMatch(EXPECTED_MESSAGES.pdp.productCodePattern(expectedProductCode));
        expect(supplierText).toMatch(EXPECTED_MESSAGES.pdp.sellerPrefixPattern);

        await this.actions.markVerified(
          this.detailsContainer,
          `PRODUCT DETAILS + Code ${expectedProductCode} & Seller`,
        );
      },
      'PDP Product Details Section',
      this.detailsContainer,
    );
  }

  public async verifyRatingsSection(
    expectedScore: string | null,
    expectedCount: string | null,
  ): Promise<void> {
    if (!expectedScore || !expectedCount) {
      await expect(this.ratingsContainer).toHaveCount(0);
      return;
    }

    await this.ratingsContainer.scrollIntoViewIfNeeded().catch(() => undefined);
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.ratingsContainer).toBeVisible();
        await expect(this.page.locator(SELECTORS.pdp.ratingsHeading).first()).toContainText(
          EXPECTED_MESSAGES.pdp.ratingsHeading,
        );

        const avgText = (await this.page.locator(SELECTORS.pdp.ratingsAverage).first().innerText()).trim();
        const countDesc = (
          await this.page.locator(SELECTORS.pdp.ratingsCountDesc).first().innerText()
        ).trim();
        expect(avgText).toBe(expectedScore);

        const normalizedHeaderCount = expectedCount.replace(/\s*Ratings?/i, '').trim().toLowerCase();
        expect(countDesc.toLowerCase()).toContain(normalizedHeaderCount);

        const barsCount = await this.page.locator(SELECTORS.pdp.ratingsBars).count();
        expect(barsCount, 'Star breakdown should include 5★ down to 1★').toBe(5);

        const reviewsHeadline = this.page.locator(SELECTORS.pdp.reviewsHeadline).first();
        if (await reviewsHeadline.isVisible().catch(() => false)) {
          await reviewsHeadline.scrollIntoViewIfNeeded().catch(() => undefined);
          await expect(reviewsHeadline).toContainText(EXPECTED_MESSAGES.pdp.customerReviewsHeading);
          const reviewCardCount = await this.page.locator(SELECTORS.pdp.reviewCards).count();
          expect(reviewCardCount).toBeGreaterThan(0);
        }

        const customerPhotos = this.page.locator(SELECTORS.pdp.customerPhotosSection).first();
        if (await customerPhotos.isVisible().catch(() => false)) {
          await this.actions.markVerified(customerPhotos, 'Customer Photos Section Present');
        }

        await this.actions.markVerified(
          this.ratingsContainer,
          `RATINGS Verified (${avgText}★ | ${normalizedHeaderCount})`,
        );
      },
      'PDP Ratings & Reviews Section',
      this.ratingsContainer,
    );
  }

  public async verifySimilarProductsSection(): Promise<number> {
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.78));
    await this.page.waitForTimeout(500);

    const hasSimilar = await this.similarContainer.isVisible().catch(() => false);
    if (!hasSimilar) {
      return 0;
    }

    await this.similarContainer.scrollIntoViewIfNeeded().catch(() => undefined);
    await this.page.waitForTimeout(500);

    return this.actions.runWithErrorHighlight(
      async () => {
        const heading = this.page.locator(SELECTORS.pdp.similarHeading).first();
        await expect(heading).toHaveText(EXPECTED_MESSAGES.pdp.similarProductsHeading);

        const tiles = this.page.locator(SELECTORS.pdp.similarTiles);
        const count = await tiles.count();
        expect(count, 'Expected tiles in SIMILAR PRODUCTS grid').toBeGreaterThan(0);

        const inspectLimit = Math.min(4, count);
        for (let i = 0; i < inspectLimit; i += 1) {
          const tile = tiles.nth(i);
          await tile.scrollIntoViewIfNeeded().catch(() => undefined);
          await expect(tile.locator('.product-item-brand')).not.toHaveText('');
          await expect(tile.locator('.product-item-title')).not.toHaveText('');
          await expect(tile.locator('.product-item-selling-price')).toContainText(/Rs\.|₹/i);
        }

        await this.actions.markVerified(heading, `SIMILAR PRODUCTS (${count} tiles)`);
        return count;
      },
      'PDP Similar Products Section',
      this.similarContainer,
    );
  }

  public async scrollBackTopAndCaptureMoreColorsBaseline(): Promise<ProductMoreColorsBaseline> {
    await this.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }));
    await this.moreColorsContainer.scrollIntoViewIfNeeded().catch(() => undefined);

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.moreColorsContainer).toBeVisible();
        await expect(this.page.locator(SELECTORS.pdp.moreColorsHeading).first()).toContainText(
          EXPECTED_MESSAGES.pdp.moreColorsHeading,
        );
        const thumbCount = await this.moreColorsLinks.count();
        expect(thumbCount, 'Expected color variant thumbnails under MORE COLORS').toBeGreaterThan(0);

        const data = await this.page.evaluate(() => {
          const name = document.querySelector('h1.pdp-name')?.textContent?.trim() ?? '';
          const priceText = document.querySelector('.pdp-price')?.textContent?.trim() ?? '';
          const desc = document.querySelector('.pdp-product-description-content')?.textContent?.trim() ?? '';
          const baseColour = (window as unknown as { __myx?: { pdpData?: { baseColour?: string } } })
            .__myx?.pdpData?.baseColour;
          const thumbnailColors = [...document.querySelectorAll('.colors-container a')].map((a) =>
            (a.getAttribute('title') ?? '').trim(),
          );
          return { name, priceText, desc, baseColour: baseColour?.trim() ?? '', thumbnailColors };
        });

        const productCode = this.extractProductCodeFromUrl(this.page.url());
        const sellingPrice = parseRupeeAmount(data.priceText);
        const colorHint =
          data.baseColour ||
          this.inferColorFromText(`${data.name} ${data.desc}`) ||
          '';

        await this.actions.markVerified(
          this.moreColorsContainer,
          `MORE COLORS Baseline: #${productCode} (${colorHint || 'Color'}, ₹${sellingPrice})`,
        );

        return {
          productCode,
          name: data.name,
          sellingPriceText: data.priceText,
          sellingPrice,
          colorHint,
          thumbnailColors: data.thumbnailColors,
        };
      },
      'PDP MORE COLORS Baseline',
      this.moreColorsContainer,
    );
  }

  public async clickFirstMoreColorInSameTab(original: ProductMoreColorsBaseline): Promise<{
    newProductCode: string;
    newName: string;
    newPriceText: string;
  }> {
    const firstThumb = this.moreColorsLinks.first();
    const targetAttr = await firstThumb.getAttribute('target');
    expect(targetAttr, 'MORE COLORS link should open in the same tab').not.toBe('_blank');

    const tabsBefore = this.page.context().pages().length;
    await this.actions.click(firstThumb, 'First MORE COLORS Thumbnail');

    await this.page.waitForURL(
      (url) =>
        /\/buy(\?.*)?$/i.test(url.toString()) &&
        this.extractProductCodeFromUrl(url.toString()) !== original.productCode,
      { timeout: 20_000, waitUntil: 'domcontentloaded' },
    );
    await this.actions.showNavigationToast(`NAVIGATED · ${new URL(this.page.url()).pathname}`);

    const tabsAfter = this.page.context().pages().length;
    expect(tabsAfter, 'MORE COLORS navigation must stay in the same tab').toBe(tabsBefore);

    return this.actions.runWithErrorHighlight(
      async () => {
        const nameEl = this.page.locator(SELECTORS.pdp.productName).first();
        const priceEl = this.page.locator(SELECTORS.pdp.sellingPrice).first();
        const sizesEl = this.page.locator(SELECTORS.pdp.sizeContainer).first();
        const soldOutEl = this.page.getByText(EXPECTED_MESSAGES.pdp.soldOutState).first();
        await expect(nameEl).toBeVisible();
        await expect(priceEl).toBeVisible();
        await expect(
          sizesEl.or(soldOutEl),
          'Switched MORE COLORS variant should display sizes or an explicit out-of-stock state',
        ).toBeVisible();

        const newName = (await nameEl.innerText()).trim();
        const newPriceText = (await priceEl.innerText()).trim();
        const newProductCode = this.extractProductCodeFromUrl(this.page.url());
        expect(newProductCode).not.toBe(original.productCode);

        const hasSizes = await sizesEl.isVisible().catch(() => false);
        await this.actions.markVerified(
          hasSizes ? sizesEl : soldOutEl,
          hasSizes
            ? `Switched Same Tab: #${newProductCode} (${newPriceText})`
            : `Switched Same Tab: #${newProductCode} (Sold Out Variant)`,
        );
        return { newProductCode, newName, newPriceText };
      },
      'Switched MORE COLORS PDP',
      this.page.locator(SELECTORS.pdp.brandTitle).first(),
    );
  }

  public async hoverMoreColorsFindOriginalAndNavigateBack(
    original: ProductMoreColorsBaseline,
  ): Promise<{ hoveredColorTitles: string[]; matchedOriginalTitle: string }> {
    await this.moreColorsContainer.scrollIntoViewIfNeeded().catch(() => undefined);

    const { hoveredColorTitles, matchedOriginalTitle } = await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.moreColorsContainer).toBeVisible();
        const count = await this.moreColorsLinks.count();
        expect(count).toBeGreaterThan(0);

        const hoveredColorTitles: string[] = [];
        let matchedOriginalTitle = '';

        for (let i = 0; i < count; i += 1) {
          const thumb = this.moreColorsLinks.nth(i);
          await this.actions.hover(thumb, `MORE COLORS Thumbnail #${i + 1}`);
          const title = ((await thumb.getAttribute('title')) ?? '').trim();
          const href = ((await thumb.getAttribute('href')) ?? '').trim();
          hoveredColorTitles.push(title);

          if (href.includes(`/${original.productCode}/buy`)) {
            matchedOriginalTitle = title;
            if (original.colorHint) {
              expect(
                title.toLowerCase(),
                `Original thumbnail title "${title}" should reflect noted colour "${original.colorHint}"`,
              ).toContain(original.colorHint.toLowerCase());
            }
            await this.actions.markVerified(thumb, `Original Color Thumbnail: "${title}"`);
          }
        }

        expect(
          matchedOriginalTitle.length,
          `Expected MORE COLORS thumbnail pointing back to product #${original.productCode}`,
        ).toBeGreaterThan(0);

        return { hoveredColorTitles, matchedOriginalTitle };
      },
      'MORE COLORS Thumbnail Hover Check',
      this.moreColorsContainer,
    );

    const tabsBeforeBack = this.page.context().pages().length;
    await this.page.goBack({ waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast(`BACK · ${new URL(this.page.url()).pathname}`);

    const tabsAfterBack = this.page.context().pages().length;
    expect(tabsAfterBack, 'Browser Back must stay in the same tab').toBe(tabsBeforeBack);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.page).toHaveURL(new RegExp(`/${original.productCode}/buy(?:\\?|$)`, 'i'));
        const restoredCode = this.extractProductCodeFromUrl(this.page.url());
        expect(restoredCode).toBe(original.productCode);

        const nameEl = this.page.locator(SELECTORS.pdp.productName).first();
        const priceEl = this.page.locator(SELECTORS.pdp.sellingPrice).first();
        await expect(nameEl).toBeVisible();
        await expect(priceEl).toBeVisible();

        const restoredName = (await nameEl.innerText()).trim();
        const restoredPrice = parseRupeeAmount((await priceEl.innerText()).trim());
        expect(restoredName).toBe(original.name);
        expect(restoredPrice).toBe(original.sellingPrice);

        await this.actions.markVerified(
          nameEl,
          `Restored Original PDP #${restoredCode} (₹${restoredPrice})`,
        );
      },
      'Original PDP Restored After Back',
      this.page.locator(SELECTORS.pdp.productName).first(),
    );

    return { hoveredColorTitles, matchedOriginalTitle };
  }

  public extractProductCodeFromUrl(url: string): string {
    const match = url.match(/\/(\d+)\/buy(?:\?|$)/i);
    if (!match) {
      throw new Error(`Unable to extract numeric product code from PDP URL: "${url}"`);
    }
    return match[1];
  }

  private inferColorFromText(text: string): string {
    const knownColors = [
      'Black',
      'White',
      'Navy',
      'Blue',
      'Olive',
      'Green',
      'Grey',
      'Charcoal',
      'Red',
      'Maroon',
      'Beige',
      'Brown',
      'Rust',
      'Orange',
      'Yellow',
      'Pink',
      'Teal',
      'Purple',
    ];
    for (const colour of knownColors) {
      if (new RegExp(`\\b${colour}\\b`, 'i').test(text)) {
        return colour;
      }
    }
    return '';
  }
}
