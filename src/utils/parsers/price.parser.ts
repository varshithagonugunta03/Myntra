/**
 * Extracts integer/decimal rupee values from Myntra UI price strings such as
 * "Rs. 164", "₹499", "- ₹335", or "FREE".
 */
export function parseRupeeAmount(rawText: string): number {
  const trimmed = rawText.trim();
  if (/^free$/i.test(trimmed)) {
    return 0;
  }
  const normalized = trimmed.replace(/,/g, '');
  const match = normalized.match(/\d+(?:\.\d+)?/);
  if (!match) {
    throw new Error(`Unable to parse rupee amount from "${rawText}".`);
  }
  return Number.parseFloat(match[0]);
}

/**
 * Extracts integer item count from strings like "- 460891 items" or "- 6038 items".
 */
export function parseItemCount(rawText: string): number {
  const normalized = rawText.replace(/,/g, '');
  const match = normalized.match(/(\d+)\s+items?/i);
  if (!match) {
    throw new Error(`Unable to parse item count from "${rawText}".`);
  }
  return Number.parseInt(match[1], 10);
}

/**
 * Extracts discount percentage from UI labels like "(67% OFF)" or computes it from MRP/selling price
 * when Myntra displays flat rupee savings such as "(Rs. 500 OFF)".
 */
export function parseDiscountPercent(
  badgeText: string | null,
  mrpValue?: number | null,
  sellingPrice?: number,
): number | null {
  if (badgeText) {
    const pctMatch = badgeText.match(/(\d+)\s*%/);
    if (pctMatch) {
      return Number.parseInt(pctMatch[1], 10);
    }
  }
  if (mrpValue && sellingPrice !== undefined && mrpValue > sellingPrice && mrpValue > 0) {
    return Math.round(((mrpValue - sellingPrice) / mrpValue) * 100);
  }
  return null;
}
