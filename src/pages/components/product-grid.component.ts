import { expect, Locator, Page } from '@playwright/test';
import { SELECTORS } from '@constants/selectors.constants';
import { ProductTileSnapshot } from '@app-types/product.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';
import { parseDiscountPercent, parseRupeeAmount } from '@utils/parsers/price.parser';

interface RawTileEval {
  index: number;
  productId: string | null;
  brand: string;
  name: string;
  href: string;
  hasVisibleImage: boolean;
  imageLoaded: boolean;
  priceText: string;
  hasDiscount: boolean;
  strikeMrpText: string | null;
  discountBadgeText: string | null;
  hasRatingContainer: boolean;
  ratingText: string | null;
  ratingCountText: string | null;
  isAd: boolean;
}

function mapRawTile(tile: RawTileEval): ProductTileSnapshot {
  const sellingPrice = parseRupeeAmount(tile.priceText);
  const strikeMrpValue = tile.strikeMrpText ? parseRupeeAmount(tile.strikeMrpText) : null;
  return {
    ...tile,
    sellingPrice,
    strikeMrpValue,
    discountPercent: parseDiscountPercent(tile.discountBadgeText, strikeMrpValue, sellingPrice),
  };
}

export class ProductGridComponent {
  private readonly actions: HighlightedActions;
  public readonly resultsList: Locator;
  public readonly tiles: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.resultsList = page.locator(SELECTORS.plp.resultsList).first();
    this.tiles = page.locator(SELECTORS.plp.productTile);
  }

  /**
   * Scrolls down through all product tiles in the current grid view so lazy-loaded images load,
   * then collects a complete DOM snapshot of each tile up to `maxTiles`.
   */
  public async scrollAndInspectTiles(maxTiles = 50): Promise<ProductTileSnapshot[]> {
    await expect(this.resultsList).toBeVisible();
    const totalAvailable = await this.tiles.count();
    const countToInspect = Math.min(totalAvailable, maxTiles);

    await this.actions.withWaitBanner('Scrolling Grid & Loading Tile Images', async () => {
      for (let i = 0; i < countToInspect; i += 4) {
        const targetTile = this.tiles.nth(Math.min(i, countToInspect - 1));
        await targetTile.scrollIntoViewIfNeeded().catch(() => undefined);
        await this.page.waitForTimeout(80);
      }
      // Return smoothly toward the top of the grid after forcing lazy images to hydrate
      await this.tiles.first().scrollIntoViewIfNeeded().catch(() => undefined);
    });

    // Wait briefly for lazy <img> elements inside inspected tiles to finish decoding
    await expect
      .poll(
        async () => {
          return this.page.evaluate((limit) => {
            const items = [...document.querySelectorAll('ul.results-base > li.product-base')].slice(
              0,
              limit,
            );
            return items.every((li) => {
              const img = li.querySelector('picture img.img-responsive') as HTMLImageElement | null;
              return Boolean(img && img.complete && img.naturalWidth > 0);
            });
          }, countToInspect);
        },
        { message: 'Expected all scrolled product tile images to load', timeout: 15_000 },
      )
      .toBe(true);

    const rawTiles = await this.page.evaluate((limit) => {
      const items = [...document.querySelectorAll('ul.results-base > li.product-base')].slice(0, limit);
      return items.map((li, index) => {
        const img = li.querySelector('picture img.img-responsive') as HTMLImageElement | null;
        const imgRect = img ? img.getBoundingClientRect() : null;
        const brand = li.querySelector('.product-brand')?.textContent?.trim() ?? '';
        const name = li.querySelector('.product-product')?.textContent?.trim() ?? '';
        const href = li.querySelector('a')?.getAttribute('href') ?? '';

        const discountedEl = li.querySelector('.product-discountedPrice');
        const regularPriceSpan = li.querySelector('.product-price > span');
        const priceText = (discountedEl ?? regularPriceSpan)?.textContent?.trim() ?? '';

        const strikeEl = li.querySelector('.product-strike');
        const discountEl = li.querySelector('.product-discountPercentage');
        const ratingsContainer = li.querySelector('.product-ratingsContainer');
        const ratingCountEl = li.querySelector('.product-ratingsCount');
        const ratingScoreEl = ratingsContainer?.querySelector('span:first-child');

        return {
          index,
          productId: li.getAttribute('id'),
          brand,
          name,
          href,
          hasVisibleImage: Boolean(imgRect && imgRect.width > 0 && imgRect.height > 0),
          imageLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
          priceText,
          hasDiscount: Boolean(discountedEl || strikeEl || discountEl),
          strikeMrpText: strikeEl?.textContent?.trim() ?? null,
          discountBadgeText: discountEl?.textContent?.trim() ?? null,
          hasRatingContainer: Boolean(ratingsContainer),
          ratingText: ratingScoreEl?.textContent?.trim() ?? null,
          ratingCountText: ratingCountEl?.textContent?.replace('|', '').trim() ?? null,
          isAd: Boolean(li.querySelector('.product-waterMark')),
        };
      });
    }, countToInspect);

    const snapshots: ProductTileSnapshot[] = rawTiles.map(mapRawTile);

    // Highlight representative tiles visually in headed mode without slowing down 50x
    if (snapshots.length > 0) {
      await this.actions.markVerified(this.tiles.first(), `Tile #1 (${snapshots[0].brand})`);
    }
    const discountedSample = snapshots.find((t) => t.hasDiscount);
    if (discountedSample) {
      await this.actions.markVerified(
        this.tiles.nth(discountedSample.index),
        `Discounted Tile #${discountedSample.index + 1} (${discountedSample.discountBadgeText})`,
      );
    }
    const unratedSample = snapshots.find((t) => !t.hasRatingContainer);
    if (unratedSample) {
      await this.actions.markVerified(
        this.tiles.nth(unratedSample.index),
        `Unrated Tile #${unratedSample.index + 1} (No Rating Shown)`,
      );
    }

    return snapshots;
  }

  public async readTopNTiles(count: number): Promise<ProductTileSnapshot[]> {
    const rawTiles = await this.page.evaluate((limit) => {
      const items = [...document.querySelectorAll('ul.results-base > li.product-base')].slice(0, limit);
      return items.map((li, index) => {
        const img = li.querySelector('picture img.img-responsive') as HTMLImageElement | null;
        const imgRect = img ? img.getBoundingClientRect() : null;
        const discountedEl = li.querySelector('.product-discountedPrice');
        const regularPriceSpan = li.querySelector('.product-price > span');
        const priceText = (discountedEl ?? regularPriceSpan)?.textContent?.trim() ?? '';
        const strikeEl = li.querySelector('.product-strike');
        const discountEl = li.querySelector('.product-discountPercentage');
        const ratingsContainer = li.querySelector('.product-ratingsContainer');

        return {
          index,
          productId: li.getAttribute('id'),
          brand: li.querySelector('.product-brand')?.textContent?.trim() ?? '',
          name: li.querySelector('.product-product')?.textContent?.trim() ?? '',
          href: li.querySelector('a')?.getAttribute('href') ?? '',
          hasVisibleImage: Boolean(imgRect && imgRect.width > 0 && imgRect.height > 0),
          imageLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
          priceText,
          hasDiscount: Boolean(discountedEl || strikeEl || discountEl),
          strikeMrpText: strikeEl?.textContent?.trim() ?? null,
          discountBadgeText: discountEl?.textContent?.trim() ?? null,
          hasRatingContainer: Boolean(ratingsContainer),
          ratingText: ratingsContainer?.querySelector('span:first-child')?.textContent?.trim() ?? null,
          ratingCountText:
            li.querySelector('.product-ratingsCount')?.textContent?.replace('|', '').trim() ?? null,
          isAd: Boolean(li.querySelector('.product-waterMark')),
        };
      });
    }, count);

    return rawTiles.map(mapRawTile);
  }

  public async verifyAllVisibleTilesMatchBrand(brandName: string): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        const brands = await this.page.evaluate(() =>
          [...document.querySelectorAll('ul.results-base > li.product-base .product-brand')].map((el) =>
            el.textContent?.trim() ?? '',
          ),
        );
        expect(brands.length, 'Expected filtered product tiles').toBeGreaterThan(0);
        for (const brand of brands) {
          expect(brand.toLowerCase()).toBe(brandName.toLowerCase());
        }
        await this.actions.markVerified(
          this.tiles.first(),
          `All ${brands.length} Visible Tiles Are "${brandName}"`,
        );
      },
      `Brand Filter Results (${brandName})`,
      this.tiles.first(),
    );
  }

  /**
   * Clicks the first product tile and captures the popup tab when opened via target="_blank".
   */
  public async clickFirstProduct(): Promise<Page> {
    return this.clickProductAtIndex(0);
  }

  /**
   * Clicks the first organic (non-AD) product tile and returns the opened Page.
   */
  public async clickFirstOrganicProduct(): Promise<Page> {
    const organicTile = this.tiles
      .filter({ hasNot: this.page.locator(SELECTORS.plp.tileAdWatermark) })
      .first();
    return this.openTile(organicTile, 'First Organic Product Tile');
  }

  /**
   * Clicks the product tile at `index` and returns the opened Page (handling target="_blank").
   */
  public async clickProductAtIndex(index: number): Promise<Page> {
    const label = index === 0 ? 'First Product Tile' : `Product Tile #${index + 1}`;
    return this.openTile(this.tiles.nth(index), label);
  }

  private async openTile(tile: Locator, label: string): Promise<Page> {
    await tile.scrollIntoViewIfNeeded().catch(() => undefined);
    const tileLink = tile.locator(SELECTORS.plp.tileLink).first();
    const targetAttr = await tileLink.getAttribute('target');

    if (targetAttr === '_blank') {
      const popupPromise = this.page.context().waitForEvent('page', { timeout: 20_000 });
      await this.actions.click(tileLink, `${label} (Opens New Tab)`);
      const newPage = await popupPromise;
      await newPage.waitForLoadState('domcontentloaded');
      return newPage;
    }

    await this.actions.click(tileLink, label);
    await this.page.waitForLoadState('domcontentloaded');
    return this.page;
  }
}
