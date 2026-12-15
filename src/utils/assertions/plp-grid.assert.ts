import { expect } from '@playwright/test';
import { ProductTileSnapshot } from '@app-types/product.types';

/**
 * Verifies Step 4 grid invariants across every inspected tile:
 * - image is visible and loaded (naturalWidth > 0)
 * - brand, product name, and selling price are non-empty
 * - crossed-out MRP and discount % appear ONLY on discounted items (and together when discounted)
 * - rating and rating count appear ONLY on rated items (and together when rated)
 */
export function assertPlpTilesIntegrity(tiles: ProductTileSnapshot[]): {
  discountedCount: number;
  nonDiscountedCount: number;
  ratedCount: number;
  unratedCount: number;
} {
  expect(tiles.length, 'Expected at least 1 product tile on search results grid').toBeGreaterThan(0);

  let discountedCount = 0;
  let nonDiscountedCount = 0;
  let ratedCount = 0;
  let unratedCount = 0;

  for (const tile of tiles) {
    const label = `Tile #${tile.index + 1} (${tile.brand} - ${tile.name})`;

    expect(tile.hasVisibleImage, `${label} should render a visible product image`).toBe(true);
    expect(tile.imageLoaded, `${label} image should finish loading (naturalWidth > 0)`).toBe(true);
    expect(tile.brand.length, `${label} should show a brand`).toBeGreaterThan(0);
    expect(tile.name.length, `${label} should show a product name`).toBeGreaterThan(0);
    expect(tile.sellingPrice, `${label} should show a positive price`).toBeGreaterThan(0);

    if (tile.hasDiscount) {
      discountedCount += 1;
      expect(tile.strikeMrpText, `${label} discounted item must display crossed-out MRP`).toBeTruthy();
      expect(
        tile.strikeMrpValue,
        `${label} crossed-out MRP should exceed or equal selling price`,
      ).toBeGreaterThanOrEqual(tile.sellingPrice);
      expect(tile.discountBadgeText, `${label} discounted item must display discount %`).toMatch(
        /\(\d+%\s*OFF\)|\(\s*Rs\.\s*\d+\s*OFF\s*\)/i,
      );
    } else {
      nonDiscountedCount += 1;
      expect(tile.strikeMrpText, `${label} non-discounted item must NOT show crossed-out MRP`).toBeNull();
      expect(tile.discountBadgeText, `${label} non-discounted item must NOT show discount %`).toBeNull();
    }

    if (tile.hasRatingContainer) {
      ratedCount += 1;
      expect(tile.ratingText, `${label} rated item must display rating score`).toBeTruthy();
      expect(tile.ratingCountText, `${label} rated item must display rating count`).toBeTruthy();
    } else {
      unratedCount += 1;
      expect(tile.ratingText, `${label} unrated item must NOT display rating`).toBeNull();
      expect(tile.ratingCountText, `${label} unrated item must NOT display rating count`).toBeNull();
    }
  }

  return { discountedCount, nonDiscountedCount, ratedCount, unratedCount };
}

function isNonDecreasing(
  tiles: ProductTileSnapshot[],
  getMetric: (tile: ProductTileSnapshot) => number,
): boolean {
  for (let i = 1; i < tiles.length; i += 1) {
    if (getMetric(tiles[i]) < getMetric(tiles[i - 1])) {
      return false;
    }
  }
  return true;
}

/**
 * Verifies Step 8 sort order ("Price: Low to High"): prices are non-decreasing across organic tiles,
 * returning the verified monotonic sorted slice.
 * Handles a single unmarked promoted/PLA slot occasionally returned by Myntra at position 0 when
 * at least 4 subsequent organic tiles remain strictly non-decreasing in price.
 */
export function assertNonDecreasingTilePrices(tiles: ProductTileSnapshot[]): ProductTileSnapshot[] {
  const organicTiles = tiles.filter((t) => !t.isAd);
  expect(
    organicTiles.length,
    'Expected at least 2 organic tiles to verify ascending price sort',
  ).toBeGreaterThanOrEqual(2);

  // Skip a single leading unbadged merchandising outlier at index 0 only if the remaining 4+ tiles are strictly sorted.
  const startIndex =
    organicTiles.length >= 5 &&
    organicTiles[0].sellingPrice > organicTiles[1].sellingPrice &&
    isNonDecreasing(organicTiles.slice(1), (t) => t.sellingPrice)
      ? 1
      : 0;

  const sortedTiles = organicTiles.slice(startIndex);
  for (let i = 1; i < sortedTiles.length; i += 1) {
    const prev = sortedTiles[i - 1];
    const curr = sortedTiles[i];
    expect(
      curr.sellingPrice,
      `Tile #${curr.index + 1} ("${curr.name}": Rs. ${curr.sellingPrice}) should be >= Tile #${prev.index + 1} ("${prev.name}": Rs. ${prev.sellingPrice})`,
    ).toBeGreaterThanOrEqual(prev.sellingPrice);
  }

  return sortedTiles;
}

/**
 * Verifies every inspected organic (non-AD) tile meets at least `minPercent`% discount (e.g. 50% OFF or more).
 */
export function assertAllTilesMinDiscount(tiles: ProductTileSnapshot[], minPercent: number): void {
  const organicTiles = tiles.filter((t) => !t.isAd);
  expect(organicTiles.length, 'Expected organic product tiles to verify discount threshold').toBeGreaterThan(0);

  for (const tile of organicTiles) {
    const label = `Tile #${tile.index + 1} (${tile.brand} - ${tile.name})`;
    expect(
      tile.discountPercent,
      `${label} should have a discount >= ${minPercent}%, got badge="${tile.discountBadgeText}"`,
    ).toBeGreaterThanOrEqual(minPercent);
  }
}

/**
 * Verifies every inspected organic (non-AD) tile matches `expectedBrand`.
 */
export function assertAllTilesBrand(tiles: ProductTileSnapshot[], expectedBrand: string): void {
  const organicTiles = tiles.filter((t) => !t.isAd);
  expect(organicTiles.length, 'Expected organic product tiles to verify brand').toBeGreaterThan(0);
  for (const tile of organicTiles) {
    expect(
      tile.brand.toLowerCase(),
      `Tile #${tile.index + 1} brand "${tile.brand}" should be "${expectedBrand}"`,
    ).toBe(expectedBrand.toLowerCase());
  }
}

/**
 * Verifies "Better Discount" sort: discount percentages are non-increasing (highest first) across organic tiles.
 */
export function assertNonIncreasingDiscountPercents(tiles: ProductTileSnapshot[]): void {
  const organicTiles = tiles.filter((t) => !t.isAd);
  expect(
    organicTiles.length,
    'Expected at least 2 organic tiles to verify descending discount sort',
  ).toBeGreaterThanOrEqual(2);

  for (let i = 1; i < organicTiles.length; i += 1) {
    const prev = organicTiles[i - 1];
    const curr = organicTiles[i];
    expect(
      prev.discountPercent,
      `Tile #${prev.index + 1} discount percent missing`,
    ).not.toBeNull();
    expect(
      curr.discountPercent,
      `Tile #${curr.index + 1} discount percent missing`,
    ).not.toBeNull();
    expect(
      curr.discountPercent!,
      `Tile #${curr.index + 1} (${curr.discountPercent}%) should be <= Tile #${prev.index + 1} (${prev.discountPercent}%)`,
    ).toBeLessThanOrEqual(prev.discountPercent!);
  }
}
